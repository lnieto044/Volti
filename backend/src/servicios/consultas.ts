// Lecturas para las pantallas: inicio, pagos por recibir, referidos, movimientos y datos.
import { ESTADOS_RESERVADOS, publico, redondear } from "../domain/reglas";
import type {
  BaseDatos,
  Coleccion,
  Inicio,
  ItemFeed,
  Movimiento,
  NodoReferido,
  Pagina,
  PagoPorRecibir,
  PorRecibir,
  Referidos,
  ResumenDatos,
  TipoMovimiento,
  Usuario,
  UsuarioPublico,
} from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import type { ServicioCajitas } from "./cajitas";
import type { ServicioGrupos } from "./grupos";
import { invalido, noEncontrado } from "./errores";

const DESCRIPCIONES: Record<Coleccion, string> = {
  usuarios: "Personas con cuenta Belo: ahorradores, freelancers y proveedores",
  contactos: "Red de contactos (directos y de segundo grado) que usa la IA de Belo",
  cajitas: "Cajitas con intención: un propósito, una meta y un plazo",
  nodos: "Pasos de cada cajita: servicios, compras, ahorros e hitos",
  propuestas: "Propuestas enviadas desde la recomendación de la IA de Belo",
  invitaciones: "Invitaciones por WhatsApp a personas de fuera de Belo",
  movimientos: "Ingresos, aportes, cuotas, pozos, pagos liberados, comisiones y pagos recibidos",
  grupos: "Cajitas sociales con líder: grupo, cuota, reserva solidaria y turnos",
  miembros: "Personas de cada cajita social con su turno y su moneda",
  cuotas: "Cuotas de cada período: pagadas, en gracia o cubiertas por la garantía",
  entregas: "Pozos entregados a quien tenía el turno",
  alertas: "Alertas de seguridad con lo que puede hacer la persona",
  dispositivos: "Dispositivos de confianza, bloqueados o revocados",
  verificaciones: "Resultados del verificador de estafas (sin guardar el mensaje)",
  pools: "Project Pool: proyectos en común de freelancers con un aliado regulado",
  integrantes: "Integrantes de cada Project Pool con su parte del reparto",
  hitos: "Hitos de cada Project Pool: fondeo, entrega, aprobación y pago",
};

function paginar<T>(xs: T[], pagina = 1, tam = 20): Pagina<T> {
  const p = Math.max(1, pagina);
  const t = Math.min(100, Math.max(1, tam));
  return { items: xs.slice((p - 1) * t, p * t), total: xs.length, pagina: p, tam: t };
}

export function crearServicioConsultas(repos: Repos, cajitas: ServicioCajitas, grupos: ServicioGrupos) {
  const usuario = (id: string) => {
    const u = repos.usuarios.buscar(id);
    if (!u) throw noEncontrado("El usuario");
    return u;
  };

  /** Perfiles que se pueden elegir en el selector de cuenta de la demo, en este orden. */
  const IDS_DEMO = ["usr_201", "usr_001", "usr_202", "usr_205", "usr_002", "usr_004", "usr_005", "usr_003", "usr_212"];

  /** Hasta 3 perfiles de la demo (sin contar a esta persona) que sí tienen datos en un módulo: los que más tienen primero. */
  const ejemplosDemo = (usuarioId: string, cuantos: (id: string) => number): UsuarioPublico[] =>
    IDS_DEMO.filter((id) => id !== usuarioId)
      .map((id) => repos.usuarios.buscar(id))
      .filter((x): x is Usuario => !!x)
      .map((x) => ({ x, n: cuantos(x.id) }))
      .filter((e) => e.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 3)
      .map((e) => publico(e.x));

  const pagosDe = (usuarioId: string): PagoPorRecibir[] =>
    repos.nodos
      .donde((n) => n.beneficiarioId === usuarioId && ["vinculado", "fondeado", "entregado", "liberado"].includes(n.estado))
      .map((n) => {
        const c = cajitas.obtener(n.cajitaId);
        return {
          nodo: n,
          cajita: { id: c.id, titulo: c.titulo, categoria: c.categoria },
          dueno: publico(usuario(c.duenoId)),
          asegurado: ESTADOS_RESERVADOS.includes(n.estado) || n.estado === "liberado",
        };
      })
      .sort((a, b) => a.nodo.fechaLimite.localeCompare(b.nodo.fechaLimite));

  return {
    usuario,

    usuariosDemo() {
      const fijos = IDS_DEMO.map((id) => repos.usuarios.buscar(id)).filter((u): u is Usuario => !!u);
      const invitados = repos.usuarios.donde((u) => !!u.invitadoPor && (u.bio.includes("invitación de WhatsApp") || u.bio.includes("desde un link")));
      return [...fijos, ...invitados].map((u) => ({ ...publico(u), saldoUsd: u.saldoUsd }));
    },

    usuarios(f: { rol?: string; habilidad?: string; q?: string; pagina?: number; tam?: number }) {
      const q = f.q?.toLowerCase().trim();
      const lista = repos.usuarios
        .donde((u) => (!f.rol || u.rol === f.rol) && (!f.habilidad || u.habilidades.includes(f.habilidad as never)))
        .filter((u) => !q || `${u.nombre} ${u.ciudad} ${u.belotag}`.toLowerCase().includes(q))
        .map(publico);
      return paginar(lista, f.pagina, f.tam);
    },

    inicio(usuarioId: string): Inicio {
      const u = usuario(usuarioId);
      const resumenes = repos.cajitas.donde((c) => c.duenoId === u.id).map((c) => cajitas.resumen(c));
      const activas = resumenes.filter((r) => r.cajita.estado === "activa");
      const principal = [...activas].sort((a, b) => b.nodosTotal - a.nodosTotal || b.depositadoUsd - a.depositadoUsd)[0];
      const proximo = activas
        .filter((r) => r.cajita.aporte.activo)
        .sort((a, b) => a.cajita.aporte.proximaFecha.localeCompare(b.cajita.aporte.proximaFecha))[0];
      const pagos = pagosDe(u.id).filter((p) => p.nodo.estado !== "liberado");
      const invs = repos.invitaciones.donde((i) => i.invitadorId === u.id);
      return {
        usuario: u,
        cajitas: resumenes,
        principal: principal ? cajitas.detalle(principal.cajita.id) : null,
        actividad: repos.movimientos
          .donde((m) => m.usuarioId === u.id)
          .sort((a, b) => b.fecha.localeCompare(a.fecha))
          .slice(0, 6),
        porRecibir: {
          totalUsd: redondear(pagos.reduce((s, p) => s + p.nodo.montoUsd, 0)),
          aseguradoUsd: redondear(pagos.filter((p) => p.asegurado).reduce((s, p) => s + p.nodo.montoUsd, 0)),
          cantidad: pagos.length,
        },
        proximoAporte: proximo
          ? { cajitaId: proximo.cajita.id, titulo: proximo.cajita.titulo, montoUsd: proximo.cajita.aporte.montoUsd, fecha: proximo.cajita.aporte.proximaFecha }
          : null,
        referidos: { enviadas: invs.length, aceptadas: invs.filter((i) => i.estado === "aceptada").length },
        ...this.inicioSocial(u.id),
      };
    },

    /** Lo de las cajitas sociales que se ve en el inicio: grupo activo, próxima cuota y actividad mezclada. */
    inicioSocial(usuarioId: string) {
      const u = usuario(usuarioId);
      const mis = grupos.misGrupos(u.id);
      const activo = mis.find((r) => r.grupo.estado === "activa") ?? null;
      const det = activo ? grupos.detalle(activo.grupo.id, u.id) : null;
      const pago = det?.proximaCuota?.totalUsd;
      const feed: ItemFeed[] = [];
      const propios = repos.movimientos.donde((m) => m.usuarioId === u.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10);
      for (const m of propios) {
        const [titulo, resto] = m.descripcion.split(" · ");
        if (m.tipo === "ingreso") {
          feed.push({ id: m.id, tipo: "ingreso", titulo, detalle: `${resto ? resto.charAt(0).toUpperCase() + resto.slice(1) : "Cuenta virtual en USD de Belo"}${pago ? ` · US$ ${pago} van a tu cuota` : ""}`, montoUsd: m.montoUsd, iniciales: titulo.replace(/^(Cobro|Pago) de /, "").split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase(), fecha: m.fecha });
        } else if (m.tipo === "pozo") {
          const g = m.grupoId ? repos.grupos.buscar(m.grupoId) : undefined;
          feed.push({ id: m.id, tipo: "pozo", titulo: "Recibiste el pozo", detalle: g ? `Turno ${m.descripcion.match(/turno (\d+)/i)?.[1] ?? ""} · ${g.personas} cuotas de US$ ${g.cuotaUsd}` : m.descripcion, montoUsd: m.montoUsd, usuario: publico(u), fecha: m.fecha });
        } else if (m.tipo !== "cuota") {
          feed.push({ id: m.id, tipo: "movimiento", titulo, detalle: resto ?? "", montoUsd: m.montoUsd, fecha: m.fecha });
        }
      }
      if (det) {
        for (const q of det.cuotasPeriodo.filter((x) => x.usuarioId !== u.id)) {
          if (["cubierta_reserva", "cubierta_grupo"].includes(q.estado)) {
            feed.push({ id: q.id, tipo: "cubierto", titulo: `La reserva cubrió a ${q.usuario.nombre.split(" ")[0]}`, detalle: "Se descuenta de su turno · sin intereses", etiqueta: { texto: "Cubierto", tono: "alerta" }, usuario: q.usuario, fecha: new Date(new Date(q.vence).getTime() + 3 * 86400000).toISOString() });
          } else if (q.estado === "pagada" && q.pagadaEn) {
            feed.push({ id: q.id, tipo: "cuota", titulo: q.usuario.nombre, detalle: `Pagó su cuota en ${q.moneda}`, montoUsd: q.montoUsd, usuario: q.usuario, fecha: q.pagadaEn });
          }
        }
      }
      for (const a of repos.alertas.donde((x) => x.usuarioId === u.id && x.nivel === "bloqueado" && x.tipo === "phishing")) {
        feed.push({ id: a.id, tipo: "alerta", titulo: "Mensaje sospechoso bloqueado", detalle: a.detalle.replace(" a una cuenta personal", " por fuera").split(" · ")[0], etiqueta: { texto: "Rojo", tono: "error" }, fecha: a.fecha });
      }
      feed.sort((a, b) => b.fecha.localeCompare(a.fecha));
      const elegidos = [
        ...feed.filter((x) => x.tipo === "ingreso").slice(0, 1),
        ...feed.filter((x) => x.tipo === "pozo").slice(0, 1),
        ...feed.filter((x) => x.tipo === "cubierto").slice(0, 1),
        ...feed.filter((x) => x.tipo === "cuota").slice(0, 1),
        ...feed.filter((x) => x.tipo === "alerta").slice(0, 1),
      ];
      const resto = feed.filter((x) => !elegidos.includes(x));
      return {
        social: det
          ? {
              grupo: activo!,
              miembros: det.miembros.map((m) => ({ usuario: m.usuario, turno: m.miembro.turno })),
              proximaCuota: det.proximaCuota,
              recibeEsteMes: det.receptor?.id === u.id,
            }
          : null,
        grupos: mis,
        feed: [...elegidos, ...resto].slice(0, 6),
        ultimoIngreso: repos.movimientos.donde((m) => m.usuarioId === u.id && m.tipo === "ingreso").sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null,
      };
    },

    porRecibir(usuarioId: string): PorRecibir {
      const u = usuario(usuarioId);
      const todos = pagosDe(u.id);
      const pendientes = todos.filter((p) => p.nodo.estado !== "liberado");
      const recibidos = todos.filter((p) => p.nodo.estado === "liberado").reverse();
      const suma = (xs: PagoPorRecibir[]) => redondear(xs.reduce((s, p) => s + p.nodo.montoUsd, 0));
      // Sin pagos todavía: perfiles de la demo que sí tienen, para ver un ejemplo (los que más tienen primero).
      const ejemplos = todos.length ? [] : ejemplosDemo(u.id, (id) => pagosDe(id).length);
      return {
        usuario: publico(u),
        totalComprometidoUsd: suma(pendientes),
        totalAseguradoUsd: suma(pendientes.filter((p) => p.asegurado)),
        totalRecibidoUsd: suma(recibidos),
        pendientes,
        recibidos,
        ejemplos,
      };
    },

    /** Para un módulo vacío: perfiles de la demo que sí tienen metas o invitaciones, para ver un ejemplo real. */
    ejemplos(usuarioId: string, modulo: "metas" | "referidos"): UsuarioPublico[] {
      return ejemplosDemo(usuarioId, (id) =>
        modulo === "metas" ? repos.cajitas.donde((c) => c.duenoId === id).length : repos.invitaciones.donde((i) => i.invitadorId === id).length,
      );
    },

    /** Propuestas que le llegaron a esta persona y todavía no respondió. */
    propuestasRecibidas(usuarioId: string) {
      return repos.propuestas
        .donde((p) => p.freelancerId === usuarioId && p.estado === "enviada")
        .map((p) => {
          const n = repos.nodos.buscar(p.nodoId)!;
          const c = cajitas.obtener(n.cajitaId);
          return { propuesta: p, nodo: n, cajita: { id: c.id, titulo: c.titulo }, dueno: publico(usuario(c.duenoId)) };
        });
    },

    referidos(usuarioId: string): Referidos {
      const u = usuario(usuarioId);
      const invs = repos.invitaciones.donde((i) => i.invitadorId === u.id).sort((a, b) => b.creadaEn.localeCompare(a.creadaEn));
      const contar = (e: string) => invs.filter((i) => i.estado === e).length;
      const hijos = (id: string, profundidad: number): NodoReferido[] =>
        profundidad > 3 ? [] : repos.usuarios.donde((x) => x.invitadoPor === id).map((x) => ({ usuario: publico(x), invitados: hijos(x.id, profundidad + 1) }));
      const ranking = new Map<string, { enviadas: number; aceptadas: number }>();
      for (const i of repos.invitaciones.todos()) {
        const r = ranking.get(i.invitadorId) ?? { enviadas: 0, aceptadas: 0 };
        r.enviadas++;
        if (i.estado === "aceptada") r.aceptadas++;
        ranking.set(i.invitadorId, r);
      }
      return {
        resumen: {
          enviadas: invs.length,
          abiertas: contar("abierta"),
          aceptadas: contar("aceptada"),
          vencidas: contar("vencida"),
          conversionPct: invs.length ? Math.round((contar("aceptada") / invs.length) * 100) : 0,
        },
        invitaciones: invs,
        arbol: { usuario: publico(u), invitados: hijos(u.id, 1) },
        ranking: [...ranking.entries()]
          .map(([id, r]) => ({ usuario: publico(usuario(id)), ...r }))
          .sort((a, b) => b.aceptadas - a.aceptadas || b.enviadas - a.enviadas)
          .slice(0, 8),
      };
    },

    movimientos(usuarioId: string, f: { tipo?: string; pagina?: number; tam?: number; todos?: boolean }): Pagina<Movimiento> {
      const lista = repos.movimientos
        .donde((m) => (f.todos || m.usuarioId === usuarioId) && (!f.tipo || m.tipo === (f.tipo as TipoMovimiento)))
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      return paginar(lista, f.pagina, f.tam);
    },

    /** Simula que llega un pago en dólares a la billetera Belo. */
    registrarIngreso(usuarioId: string, montoUsd: number, descripcion?: string) {
      const u = usuario(usuarioId);
      repos.usuarios.actualizar(u.id, { saldoUsd: redondear(u.saldoUsd + montoUsd) });
      cajitas.registrarMovimiento({
        usuarioId: u.id,
        tipo: "ingreso",
        montoUsd,
        fecha: new Date().toISOString(),
        descripcion: descripcion || "Pago recibido del exterior",
      });
      return { saldoUsd: usuario(u.id).saldoUsd };
    },

    resumenDatos(): ResumenDatos {
      const nombres = Object.keys(DESCRIPCIONES) as Coleccion[];
      const colecciones = nombres.map((nombre) => ({
        nombre,
        registros: repos.almacen.coleccion(nombre).length,
        descripcion: DESCRIPCIONES[nombre],
      }));
      return { meta: repos.almacen.meta, colecciones, total: colecciones.reduce((s, c) => s + c.registros, 0) };
    },

    datos(nombre: string, f: { pagina?: number; tam?: number; q?: string }): Pagina<BaseDatos[Coleccion][number]> {
      if (!(nombre in DESCRIPCIONES)) throw invalido(`La colección «${nombre}» no existe.`);
      const filas = repos.almacen.coleccion(nombre as Coleccion) as BaseDatos[Coleccion][number][];
      const q = f.q?.toLowerCase().trim();
      return paginar(q ? filas.filter((x) => JSON.stringify(x).toLowerCase().includes(q)) : filas, f.pagina, f.tam);
    },
  };
}

export type ServicioConsultas = ReturnType<typeof crearServicioConsultas>;
