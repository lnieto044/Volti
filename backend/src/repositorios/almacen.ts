// Almacén en memoria detrás de los repositorios. Dos formas de persistir:
// - Archivo JSON (desarrollo local, sin instalar nada).
// - PostgreSQL (producción en Vercel con Neon / Vercel Postgres): ver AlmacenPostgres abajo y docs/esquema.sql.
// Los servicios no saben cuál se usa: siempre pasan por los repositorios.
import fs from "fs";
import path from "path";
import type { Pool, PoolClient } from "pg";
import { generarDatos } from "../data/semilla";
import type { BaseDatos, Coleccion } from "../domain/types";

export const COLECCIONES: Coleccion[] = [
  "usuarios", "contactos", "cajitas", "nodos", "propuestas", "invitaciones", "movimientos",
  "grupos", "miembros", "cuotas", "entregas", "alertas", "dispositivos", "verificaciones", "pools", "integrantes", "hitos",
];

export class Almacen {
  protected db: BaseDatos;
  private pendiente: NodeJS.Timeout | null = null;

  constructor(private readonly archivo: string | null, protected readonly semilla = 2026, inicial?: BaseDatos) {
    this.db = inicial ?? this.cargar();
  }

  private cargar(): BaseDatos {
    if (this.archivo && fs.existsSync(this.archivo)) {
      const db = JSON.parse(fs.readFileSync(this.archivo, "utf8")) as BaseDatos;
      if (COLECCIONES.every((c) => Array.isArray(db[c]))) return db;
      console.warn("El archivo de datos es de una versión anterior: se generan los datos de nuevo.");
    }
    const db = generarDatos(this.semilla);
    this.escribir(db);
    return db;
  }

  private escribir(db: BaseDatos) {
    if (!this.archivo) return;
    fs.mkdirSync(path.dirname(this.archivo), { recursive: true });
    fs.writeFileSync(this.archivo, JSON.stringify(db, null, 2), "utf8");
  }

  /** Guarda en disco agrupando varias escrituras seguidas. */
  guardar() {
    if (!this.archivo) return;
    if (this.pendiente) clearTimeout(this.pendiente);
    this.pendiente = setTimeout(() => {
      this.pendiente = null;
      this.escribir(this.db);
    }, 50);
  }

  guardarYa() {
    if (this.pendiente) clearTimeout(this.pendiente);
    this.pendiente = null;
    this.escribir(this.db);
  }

  /** Antes de cada petición: trae los cambios de otras instancias (solo en PostgreSQL). */
  async sincronizar(): Promise<void> {
    /* el archivo local no necesita sincronizar */
  }

  /** Después de cada petición: guarda lo que cambió (solo en PostgreSQL; el archivo ya se guarda solo). */
  async persistir(): Promise<void> {
    /* nada que hacer con el archivo */
  }

  coleccion<K extends Coleccion>(nombre: K): BaseDatos[K] {
    return this.db[nombre];
  }

  get meta() {
    return this.db.meta;
  }

  reiniciar(semilla = this.semilla) {
    this.db = generarDatos(semilla);
    this.guardarYa();
  }
}

/** Vistas para leer cada colección como una tabla normal (mismas que docs/esquema.sql). */
const VISTAS = [
  "create index if not exists volti_registros_coleccion on volti_registros (coleccion)",
  ...(["usuarios", "contactos", "cajitas", "nodos", "propuestas", "invitaciones", "movimientos", "grupos", "miembros", "cuotas", "entregas", "alertas", "dispositivos", "verificaciones", "pools", "integrantes", "hitos"] as const).map(
    (c) => `create or replace view v_${c} as select id, datos, actualizado_en from volti_registros where coleccion = '${c}'`,
  ),
  "create or replace view resumen_colecciones as select coleccion, count(*) as registros from volti_registros group by coleccion order by coleccion",
];

const vacia = (semilla: number): BaseDatos => ({
  meta: { version: 1, semilla, generadoEn: new Date().toISOString() },
  ...(Object.fromEntries(COLECCIONES.map((c) => [c, []])) as unknown as Omit<BaseDatos, "meta">),
});

/**
 * PostgreSQL: cada registro es una fila (coleccion, id, datos jsonb).
 * Se carga todo en memoria (unos 4.000 registros) y solo se recarga si otra instancia
 * subió la versión. Al terminar cada petición se escriben únicamente las filas que cambiaron,
 * en una transacción, y se sube la versión.
 */
export class AlmacenPostgres extends Almacen {
  private huellas = new Map<string, string>();
  private version = -1;
  private listo: Promise<void> | null = null;
  private reemplazar = false;

  constructor(private readonly pool: Pool, semilla = 2026) {
    super(null, semilla, vacia(semilla));
  }

  static desdeUrl(url: string, semilla?: number) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Pool: PgPool } = require("pg") as typeof import("pg");
    const local = /localhost|127\.0\.0\.1/.test(url);
    const pool = new PgPool({ connectionString: url, max: 3, ssl: local ? undefined : { rejectUnauthorized: false } });
    return new AlmacenPostgres(pool, semilla);
  }

  private clave = (c: string, id: string) => `${c}\u0000${id}`;

  private async esquema() {
    const tablas = [
      `create table if not exists volti_registros (
        clave text primary key,
        coleccion text not null,
        id text not null,
        datos jsonb not null,
        actualizado_en timestamptz not null default now()
      )`,
      "create table if not exists volti_meta (clave text primary key, valor jsonb not null)",
      "create table if not exists volti_version (id integer primary key, version bigint not null)",
    ];
    try {
      await this.pool.query("select version from volti_version where id = 1");
      return; // las tablas ya existen
    } catch {
      for (const sql of tablas) await this.pool.query(sql);
      // Vistas de lectura (docs/esquema.sql): opcionales, para ver los datos como tablas en el panel de la base.
      for (const sql of VISTAS) await this.pool.query(sql).catch(() => undefined);
    }
  }
  private async leerVersion(c: Pool | PoolClient = this.pool): Promise<number | null> {
    const r = await c.query("select version from volti_version where id = 1");
    return r.rows.length ? Number(r.rows[0].version) : null;
  }

  private tomarHuellas() {
    this.huellas.clear();
    for (const c of COLECCIONES) for (const fila of this.db[c] as { id: string }[]) this.huellas.set(this.clave(c, fila.id), JSON.stringify(fila));
  }

  private async insertarTodo(cliente: PoolClient, db: BaseDatos) {
    const filas: [string, string, string, string][] = [];
    for (const c of COLECCIONES) for (const f of db[c] as { id: string }[]) filas.push([`${c}:${f.id}`, c, f.id, JSON.stringify(f)]);
    for (let i = 0; i < filas.length; i += 300) {
      const lote = filas.slice(i, i + 300);
      const valores = lote.map((_, k) => `($${k * 4 + 1}, $${k * 4 + 2}, $${k * 4 + 3}, $${k * 4 + 4}::jsonb)`).join(",");
      await cliente.query(`insert into volti_registros (clave, coleccion, id, datos) values ${valores}`, lote.flat());
    }
  }

  /** Carga inicial: crea las tablas y, si están vacías, sube los datos con semilla. */
  private async preparar() {
    await this.esquema();
    if ((await this.leerVersion()) === null) {
      const cliente = await this.pool.connect();
      try {
        await cliente.query("begin");
        // La fila de versión hace de candado: si otra instancia ya la insertó, esta no vuelve a sembrar.
        const nueva = await cliente.query("insert into volti_version (id, version) values (1, 1) on conflict (id) do nothing returning id");
        if (nueva.rowCount) {
          const db = generarDatos(this.semilla);
          await this.insertarTodo(cliente, db);
          await cliente.query("insert into volti_meta (clave, valor) values ('meta', $1::jsonb) on conflict (clave) do update set valor = excluded.valor", [JSON.stringify(db.meta)]);
        }
        await cliente.query("commit");
      } catch (e) {
        await cliente.query("rollback");
        throw e;
      } finally {
        cliente.release();
      }
    }
  }

  private async recargar(version: number) {
    const [filas, meta] = await Promise.all([
      this.pool.query("select coleccion, datos from volti_registros"),
      this.pool.query("select valor from volti_meta where clave = 'meta'"),
    ]);
    const db = vacia(this.semilla);
    if (meta.rows[0]) db.meta = meta.rows[0].valor;
    for (const r of filas.rows as { coleccion: Coleccion; datos: { id: string } }[]) {
      if (db[r.coleccion]) (db[r.coleccion] as { id: string }[]).push(r.datos);
    }
    // Mismo orden que el archivo: movimientos del más nuevo al más viejo, el resto por id.
    for (const c of COLECCIONES) (db[c] as { id: string }[]).sort((a, b) => a.id.localeCompare(b.id));
    db.movimientos.sort((a, b) => b.fecha.localeCompare(a.fecha));
    this.db = db;
    this.version = version;
    this.tomarHuellas();
  }

  async sincronizar() {
    if (!this.listo) this.listo = this.preparar().catch((e) => {
      this.listo = null;
      throw e;
    });
    await this.listo;
    const v = await this.leerVersion();
    if (v !== null && v !== this.version) await this.recargar(v);
  }

  guardar() {
    /* se guarda al final de la petición (persistir) */
  }

  guardarYa() {
    /* ídem */
  }

  reiniciar(semilla = this.semilla) {
    this.db = generarDatos(semilla);
    this.reemplazar = true;
  }

  async persistir() {
    const cambios: [string, string, string][] = [];
    const vistos = new Set<string>();
    if (!this.reemplazar) {
      for (const c of COLECCIONES) {
        for (const fila of this.db[c] as { id: string }[]) {
          const k = this.clave(c, fila.id);
          vistos.add(k);
          const json = JSON.stringify(fila);
          if (this.huellas.get(k) !== json) cambios.push([c, fila.id, json]);
        }
      }
    }
    const borrados = this.reemplazar ? [] : [...this.huellas.keys()].filter((k) => !vistos.has(k)).map((k) => k.split("\u0000"));
    if (!this.reemplazar && !cambios.length && !borrados.length) return;

    const cliente = await this.pool.connect();
    try {
      await cliente.query("begin");
      if (this.reemplazar) {
        await cliente.query("delete from volti_registros");
        await this.insertarTodo(cliente, this.db);
        await cliente.query("insert into volti_meta (clave, valor) values ('meta', $1::jsonb) on conflict (clave) do update set valor = excluded.valor", [JSON.stringify(this.db.meta)]);
      } else {
        for (let i = 0; i < cambios.length; i += 300) {
          const lote = cambios.slice(i, i + 300).map(([c, id, json]) => [`${c}:${id}`, c, id, json]);
          const valores = lote.map((_, k) => `($${k * 4 + 1}, $${k * 4 + 2}, $${k * 4 + 3}, $${k * 4 + 4}::jsonb, now())`).join(",");
          await cliente.query(
            `insert into volti_registros (clave, coleccion, id, datos, actualizado_en) values ${valores}
             on conflict (clave) do update set datos = excluded.datos, actualizado_en = now()`,
            lote.flat(),
          );
        }
        for (const [c, id] of borrados) await cliente.query("delete from volti_registros where clave = $1", [`${c}:${id}`]);
      }
      const r = await cliente.query("update volti_version set version = version + 1 where id = 1 returning version");
      await cliente.query("commit");
      this.version = Number(r.rows[0].version);
      this.reemplazar = false;
      this.tomarHuellas();
    } catch (e) {
      await cliente.query("rollback");
      throw e;
    } finally {
      cliente.release();
    }
  }
}
