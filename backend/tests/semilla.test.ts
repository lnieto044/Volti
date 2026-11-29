import { describe, expect, it } from "vitest";
import { generarDatos } from "../src/data/semilla";
import { ESTADOS_COMPLETOS, resumirCajita } from "../src/domain/reglas";
import { motorPuntaje } from "../src/servicios/recomendaciones";

const hoy = new Date("2026-11-28T12:00:00.000Z");
const db = generarDatos(2026, hoy);

describe("datos simulados", () => {
  it("tiene más de 50 registros en cada colección principal", () => {
    for (const nombre of ["usuarios", "contactos", "cajitas", "nodos", "propuestas", "invitaciones", "movimientos"] as const) {
      expect(db[nombre].length, nombre).toBeGreaterThan(50);
    }
  });

  it("es determinista con la misma semilla", () => {
    const otra = generarDatos(2026, hoy);
    expect(JSON.stringify(otra)).toBe(JSON.stringify(db));
  });

  it("ninguna cajita reserva o paga más de lo depositado", () => {
    for (const c of db.cajitas) {
      expect(resumirCajita(c, db.nodos, hoy).disponibleUsd, c.titulo).toBeGreaterThanOrEqual(0);
    }
  });

  it("los nodos pagados tienen a quién y sus dependencias están completas", () => {
    for (const n of db.nodos.filter((x) => x.estado === "liberado")) {
      expect(n.beneficiarioId).toBeTruthy();
      expect(n.checklist.every((i) => i.hecho)).toBe(true);
      for (const d of n.dependeDe) {
        expect(ESTADOS_COMPLETOS).toContain(db.nodos.find((x) => x.id === d)!.estado);
      }
    }
  });

  it("los ids de referencia existen", () => {
    const usuarios = new Set(db.usuarios.map((u) => u.id));
    const nodos = new Set(db.nodos.map((n) => n.id));
    for (const c of db.cajitas) expect(usuarios.has(c.duenoId)).toBe(true);
    for (const p of db.propuestas) {
      expect(nodos.has(p.nodoId)).toBe(true);
      expect(usuarios.has(p.freelancerId)).toBe(true);
    }
    for (const i of db.invitaciones) if (i.usuarioCreadoId) expect(usuarios.has(i.usuarioCreadoId)).toBe(true);
    for (const m of db.movimientos) expect(usuarios.has(m.usuarioId)).toBe(true);
  });
});

describe("IA de Belo (motor de puntaje)", () => {
  const ana = db.usuarios[0];
  const nodoApp = db.nodos.find((n) => n.titulo === "Desarrollo de la app")!;
  const recs = motorPuntaje.recomendar({ nodo: nodoApp, duenoId: ana.id, usuarios: db.usuarios, contactos: db.contactos });

  it("como en el documento, propone a Daniela, de la red de Ana, con 94 % de afinidad", () => {
    expect(recs[0].usuario.nombre).toBe("Daniela Ríos");
    expect(recs[0].puntaje).toBe(94);
    expect(recs[0].relacion).toBe("directo");
    expect(recs[0].usuario.habilidades).toContain("desarrollo_app");
  });

  it("explica las recomendaciones de segundo grado con el contacto en común", () => {
    const segundo = recs.find((r) => r.relacion === "segundo_grado")!;
    expect(segundo.conector).toBeTruthy();
    expect(segundo.razones.join(" ")).toContain(segundo.conector!);
  });

  it("el puntaje es la suma del desglose y nunca pasa de 100", () => {
    for (const r of recs) {
      const suma = Object.values(r.desglose).reduce((a, b) => a + b, 0);
      expect(r.puntaje).toBe(Math.min(100, suma));
    }
  });
});
