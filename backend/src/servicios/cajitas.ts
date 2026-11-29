import { CUSTODIO, ESTADOS_COMPLETOS, publico, redondear, resumirCajita, siguienteFecha } from "../domain/reglas";
import type { Cajita, DetalleCajita, Movimiento, ResumenCajita } from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import { conflicto, noEncontrado, prohibido } from "./errores";
import type { DatosCajita, CambiosCajita } from "../api/esquemas";

const COLORES = ["#5B3DF5", "#0F9F74", "#E0679A", "#2F7BFF", "#F08A24", "#0891B2", "#C2410C", "#7C3AED"];

export function crearServicioCajitas(repos: Repos) {
  const obtener = (id: string) => {
    const c = repos.cajitas.buscar(id);
    if (!c) throw noEncontrado("La cajita");
    return c;
  };

  const exigirDueno = (usuarioId: string, cajita: Cajita) => {
    if (cajita.duenoId !== usuarioId) throw prohibido("Solo el dueño de la cajita puede hacer esto.");
  };

  const resumen = (c: Cajita): ResumenCajita => resumirCajita(c, repos.nodos.todos());

  const detalle = (id: string): DetalleCajita => {
    const c = obtener(id);
    const dueno = repos.usuarios.buscar(c.duenoId)!;
    const nodos = repos.nodos
      .donde((n) => n.cajitaId === c.id)
      .map((n) => {
        const b = n.beneficiarioId ? repos.usuarios.buscar(n.beneficiarioId) : undefined;
        return { ...n, beneficiario: b ? publico(b) : undefined };
      });
    return { resumen: resumen(c), dueno: publico(dueno), nodos };
  };

  const registrarMovimiento = (m: Omit<Movimiento, "id">) =>
    repos.movimientos.insertar({ id: repos.movimientos.nuevoId(), ...m });

  /** Si todos los nodos están completos y se juntó la meta, la cajita queda cumplida. */
  const revisarCumplimiento = (cajitaId: string) => {
    const c = obtener(cajitaId);
    const r = resumen(c);
    const nodos = repos.nodos.donde((n) => n.cajitaId === c.id && n.estado !== "cancelado");
    if (nodos.length && nodos.every((n) => ESTADOS_COMPLETOS.includes(n.estado)) && r.depositadoUsd >= r.totalNodosUsd) {
      repos.cajitas.actualizar(c.id, { estado: "cumplida" });
    }
  };

  return {
    obtener,
    exigirDueno,
    resumen,
    detalle,
    registrarMovimiento,
    revisarCumplimiento,

    listar(usuarioId: string): ResumenCajita[] {
      return repos.cajitas.donde((c) => c.duenoId === usuarioId).map(resumen);
    },

    crear(usuarioId: string, d: DatosCajita): DetalleCajita {
      const ahora = new Date().toISOString();
      const propias = repos.cajitas.donde((c) => c.duenoId === usuarioId).length;
      const c = repos.cajitas.insertar({
        id: repos.cajitas.nuevoId(),
        duenoId: usuarioId,
        titulo: d.titulo,
        categoria: d.categoria,
        descripcion: d.descripcion ?? "",
        metaUsd: d.metaUsd,
        fechaInicio: ahora,
        fechaObjetivo: new Date(d.fechaObjetivo).toISOString(),
        aporte: {
          montoUsd: d.aporte.montoUsd,
          frecuencia: d.aporte.frecuencia,
          proximaFecha: d.aporte.proximaFecha ? new Date(d.aporte.proximaFecha).toISOString() : siguienteFecha(ahora, d.aporte.frecuencia),
          activo: d.aporte.montoUsd > 0,
        },
        depositadoUsd: 0,
        estado: "activa",
        custodio: CUSTODIO,
        color: d.color ?? COLORES[propias % COLORES.length],
        creadaEn: ahora,
      });
      return detalle(c.id);
    },

    actualizar(usuarioId: string, id: string, cambios: CambiosCajita): DetalleCajita {
      const c = obtener(id);
      exigirDueno(usuarioId, c);
      const { aporte, fechaObjetivo, ...resto } = cambios;
      repos.cajitas.actualizar(id, {
        ...resto,
        ...(fechaObjetivo ? { fechaObjetivo: new Date(fechaObjetivo).toISOString() } : {}),
        ...(aporte ? { aporte: { ...c.aporte, ...aporte } } : {}),
      });
      return detalle(id);
    },

    /** El usuario mueve plata de su saldo Belo a la cajita (la custodia el aliado, simulado). */
    aportar(usuarioId: string, id: string, montoUsd: number, programado = false): DetalleCajita {
      const c = obtener(id);
      exigirDueno(usuarioId, c);
      if (c.estado === "cumplida") throw conflicto("Esta cajita ya está cumplida.");
      const u = repos.usuarios.buscar(usuarioId)!;
      if (u.saldoUsd < montoUsd) {
        throw conflicto(`Tu saldo es US$ ${u.saldoUsd.toFixed(2)}. No alcanza para aportar US$ ${montoUsd.toFixed(2)}.`);
      }
      const ahora = new Date().toISOString();
      repos.usuarios.actualizar(u.id, { saldoUsd: redondear(u.saldoUsd - montoUsd) });
      repos.cajitas.actualizar(c.id, {
        depositadoUsd: redondear(c.depositadoUsd + montoUsd),
        ...(programado ? { aporte: { ...c.aporte, proximaFecha: siguienteFecha(c.aporte.proximaFecha, c.aporte.frecuencia) } } : {}),
      });
      registrarMovimiento({
        usuarioId,
        tipo: "aporte",
        montoUsd: -montoUsd,
        fecha: ahora,
        descripcion: `${programado ? "Aporte programado" : "Aporte"} a «${c.titulo}»`,
        cajitaId: c.id,
      });
      return detalle(id);
    },

    ejecutarProgramado(usuarioId: string, id: string): DetalleCajita {
      const c = obtener(id);
      if (!c.aporte.activo || c.aporte.montoUsd <= 0) throw conflicto("Esta cajita no tiene un aporte programado activo.");
      return this.aportar(usuarioId, id, c.aporte.montoUsd, true);
    },
  };
}

export type ServicioCajitas = ReturnType<typeof crearServicioCajitas>;
