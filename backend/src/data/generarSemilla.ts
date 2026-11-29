// npm run seed → vuelve a generar data/db.json y exporta cada colección a CSV.
import fs from "fs";
import path from "path";
import { generarDatos } from "./semilla";
import { config } from "../config";
import type { Coleccion } from "../domain/types";

const db = generarDatos(config.semilla);
fs.mkdirSync(path.dirname(config.archivoDatos), { recursive: true });
fs.writeFileSync(config.archivoDatos, JSON.stringify(db, null, 2), "utf8");

const carpetaCsv = path.join(path.dirname(config.archivoDatos), "csv");
fs.mkdirSync(carpetaCsv, { recursive: true });

const celda = (v: unknown) => {
  const s = v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const colecciones = Object.keys(db).filter((k) => k !== "meta") as Coleccion[];
for (const nombre of colecciones) {
  const filas = db[nombre] as unknown as Record<string, unknown>[];
  const columnas = Array.from(new Set(filas.flatMap((f) => Object.keys(f))));
  const csv = [columnas.join(","), ...filas.map((f) => columnas.map((c) => celda(f[c])).join(","))].join("\n");
  fs.writeFileSync(path.join(carpetaCsv, `${nombre}.csv`), "﻿" + csv, "utf8");
  console.log(`${nombre.padEnd(15)} ${String(filas.length).padStart(5)} registros`);
}
console.log(`\nBase generada en ${config.archivoDatos}`);
console.log(`CSV exportados en ${carpetaCsv}`);
