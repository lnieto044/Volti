import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { crearApp } from "../src/app";
import type { SuscripcionPush } from "../src/domain/types";
import { diasHasta } from "../src/servicios/recordatorios";

const LUCIA = "usr_201";
const ANA = "usr_001";
const como = (usuario: string) => ({ "x-usuario-id": usuario });
const dispositivo = (n = 1) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/dispositivo-de-prueba-${n}`,
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
});

let enviados: { endpoint: string; cuerpo: { titulo: string; url: string } }[] = [];
let muertos = new Set<string>();
const enviarPush = async (s: SuscripcionPush, cuerpo: string) => {
  if (muertos.has(s.endpoint)) throw Object.assign(new Error("Gone"), { statusCode: 410 });
  enviados.push({ endpoint: s.endpoint, cuerpo: JSON.parse(cuerpo) });
};

let app: ReturnType<typeof crearApp>["app"];
beforeEach(() => {
  enviados = [];
  muertos = new Set();
  app = crearApp({
    archivoDatos: null,
    urlPublica: "http://localhost:5173",
    usuarioDemo: LUCIA,
    push: { clavePublica: "clave-publica-de-prueba", clavePrivada: "clave-privada-de-prueba" },
    enviarPush,
    cronSecret: "secreto-de-prueba",
  }).app;
});

describe("Recordatorios", () => {
  it("cuenta los días en hora de Colombia", () => {
    const ahora = new Date("2026-03-10T15:00:00Z"); // 10 a. m. en Bogotá
    expect(diasHasta("2026-03-10T12:00:00Z", ahora)).toBe(0);
    expect(diasHasta("2026-03-11T12:00:00Z", ahora)).toBe(1);
    expect(diasHasta("2026-03-13T12:00:00Z", ahora)).toBe(3);
    expect(diasHasta("2026-03-09T12:00:00Z", ahora)).toBe(-1);
    // 11 p. m. en Bogotá (4 a. m. UTC del día siguiente) sigue siendo «hoy» en Colombia
    expect(diasHasta("2026-03-10T12:00:00Z", new Date("2026-03-11T04:00:00Z"))).toBe(0);
  });

  it("Lucía ve su próxima cuota en la campana y la puede marcar como leída", async () => {
    const r = await request(app).get("/api/avisos").set(como(LUCIA)).expect(200);
    expect(r.body.push.disponible).toBe(true);
    expect(r.body.push.horario).toContain("8:00");
    const cuota = r.body.recordatorios.find((x: { tipo: string }) => x.tipo === "cuota" || x.tipo === "cuota_atrasada");
    expect(cuota).toBeTruthy();
    expect(cuota.enlace).toMatch(/^\/mi-cajita\//);
    expect(r.body.noLeidos).toBeGreaterThan(0);

    const l = await request(app).post("/api/avisos/leidos").set(como(LUCIA)).send({ ids: [cuota.id] }).expect(200);
    expect(l.body.recordatorios.find((x: { id: string }) => x.id === cuota.id).leido).toBe(true);
    expect(l.body.noLeidos).toBe(r.body.noLeidos - 1);

    const t = await request(app).post("/api/avisos/leidos").set(como(LUCIA)).send({ todos: true }).expect(200);
    expect(t.body.noLeidos).toBe(0);
  });

  it("solo acepta dispositivos de servicios de push conocidos y nunca los muestra en la API", async () => {
    await request(app).post("/api/avisos/suscripcion").set(como(LUCIA)).send({ ...dispositivo(), endpoint: "https://ejemplo.com/robar" }).expect(400);
    await request(app).post("/api/avisos/suscripcion").set(como(LUCIA)).send({ ...dispositivo(), endpoint: "http://fcm.googleapis.com/x" }).expect(400);
    const r = await request(app).post("/api/avisos/suscripcion").set(como(LUCIA)).send(dispositivo()).expect(201);
    expect(r.body.push.suscritos).toBe(1);

    for (const ruta of ["/api/sesion", `/api/usuarios/${LUCIA}`, "/api/datos/usuarios?q=Lucía", "/api/inicio"]) {
      const res = await request(app).get(ruta).set(como(LUCIA)).expect(200);
      expect(JSON.stringify(res.body)).not.toContain("fcm.googleapis.com");
    }
  });

  it("si el mismo dispositivo entra con otra cuenta, los avisos pasan a esa cuenta", async () => {
    await request(app).post("/api/avisos/suscripcion").set(como(LUCIA)).send(dispositivo()).expect(201);
    await request(app).post("/api/avisos/suscripcion").set(como(ANA)).send(dispositivo()).expect(201);
    expect((await request(app).get("/api/avisos").set(como(LUCIA))).body.push.suscritos).toBe(0);
    expect((await request(app).get("/api/avisos").set(como(ANA))).body.push.suscritos).toBe(1);
  });

  it("«Enviarme un aviso ahora» manda el más urgente y no deja repetir enseguida", async () => {
    await request(app).post("/api/avisos/prueba").set(como(LUCIA)).expect(409); // sin dispositivo
    await request(app).post("/api/avisos/suscripcion").set(como(LUCIA)).send(dispositivo()).expect(201);
    const r = await request(app).post("/api/avisos/prueba").set(como(LUCIA)).expect(200);
    expect(r.body.enviados).toBe(1);
    expect(enviados[0].cuerpo.titulo).toBe(r.body.titulo);
    await request(app).post("/api/avisos/prueba").set(como(LUCIA)).expect(409);
  });

  it("el envío diario pide CRON_SECRET, avisa una sola vez y quita los dispositivos que ya no existen", async () => {
    await request(app).get("/api/tareas/recordatorios").expect(401);
    await request(app).get("/api/tareas/recordatorios").set("authorization", "Bearer otro").expect(401);

    // Ana tiene pagos y aportes pendientes en su red; se le activan los avisos en dos dispositivos.
    await request(app).post("/api/avisos/suscripcion").set(como(ANA)).send(dispositivo(1)).expect(201);
    await request(app).post("/api/avisos/suscripcion").set(como(ANA)).send(dispositivo(2)).expect(201);
    const avisosAna = (await request(app).get("/api/avisos").set(como(ANA))).body.recordatorios.filter((x: { urgencia: string }) => x.urgencia !== "info");
    muertos.add(dispositivo(2).endpoint);

    const ok = { authorization: "Bearer secreto-de-prueba" };
    const r1 = await request(app).get("/api/tareas/recordatorios").set(ok).expect(200);
    expect(r1.body.configurado).toBe(true);
    if (avisosAna.length) {
      expect(r1.body.enviados).toBeGreaterThan(0);
      expect(enviados.every((e) => e.endpoint === dispositivo(1).endpoint)).toBe(true);
      expect(r1.body.quitados).toBe(1);
      expect((await request(app).get("/api/avisos").set(como(ANA))).body.push.suscritos).toBe(1);
    }
    const r2 = await request(app).get("/api/tareas/recordatorios").set(ok).expect(200);
    expect(r2.body.enviados).toBe(0);
  });

  it("sin CRON_SECRET configurado el envío automático no corre", async () => {
    const sinClave = crearApp({ archivoDatos: null, urlPublica: "http://localhost:5173", usuarioDemo: LUCIA }).app;
    await request(sinClave).get("/api/tareas/recordatorios").set("authorization", "Bearer x").expect(503);
    const r = await request(sinClave).get("/api/avisos").set(como(LUCIA)).expect(200);
    expect(r.body.push.disponible).toBe(false);
    expect(r.body.push.clavePublica).toBeUndefined();
  });

  it("a Ana le aparece «libera el pago» cuando Daniela entrega", async () => {
    const inicio = await request(app).get("/api/inicio").set(como(ANA));
    const nodo = inicio.body.principal.nodos.find((n: { estado: string }) => n.estado === "fondeado");
    if (!nodo) return; // la semilla no tiene un nodo fondeado
    await request(app).post(`/api/nodos/${nodo.id}/acciones/entregar`).set(como(nodo.beneficiarioId)).expect(200);
    const r = await request(app).get("/api/avisos").set(como(ANA)).expect(200);
    const liberar = r.body.recordatorios.find((x: { id: string }) => x.id === `liberar:${nodo.id}`);
    expect(liberar.urgencia).toBe("alta");
    expect(liberar.enlace).toBe(`/nodos/${nodo.id}`);
  });
});
