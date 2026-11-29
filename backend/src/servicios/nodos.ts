import {
  ESTADOS_RESERVADOS,
  accionesPermitidas,
  calcularComision,
  creaCiclo,
  CUSTODIO,
  estadoInicial,
  ICONO_POR_HABILIDAD,
  publico,
  redondear,
  validarLiberacion,
} from "../domain/reglas";
import type { AccionNodo, Cajita, DetalleNodo, Nodo } from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import type { CambiosNodo, DatosNodo } from "../api/esquemas";
import type { ServicioCajitas } from "./cajitas";
import { conflicto, invalido, noEncontrado, prohibido } from "./errores";

export function crearServicioNodos(repos: Repos, cajitas: ServicioCajitas) {
  const obtener = (id: string) => {
    const n = repos.nodos.buscar(id);
    if (!n) throw noEncontrado("El nodo");
    return n;
  };

  const rolDe = (usuarioId: string, cajita: Cajita, nodo: Nodo) =>
    cajita.duenoId === usuarioId ? "dueno" : nodo.beneficiarioId === usuarioId ? "beneficiario" : "otro";

  const evento = (n: Nodo, texto: string, actorId?: string) =>
    repos.nodos.actualizar(n.id, { historial: [...n.historial, { fecha: new Date().toISOString(), evento: texto, actorId }] });

  const validarDependencias = (nodoId: string, cajitaId: string, dependeDe: string[]) => {
    const propios = repos.nodos.donde((n) => n.cajitaId === cajitaId);
    for (const d of dependeDe) {
      if (d === nodoId) throw invalido("Un nodo no puede depender de sí mismo.");
      if (!propios.some((n) => n.id === d)) throw invalido("Las dependencias deben ser nodos de la misma cajita.");
    }
    if (creaCiclo(nodoId, dependeDe, propios)) throw invalido("Esas dependencias crean un ciclo entre nodos.");
  };

  /** Cierra propuestas e invitaciones pendientes del nodo. */
  const cerrarPendientes = (nodoId: string, salvo?: { propuestaId?: string; invitacionId?: string }) => {
    const ahora = new Date().toISOString();
    for (const p of repos.propuestas.donde((p) => p.nodoId === nodoId && p.estado === "enviada" && p.id !== salvo?.propuestaId)) {
      repos.propuestas.actualizar(p.id, { estado: "rechazada", respondidaEn: ahora });
    }
    for (const i of repos.invitaciones.donde((i) => i.nodoId === nodoId && (i.estado === "enviada" || i.estado === "abierta") && i.id !== salvo?.invitacionId)) {
      repos.invitaciones.actualizar(i.id, { estado: "vencida" });
    }
  };

  const detalle = (usuarioId: string, id: string): DetalleNodo => {
    const n = obtener(id);
    const c = cajitas.obtener(n.cajitaId);
    const todos = repos.nodos.donde((x) => x.cajitaId === c.id);
    const benef = n.beneficiarioId ? repos.usuarios.buscar(n.beneficiarioId) : undefined;
    const { comisionUsd, recibeUsd } = calcularComision(n.montoUsd);
    return {
      nodo: { ...n, beneficiario: benef ? publico(benef) : undefined },
      cajita: c,
      resumen: cajitas.resumen(c),
      dueno: publico(repos.usuarios.buscar(c.duenoId)!),
      dependencias: n.dependeDe.map((d) => todos.find((x) => x.id === d)).filter((x): x is Nodo => !!x).map(({ id, titulo, estado }) => ({ id, titulo, estado })),
      propuestas: repos.propuestas
        .donde((p) => p.nodoId === n.id)
        .map((p) => ({ ...p, freelancer: publico(repos.usuarios.buscar(p.freelancerId)!) })),
      invitaciones: repos.invitaciones.donde((i) => i.nodoId === n.id),
      acciones: accionesPermitidas(n, rolDe(usuarioId, c, n)),
      liberacion: { ...validarLiberacion(n, todos), comisionUsd, recibeUsd, custodio: CUSTODIO },
    };
  };

  return {
    obtener,
    rolDe,
    evento,
    cerrarPendientes,
    detalle,

    crear(usuarioId: string, cajitaId: string, d: DatosNodo): DetalleNodo {
      const c = cajitas.obtener(cajitaId);
      cajitas.exigirDueno(usuarioId, c);
      if (c.estado === "cumplida") throw conflicto("La cajita ya está cumplida; crea una nueva para otro propósito.");
      const id = repos.nodos.nuevoId();
      validarDependencias(id, c.id, d.dependeDe);
      const ahora = new Date().toISOString();
      repos.nodos.insertar({
        id,
        cajitaId: c.id,
        titulo: d.titulo,
        tipo: d.tipo,
        habilidad: d.tipo === "servicio" || d.tipo === "compra" ? d.habilidad : undefined,
        descripcion: d.descripcion ?? "",
        montoUsd: d.tipo === "hito" ? 0 : redondear(d.montoUsd),
        fechaLimite: new Date(d.fechaLimite).toISOString(),
        dependeDe: d.dependeDe,
        estado: estadoInicial(d.tipo),
        condicion: d.condicion,
        checklist: d.checklist.map((texto, i) => ({ id: `${id}_c${i + 1}`, texto, hecho: false })),
        color: d.color ?? c.color,
        icono: d.icono ?? (d.habilidad ? ICONO_POR_HABILIDAD[d.habilidad] : d.tipo === "ahorro" ? "alcancia" : "check"),
        historial: [{ fecha: ahora, evento: "Nodo creado", actorId: usuarioId }],
        creadoEn: ahora,
      });
      return detalle(usuarioId, id);
    },

    actualizar(usuarioId: string, id: string, d: CambiosNodo): DetalleNodo {
      const n = obtener(id);
      const c = cajitas.obtener(n.cajitaId);
      cajitas.exigirDueno(usuarioId, c);
      if (["liberado", "cumplido", "cancelado"].includes(n.estado)) throw conflicto("Este nodo ya está cerrado y no se puede editar.");
      const bloqueado = ESTADOS_RESERVADOS.includes(n.estado);
      if (bloqueado && d.montoUsd !== undefined && d.montoUsd !== n.montoUsd) {
        throw conflicto("El monto ya está reservado. Para cambiarlo, cancela el nodo y créalo de nuevo.");
      }
      if (d.tipo && d.tipo !== n.tipo && n.estado !== estadoInicial(n.tipo)) {
        throw conflicto("Solo se puede cambiar el tipo de un nodo que todavía no avanzó.");
      }
      if (d.dependeDe) validarDependencias(n.id, c.id, d.dependeDe);
      const tipo = d.tipo ?? n.tipo;
      repos.nodos.actualizar(id, {
        ...(d.titulo ? { titulo: d.titulo } : {}),
        ...(d.descripcion !== undefined ? { descripcion: d.descripcion } : {}),
        ...(d.montoUsd !== undefined ? { montoUsd: tipo === "hito" ? 0 : redondear(d.montoUsd) } : {}),
        ...(d.fechaLimite ? { fechaLimite: new Date(d.fechaLimite).toISOString() } : {}),
        ...(d.dependeDe ? { dependeDe: d.dependeDe } : {}),
        ...(d.condicion ? { condicion: d.condicion } : {}),
        ...(d.color ? { color: d.color } : {}),
        ...(d.icono ? { icono: d.icono } : {}),
        ...(d.habilidad ? { habilidad: d.habilidad } : {}),
        ...(d.tipo && d.tipo !== n.tipo ? { tipo, estado: estadoInicial(tipo) } : {}),
        ...(d.checklist
          ? {
              checklist: d.checklist.map((texto, i) => ({
                id: `${n.id}_c${i + 1}`,
                texto,
                hecho: n.checklist.find((x) => x.texto === texto)?.hecho ?? false,
              })),
            }
          : {}),
      });
      evento(obtener(id), "Nodo editado", usuarioId);
      return detalle(usuarioId, id);
    },

    eliminar(usuarioId: string, id: string) {
      const n = obtener(id);
      const c = cajitas.obtener(n.cajitaId);
      cajitas.exigirDueno(usuarioId, c);
      if (["fondeado", "entregado", "liberado"].includes(n.estado)) {
        throw conflicto("No se puede borrar un nodo con plata reservada o pagada. Puedes cancelarlo.");
      }
      cerrarPendientes(n.id);
      for (const otro of repos.nodos.donde((x) => x.dependeDe.includes(n.id))) {
        repos.nodos.actualizar(otro.id, { dependeDe: otro.dependeDe.filter((d) => d !== n.id) });
      }
      repos.nodos.eliminar(n.id);
      return { ok: true };
    },

    marcarItem(usuarioId: string, id: string, itemId: string, hecho: boolean): DetalleNodo {
      const n = obtener(id);
      const c = cajitas.obtener(n.cajitaId);
      if (rolDe(usuarioId, c, n) === "otro") throw prohibido("Solo el dueño o quien recibe el pago pueden marcar la lista.");
      if (["liberado", "cumplido", "cancelado"].includes(n.estado)) throw conflicto("Este nodo ya está cerrado.");
      if (!n.checklist.some((i) => i.id === itemId)) throw noEncontrado("El punto de la lista");
      repos.nodos.actualizar(id, { checklist: n.checklist.map((i) => (i.id === itemId ? { ...i, hecho } : i)) });
      return detalle(usuarioId, id);
    },

    accion(usuarioId: string, id: string, accion: AccionNodo): DetalleNodo {
      const n = obtener(id);
      const c = cajitas.obtener(n.cajitaId);
      const rol = rolDe(usuarioId, c, n);
      if (!accionesPermitidas(n, rol).includes(accion)) {
        throw conflicto(`No puedes «${accion}» este nodo en su estado actual (${n.estado.replace("_", " ")}).`);
      }
      const r = cajitas.resumen(c);
      const ahora = new Date().toISOString();

      switch (accion) {
        case "fondear": {
          if (r.disponibleUsd < n.montoUsd) {
            const falta = redondear(n.montoUsd - r.disponibleUsd);
            throw conflicto(
              `Faltan US$ ${falta.toFixed(2)} disponibles en la cajita. Haz un aporte o espera tu aporte programado.`,
              { faltaUsd: falta, disponibleUsd: r.disponibleUsd },
            );
          }
          repos.nodos.actualizar(n.id, { estado: n.tipo === "ahorro" ? "cumplido" : "fondeado" });
          evento(obtener(n.id), `US$ ${n.montoUsd.toFixed(2)} reservados en la cajita (${CUSTODIO})`, usuarioId);
          break;
        }
        case "cumplir": {
          repos.nodos.actualizar(n.id, { estado: "cumplido", checklist: n.checklist.map((i) => ({ ...i, hecho: true })) });
          evento(obtener(n.id), "Hito marcado como cumplido", usuarioId);
          break;
        }
        case "entregar": {
          repos.nodos.actualizar(n.id, { estado: "entregado" });
          evento(obtener(n.id), "Entregable marcado como hecho; espera la aprobación del dueño", usuarioId);
          break;
        }
        case "liberar": {
          const v = validarLiberacion(n, repos.nodos.donde((x) => x.cajitaId === c.id));
          if (!v.ok) throw conflicto("Todavía no se puede liberar el pago.", v);
          const { comisionUsd } = calcularComision(n.montoUsd);
          const dueno = repos.usuarios.buscar(c.duenoId)!;
          if (dueno.saldoUsd < comisionUsd) {
            throw conflicto(`La comisión de US$ ${comisionUsd.toFixed(2)} se cobra a tu saldo Belo y no alcanza.`);
          }
          const benef = repos.usuarios.buscar(n.beneficiarioId!)!;
          repos.nodos.actualizar(n.id, { estado: "liberado" });
          repos.usuarios.actualizar(dueno.id, { saldoUsd: redondear(dueno.saldoUsd - comisionUsd) });
          repos.usuarios.actualizar(benef.id, {
            saldoUsd: redondear(benef.saldoUsd + n.montoUsd),
            proyectosCompletados: benef.proyectosCompletados + 1,
            proyectosActivos: Math.max(0, benef.proyectosActivos - 1),
          });
          cajitas.registrarMovimiento({ usuarioId: dueno.id, tipo: "liberacion", montoUsd: -n.montoUsd, fecha: ahora, descripcion: `Pago liberado: ${n.titulo}`, cajitaId: c.id, nodoId: n.id, contraparteId: benef.id });
          cajitas.registrarMovimiento({ usuarioId: dueno.id, tipo: "comision", montoUsd: -comisionUsd, fecha: ahora, descripcion: `Comisión de Belo (1,5%) · ${n.titulo}`, cajitaId: c.id, nodoId: n.id });
          cajitas.registrarMovimiento({ usuarioId: benef.id, tipo: "recibido", montoUsd: n.montoUsd, fecha: ahora, descripcion: `Pago recibido: ${n.titulo} («${c.titulo}»)`, cajitaId: c.id, nodoId: n.id, contraparteId: dueno.id });
          evento(obtener(n.id), `Pago de US$ ${n.montoUsd.toFixed(2)} liberado a ${benef.nombre}`, usuarioId);
          break;
        }
        case "desvincular": {
          cerrarPendientes(n.id);
          if (n.beneficiarioId && n.estado === "vinculado") {
            const b = repos.usuarios.buscar(n.beneficiarioId);
            if (b) repos.usuarios.actualizar(b.id, { proyectosActivos: Math.max(0, b.proyectosActivos - 1) });
          }
          repos.nodos.actualizar(n.id, { estado: "por_vincular", beneficiarioId: undefined, origenVinculo: undefined });
          evento(obtener(n.id), "Se quitó a quien recibe el pago", usuarioId);
          break;
        }
        case "cancelar": {
          cerrarPendientes(n.id);
          repos.nodos.actualizar(n.id, { estado: "cancelado" });
          evento(obtener(n.id), ESTADOS_RESERVADOS.includes(n.estado) ? "Nodo cancelado; el monto reservado vuelve a estar disponible" : "Nodo cancelado", usuarioId);
          break;
        }
      }
      cajitas.revisarCumplimiento(c.id);
      return detalle(usuarioId, n.id);
    },
  };
}

export type ServicioNodos = ReturnType<typeof crearServicioNodos>;
