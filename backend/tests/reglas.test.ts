import { describe, expect, it } from "vitest";
import {
  aporteMensual,
  calcularComision,
  clasificarPlazo,
  creaCiclo,
  resumirCajita,
  validarLiberacion,
} from "../src/domain/reglas";
import type { Cajita, Nodo } from "../src/domain/types";

const nodo = (p: Partial<Nodo>): Nodo => ({
  id: "n1", cajitaId: "c1", titulo: "Nodo", tipo: "servicio", descripcion: "", montoUsd: 100,
  fechaLimite: "2027-01-01T00:00:00.000Z", dependeDe: [], estado: "entregado", condicion: "x",
  checklist: [], color: "#000000", icono: "check", historial: [], creadoEn: "2026-01-01T00:00:00.000Z", ...p,
});

const cajita: Cajita = {
  id: "c1", duenoId: "u1", titulo: "Meta", categoria: "emprendimiento", descripcion: "", metaUsd: 1000,
  fechaInicio: "2026-01-01T00:00:00.000Z", fechaObjetivo: "2026-12-01T00:00:00.000Z",
  aporte: { montoUsd: 100, frecuencia: "mensual", proximaFecha: "2026-12-05T00:00:00.000Z", activo: true },
  depositadoUsd: 600, estado: "activa", custodio: "Aliado", color: "#000000", creadaEn: "2026-01-01T00:00:00.000Z",
};

describe("plazos y aportes", () => {
  it("clasifica corto, mediano y largo plazo", () => {
    expect(clasificarPlazo("2026-01-01", "2026-06-01")).toBe("corto");
    expect(clasificarPlazo("2026-01-01", "2027-06-01")).toBe("mediano");
    expect(clasificarPlazo("2026-01-01", "2029-01-01")).toBe("largo");
  });
  it("convierte el aporte programado a mensual", () => {
    expect(aporteMensual(100, "mensual")).toBe(100);
    expect(aporteMensual(100, "quincenal")).toBe(200);
    expect(aporteMensual(60, "semanal")).toBe(260);
  });
});

describe("resumen de la cajita", () => {
  it("calcula pagado, reservado y disponible desde los nodos", () => {
    const nodos = [
      nodo({ id: "a", estado: "liberado", montoUsd: 200 }),
      nodo({ id: "b", estado: "fondeado", montoUsd: 150 }),
      nodo({ id: "c", tipo: "ahorro", estado: "cumplido", montoUsd: 100 }),
      nodo({ id: "d", estado: "por_vincular", montoUsd: 300 }),
      nodo({ id: "e", estado: "cancelado", montoUsd: 999 }),
    ];
    const r = resumirCajita(cajita, nodos, new Date("2026-06-01"));
    expect(r.pagadoUsd).toBe(200);
    expect(r.reservadoUsd).toBe(250);
    expect(r.disponibleUsd).toBe(150);
    expect(r.nodosTotal).toBe(4);
    expect(r.nodosCompletos).toBe(2);
    expect(r.proyeccion.aporteMensualUsd).toBe(100);
  });
});

describe("liberación del pago", () => {
  it("exige entrega, lista completa y dependencias cumplidas", () => {
    const previo = nodo({ id: "p", titulo: "Diseño", estado: "fondeado" });
    const n = nodo({ id: "n", dependeDe: ["p"], checklist: [{ id: "i", texto: "x", hecho: false }] });
    const v = validarLiberacion(n, [previo, n]);
    expect(v.ok).toBe(false);
    expect(v.faltantes).toHaveLength(2);
    const listo = nodo({ id: "n", dependeDe: ["p"], checklist: [{ id: "i", texto: "x", hecho: true }] });
    expect(validarLiberacion(listo, [{ ...previo, estado: "liberado" }, listo]).ok).toBe(true);
  });
  it("calcula la comisión de Belo de 1,5%", () => {
    expect(calcularComision(1200)).toEqual({ comisionUsd: 18, recibeUsd: 1200 });
  });
});

describe("dependencias", () => {
  it("detecta ciclos", () => {
    const a = nodo({ id: "a", dependeDe: ["b"] });
    const b = nodo({ id: "b", dependeDe: [] });
    expect(creaCiclo("b", ["a"], [a, b])).toBe(true);
    expect(creaCiclo("b", [], [a, b])).toBe(false);
  });
});
