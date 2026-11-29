import { newDb } from "pg-mem";
import type { Pool } from "pg";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { crearApp } from "../src/app";
import { AlmacenPostgres } from "../src/repositorios/almacen";

function basePostgres() {
  const db = newDb();
  const { Pool: PoolMem } = db.adapters.createPg();
  return () => new PoolMem() as unknown as Pool;
}

const app = (pool: Pool) => crearApp({ archivoDatos: null, urlPublica: "https://volti.vercel.app", usuarioDemo: "usr_201", almacen: new AlmacenPostgres(pool) }).app;

describe("Base de datos PostgreSQL", () => {
  it("siembra la primera vez, guarda los cambios y otra instancia los ve", async () => {
    const nuevoPool = basePostgres();
    const a = app(nuevoPool());
    const datos = await request(a).get("/api/datos").expect(200);
    expect(datos.body.total).toBeGreaterThan(4000);
    expect(datos.body.colecciones.every((c: { registros: number }) => c.registros > 50)).toBe(true);

    // La instancia A registra un cobro; la instancia B (otro proceso en Vercel) lo ve.
    await request(a).post("/api/billetera/ingresos").send({ montoUsd: 100, descripcion: "Cobro de prueba" }).expect(201);
    const b = app(nuevoPool());
    const sesion = await request(b).get("/api/sesion").expect(200);
    expect(sesion.body.usuario.saldoUsd).toBe(1340);

    // Y B modifica algo que A recarga en la siguiente petición.
    await request(b).post("/api/seguridad/verificar").send({ texto: "Pagá la cuota a mi cuenta personal por Yape, es urgente" }).expect(200);
    const seguridad = await request(a).get("/api/seguridad").expect(200);
    expect(seguridad.body.amenazas30d).toBe(8);
  }, 60000);

  it("restaurar los datos reemplaza todo en la base", async () => {
    const nuevoPool = basePostgres();
    const a = app(nuevoPool());
    await request(a).post("/api/billetera/ingresos").send({ montoUsd: 50 }).expect(201);
    await request(a).post("/api/datos/reiniciar").expect(200);
    const b = app(nuevoPool());
    const sesion = await request(b).get("/api/sesion").expect(200);
    expect(sesion.body.usuario.saldoUsd).toBe(1240);
  }, 60000);
});
