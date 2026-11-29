import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { crearApp } from "../src/app";

let app: ReturnType<typeof crearApp>["app"];
const ANA = "usr_001";
const SANTIAGO = "usr_004";
const DANIELA = "usr_005";

beforeEach(() => {
  app = crearApp({ archivoDatos: null, urlPublica: "http://localhost:5173", usuarioDemo: ANA }).app;
});

const como = (usuario: string) => ({ "x-usuario-id": usuario });

describe("API", () => {
  it("responde el inicio de Ana con su cajita principal", async () => {
    const r = await request(app).get("/api/inicio").set(como(ANA)).expect(200);
    expect(r.body.usuario.nombre).toBe("Ana Rodríguez");
    expect(r.body.principal.resumen.cajita.titulo).toBe("Mi app de entregas");
    expect(r.body.principal.resumen.cajita.metaUsd).toBe(3000);
    expect(r.body.principal.resumen.cajita.aporte.montoUsd).toBe(330);
    expect(r.body.principal.nodos).toHaveLength(5);
    expect(r.body.ultimoIngreso.montoUsd).toBe(1200);
  });

  it("recorre el flujo completo: IA → propuesta → fondeo → entrega → liberación", async () => {
    const inicio = await request(app).get("/api/inicio").set(como(ANA));
    const nodoApp = inicio.body.principal.nodos.find((n: { titulo: string }) => n.titulo === "Desarrollo de la app");

    const recs = await request(app).get(`/api/nodos/${nodoApp.id}/recomendaciones`).set(como(ANA)).expect(200);
    expect(recs.body[0].usuario.id).toBe(DANIELA);

    const prop = await request(app).post(`/api/nodos/${nodoApp.id}/propuestas`).set(como(ANA)).send({ freelancerId: DANIELA }).expect(201);
    await request(app).post(`/api/propuestas/${prop.body.id}/aceptar`).set(como(ANA)).expect(403);
    await request(app).post(`/api/propuestas/${prop.body.id}/aceptar`).set(como(DANIELA)).expect(200);

    // Con US$ 850 disponibles no alcanza; Ana dirige US$ 360 de su cobro y reserva los US$ 1.200.
    await request(app).post(`/api/nodos/${nodoApp.id}/acciones/fondear`).set(como(ANA)).expect(409);
    await request(app).post(`/api/cajitas/${inicio.body.principal.resumen.cajita.id}/aportes`).set(como(ANA)).send({ montoUsd: 360 }).expect(201);
    const fondeado = await request(app).post(`/api/nodos/${nodoApp.id}/acciones/fondear`).set(como(ANA)).expect(200);
    expect(fondeado.body.nodo.estado).toBe("fondeado");
    expect(fondeado.body.resumen.disponibleUsd).toBe(10);

    // Ana no puede liberar antes de la entrega.
    await request(app).post(`/api/nodos/${nodoApp.id}/acciones/liberar`).set(como(ANA)).expect(409);

    await request(app).post(`/api/nodos/${nodoApp.id}/acciones/entregar`).set(como(DANIELA)).expect(200);
    let det = await request(app).get(`/api/nodos/${nodoApp.id}`).set(como(ANA));
    expect(det.body.liberacion.ok).toBe(false);
    for (const item of det.body.nodo.checklist) {
      await request(app).patch(`/api/nodos/${nodoApp.id}/checklist/${item.id}`).set(como(DANIELA)).send({ hecho: true }).expect(200);
    }
    det = await request(app).get(`/api/nodos/${nodoApp.id}`).set(como(ANA));
    expect(det.body.liberacion.ok).toBe(true);
    expect(det.body.liberacion.comisionUsd).toBe(18);

    const antes = (await request(app).get("/api/por-recibir").set(como(DANIELA))).body;
    const liberado = await request(app).post(`/api/nodos/${nodoApp.id}/acciones/liberar`).set(como(ANA)).expect(200);
    expect(liberado.body.nodo.estado).toBe("liberado");
    const despues = (await request(app).get("/api/por-recibir").set(como(DANIELA))).body;
    expect(despues.totalRecibidoUsd).toBe(antes.totalRecibidoUsd + 1200);
    const movs = await request(app).get("/api/movimientos?tipo=comision").set(como(ANA));
    expect(movs.body.items[0].montoUsd).toBe(-18);
  });

  it("invita por WhatsApp y crea la cuenta de la persona externa", async () => {
    const inicio = await request(app).get("/api/inicio").set(como(ANA));
    const cajitaId = inicio.body.principal.resumen.cajita.id;
    const nuevo = await request(app)
      .post(`/api/cajitas/${cajitaId}/nodos`)
      .set(como(ANA))
      .send({ titulo: "Contador para la DIAN", tipo: "servicio", habilidad: "contabilidad", montoUsd: 180, fechaLimite: "2027-03-01", condicion: "Registro en la DIAN listo", checklist: ["RUT actualizado"] })
      .expect(201);
    const inv = await request(app)
      .post(`/api/nodos/${nuevo.body.nodo.id}/invitaciones`)
      .set(como(ANA))
      .send({ nombre: "Marta Suárez", oficio: "contabilidad", tono: "cercano" })
      .expect(201);
    expect(inv.body.mensaje).toContain("Marta");
    expect(inv.body.enlaceWhatsapp).toMatch(/^https:\/\/wa\.me\/\?text=/);

    const publica = await request(app).get(`/api/invitaciones/${inv.body.codigo}`).expect(200);
    expect(publica.body.nodo.titulo).toBe("Contador para la DIAN");
    const aceptada = await request(app).post(`/api/invitaciones/${inv.body.codigo}/aceptar`).send({}).expect(201);
    expect(aceptada.body.usuario.nombre).toBe("Marta Suárez");

    const det = await request(app).get(`/api/nodos/${nuevo.body.nodo.id}`).set(como(ANA));
    expect(det.body.nodo.estado).toBe("vinculado");
    expect(det.body.nodo.beneficiario.nombre).toBe("Marta Suárez");
    const refs = await request(app).get("/api/referidos").set(como(ANA));
    expect(refs.body.arbol.invitados.some((x: { usuario: { nombre: string } }) => x.usuario.nombre === "Marta Suárez")).toBe(true);
  });

  it("valida los datos y los permisos", async () => {
    const inicio = await request(app).get("/api/inicio").set(como(ANA));
    const cajitaId = inicio.body.principal.resumen.cajita.id;
    const mal = await request(app).post(`/api/cajitas/${cajitaId}/nodos`).set(como(ANA)).send({ titulo: "x", tipo: "servicio" }).expect(400);
    expect(mal.body.error).toBeTruthy();
    await request(app).post(`/api/cajitas/${cajitaId}/aportes`).set(como(SANTIAGO)).send({ montoUsd: 10 }).expect(403);
    await request(app).get("/api/inicio").set(como("usr_999")).expect(401);
  });

  it("expone más de 50 registros por colección para la demo", async () => {
    const r = await request(app).get("/api/datos").set(como(ANA)).expect(200);
    expect(r.body.total).toBeGreaterThan(500);
    const nodos = await request(app).get("/api/datos/nodos?tam=10&pagina=2").set(como(ANA)).expect(200);
    expect(nodos.body.items).toHaveLength(10);
  });
});
