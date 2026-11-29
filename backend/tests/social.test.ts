import request from "supertest";
import { describe, expect, it } from "vitest";
import { crearApp } from "../src/app";
import { calcularGrupo, cascadaAtraso, puntajeLider } from "../src/domain/social";
import { EJEMPLOS, verificarMensaje } from "../src/domain/verificador";
import { comisionHito, repartirHito, validarReparto } from "../src/domain/pool";

const nuevaApp = () => crearApp({ archivoDatos: null, urlPublica: "http://localhost:5173", usuarioDemo: "usr_201" }).app;

describe("Reglas de la cajita social", () => {
  it("calcula la mecánica del documento (n = 8, c = 50, r = 10 %)", () => {
    const c = calcularGrupo(8, 50, 10);
    expect(c.pozoUsd).toBe(400);
    expect(c.reservaPorTurnoUsd).toBe(5);
    expect(c.pagoPorTurnoUsd).toBe(55);
    expect(c.reservaCierreUsd).toBe(320);
    expect(c.recibeCadaUnoUsd).toBe(440);
    expect(c.coberturaCuotas(1)).toBe(0.8);
    expect(c.coberturaCuotas(3)).toBe(2.4);
  });

  it("puntaje de Carmen: 50 + 29 + 10 + 5 = 94, Confiable", () => {
    const p = puntajeLider({ cerradas: 5, sinMora: 5, cuotas: 298, aTiempo: 289, anios: 2, reclamos: 0 });
    expect(p.total).toBe(94);
    expect(p.etiqueta).toBe("Confiable");
    expect(p.puntualidad.pct).toBe(97);
  });

  it("cascada: la reserva cubre; si no alcanza, se reparte entre el grupo", () => {
    const pedro = cascadaAtraso({ nombre: "Pedro", receptor: "Lucía", cuotaUsd: 50, personas: 8, reservaDisponibleUsd: 70, yaCobro: false, atrasosPrevios: 0 });
    expect(pedro.cubiertoReservaUsd).toBe(50);
    expect(pedro.cubiertoGrupoUsd).toBe(0);
    expect(pedro.descuentoTurnoUsd).toBe(50);
    expect(pedro.recibeTurnoUsd).toBe(400);
    expect(pedro.bloqueado).toBe(false);
    const corto = cascadaAtraso({ nombre: "Sofía", receptor: "Lucía", cuotaUsd: 50, personas: 8, reservaDisponibleUsd: 15, yaCobro: true, atrasosPrevios: 1 });
    expect(corto.cubiertoReservaUsd).toBe(15);
    expect(corto.cubiertoGrupoUsd).toBe(35);
    expect(corto.porPersonaGrupoUsd).toBe(5);
    expect(corto.descuentoTurnoUsd).toBe(0);
    expect(corto.bloqueado).toBe(true);
  });
});

describe("Verificador de estafas", () => {
  it("marca en rojo al falso líder y cita la frase", () => {
    const r = verificarMensaje(EJEMPLOS.falso_lider);
    expect(r.riesgo).toBe("alto");
    expect(r.senales.map((s) => s.id)).toEqual(expect.arrayContaining(["pago_por_fuera", "urgencia", "comprobante"]));
    expect(r.senales[0].cita).toContain("cuenta personal");
  });
  it("detecta la promesa de ganancia y el cobro para entrar", () => {
    const r = verificarMensaje(EJEMPLOS.promesa_ganancia);
    expect(r.riesgo).toBe("alto");
    expect(r.senales.map((s) => s.id)).toEqual(expect.arrayContaining(["ganancia", "cobro_entrada"]));
  });
  it("una invitación real no tiene señales", () => {
    const r = verificarMensaje(EJEMPLOS.invitacion_real);
    expect(r.riesgo).toBe("bajo");
    expect(r.senales).toHaveLength(0);
  });
});

describe("Project Pool: reparto y comisión", () => {
  it("hito de $ 20.000.000 con reparto 45 / 35 / 20", () => {
    expect(validarReparto([{ porcentaje: 45 }, { porcentaje: 35 }, { porcentaje: 20 }]).ok).toBe(true);
    const pagos = repartirHito(20_000_000, [
      { usuarioId: "a", porcentaje: 45 },
      { usuarioId: "b", porcentaje: 35 },
      { usuarioId: "c", porcentaje: 20 },
    ]);
    expect(pagos.map((p) => p.montoCop)).toEqual([9_000_000, 7_000_000, 4_000_000]);
    expect(comisionHito(20_000_000)).toBe(300_000);
  });
});

describe("API de cajitas sociales", () => {
  it("Mi cajita de Lucía muestra el caso del documento", async () => {
    const app = nuevaApp();
    const r = await request(app).get("/api/grupos/principal").expect(200);
    expect(r.body.grupo.nombre).toBe("Freelancers del Sur");
    expect(r.body.pagadas).toBe(7);
    expect(r.body.cubiertas).toBe(1);
    expect(r.body.reserva).toMatchObject({ juntadoUsd: 120, usadoUsd: 50, disponibleUsd: 70 });
    expect(r.body.miTurno).toBe(3);
    expect(r.body.receptor.nombre).toBe("Lucía Quispe");
    expect(r.body.puntajeLider.total).toBe(94);
    expect(r.body.caso).toMatchObject({ cuotaUsd: 50, cubiertoReservaUsd: 50, recibioUsd: 400, cobraEnSuTurnoUsd: 350 });
    expect(r.body.proximaCuota).toMatchObject({ cuotaUsd: 50, reservaUsd: 5, totalUsd: 55, moneda: "PEN" });
  });

  it("Rosa se une sin banco, recibe US$ 60 de Lucía y paga su primera cuota con huella", async () => {
    const app = nuevaApp();
    const inv = await request(app).get("/api/grupos/invitacion/QUISPE5").expect(200);
    expect(inv.body.grupo.nombre).toBe("Familia Quispe");
    expect(inv.body.cupos).toBe(1);
    const alta = await request(app).post("/api/grupos/invitacion/QUISPE5/unirse").send({ nombre: "Rosa Mamani", documento: "29876543", pais: "pe" }).expect(201);
    const rosa = alta.body.usuario.id;
    expect(alta.body.grupo.grupo.estado).toBe("activa");
    expect(alta.body.grupo.miembros).toHaveLength(5);
    await request(app).post("/api/billetera/transferencias").set("x-usuario-id", "usr_201").send({ aUsuarioId: rosa, montoUsd: 60, descripcion: "Para tu primera cuota, mamá" }).expect(201);
    await request(app).post(`/api/grupos/${alta.body.grupo.grupo.id}/cuotas/pagar`).set("x-usuario-id", rosa).send({}).expect(400);
    const pago = await request(app).post(`/api/grupos/${alta.body.grupo.grupo.id}/cuotas/pagar`).set("x-usuario-id", rosa).send({ confirmacion: "huella" }).expect(200);
    expect(pago.body.miEstado).toBe("al_dia");
    const sesion = await request(app).get("/api/sesion").set("x-usuario-id", rosa).expect(200);
    expect(sesion.body.usuario.saldoUsd).toBe(38);
  });

  it("la líder avanza: turno 4, Pedro no paga y su pozo llega con el descuento", async () => {
    const app = nuevaApp();
    const g = (await request(app).get("/api/grupos/principal").expect(200)).body.grupo.id;
    await request(app).post(`/api/grupos/${g}/avanzar`).set("x-usuario-id", "usr_201").expect(403);
    const t4 = await request(app).post(`/api/grupos/${g}/avanzar`).set("x-usuario-id", "usr_202").expect(200);
    expect(t4.body.grupo.turnoActual).toBe(4);
    for (const m of t4.body.miembros) {
      if (m.usuario.nombre.startsWith("Pedro")) continue;
      await request(app).post(`/api/grupos/${g}/cuotas/pagar`).set("x-usuario-id", m.usuario.id).send({ confirmacion: "huella" }).expect(200);
    }
    const entrega = await request(app).post(`/api/grupos/${g}/avanzar`).set("x-usuario-id", "usr_202").expect(200);
    const e4 = entrega.body.entregas.find((e: { periodo: number }) => e.periodo === 4);
    expect(e4.montoUsd).toBe(300); // 400 − 50 (turno 3) − 50 (turno 4), sin intereses
    expect(e4.descuentoUsd).toBe(100);
    const pedro = (await request(app).get("/api/usuarios/usr_205").expect(200)).body;
    expect(pedro.id).toBe("usr_205");
  });
});

describe("API de seguridad y Project Pool", () => {
  it("centro de seguridad de Lucía: 95/100, 7 amenazas, 2 dispositivos de confianza", async () => {
    const app = nuevaApp();
    const r = await request(app).get("/api/seguridad").expect(200);
    expect(r.body).toMatchObject({ nivel: 95, amenazas30d: 7, dispositivosConfianza: 2 });
    const v = await request(app).post("/api/seguridad/verificar").send({ texto: EJEMPLOS.falso_lider }).expect(200);
    expect(v.body.riesgo).toBe("alto");
    const despues = await request(app).get("/api/seguridad").expect(200);
    expect(despues.body.amenazas30d).toBe(8);
  });

  it("el cliente aprueba el hito 2 y cada integrante cobra su parte directo", async () => {
    const app = nuevaApp();
    const pool = (await request(app).get("/api/pools?todos=1").set("x-usuario-id", "usr_212").expect(200)).body.find((p: { pool: { nombre: string } }) => p.pool.nombre.startsWith("App de pedidos"));
    const det = (await request(app).get(`/api/pools/${pool.pool.id}`).set("x-usuario-id", "usr_212").expect(200)).body;
    expect(det.rol).toBe("cliente");
    const h2 = det.hitos.find((h: { numero: number }) => h.numero === 2);
    expect(h2.acciones).toEqual(["aprobar", "disputar"]);
    await request(app).post(`/api/pools/${det.pool.id}/hitos/${h2.id}/disputar`).set("x-usuario-id", "usr_212").send({}).expect(400);
    await request(app).post(`/api/pools/${det.pool.id}/hitos/${h2.id}/aprobar`).set("x-usuario-id", "usr_002").send({}).expect(403);
    const ok = (await request(app).post(`/api/pools/${det.pool.id}/hitos/${h2.id}/aprobar`).set("x-usuario-id", "usr_212").send({}).expect(200)).body;
    const pagado = ok.hitos.find((h: { numero: number }) => h.numero === 2);
    expect(pagado.estado).toBe("pagado");
    expect(pagado.pagos.map((p: { montoCop: number }) => p.montoCop).sort((a: number, b: number) => b - a)).toEqual([9_000_000, 7_000_000, 4_000_000]);
    expect(ok.comisionCop).toBe(600_000);
  });
});
