// Cajitas sociales con líder: turnos, cuotas, reserva solidaria y garantía en cascada.
// La plata la custodia Belo: la líder no puede retirar el pozo ni la reserva; cada cuota la confirma la persona.
import { publico, redondear } from "../domain/reglas";
import {
  ATRASOS_PARA_BLOQUEO,
  ESTADOS_SALDADOS,
  MAX_PERSONAS,
  MESES_BLOQUEO,
  MIN_PERSONAS,
  PAISES,
  aLocal,
  calcularGrupo,
  cascadaAtraso,
  monedaDe,
  puntajeLider,
  rendimientoReserva,
  reputacionMiembro,
  reservaGrupo,
  sortearTurnos,
  vencimiento,
} from "../domain/social";
import type {
  AccionGrupo,
  CasoAtraso,
  Cuota,
  DetalleGrupo,
  Grupo,
  InvitacionGrupo,
  MiembroVista,
  Movimiento,
  PerfilLider,
  ProximaCuota,
  ResumenGrupo,
  Usuario,
} from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import { conflicto, invalido, noEncontrado, prohibido } from "./errores";

const ahora = () => new Date().toISOString();
const sumarMeses = (iso: string, n: number) => {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString();
};

export interface DatosGrupo {
  nombre: string;
  meta: string;
  cuotaUsd: number;
  frecuencia: Grupo["frecuencia"];
  personas: number;
  reservaPct: number;
  tipo?: Grupo["tipo"];
}

export interface DatosUnirse {
  nombre?: string;
  documento?: string;
  pais?: string;
  telefono?: string;
}

export function crearServicioGrupos(repos: Repos) {
  const obtener = (id: string) => {
    const g = repos.grupos.buscar(id);
    if (!g) throw noEncontrado("La cajita");
    return g;
  };
  const usuario = (id: string) => {
    const u = repos.usuarios.buscar(id);
    if (!u) throw noEncontrado("La persona");
    return u;
  };
  const miembrosDe = (g: Grupo) => repos.miembros.donde((m) => m.grupoId === g.id && m.estado === "activo").sort((a, b) => a.turno - b.turno);
  const cuotasDe = (g: Grupo) => repos.cuotas.donde((q) => q.grupoId === g.id);
  const mov = (m: Omit<Movimiento, "id">) => repos.movimientos.insertar({ id: repos.movimientos.nuevoId(), ...m });

  const entregaDe = (g: Grupo, periodo: number) => repos.entregas.primero((e) => e.grupoId === g.id && e.periodo === periodo);
  const receptorDe = (g: Grupo, periodo: number) => miembrosDe(g).find((m) => m.turno === periodo);

  function estadisticasLider(liderId: string) {
    const grupos = repos.grupos.donde((g) => g.liderId === liderId);
    let cerradas = 0;
    let sinMora = 0;
    let cuotas = 0;
    let aTiempo = 0;
    for (const g of grupos) {
      if (g.estado === "cerrada" && g.resumenCierre) {
        cerradas++;
        if (g.resultado !== "con_perdida") sinMora++;
        cuotas += g.resumenCierre.cuotas;
        aTiempo += g.resumenCierre.aTiempo;
      } else {
        const qs = cuotasDe(g).filter((q) => q.estado !== "pendiente");
        cuotas += qs.length;
        aTiempo += qs.filter((q) => q.aTiempo).length;
      }
    }
    const u = usuario(liderId);
    const desde = u.liderDesde ?? grupos.map((g) => g.creadoEn).sort()[0] ?? u.fechaAlta;
    const anios = Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / (365.25 * 86400000)));
    const reclamos = grupos.reduce((s, g) => s + g.reclamos, 0);
    return puntajeLider({ cerradas, sinMora, cuotas, aTiempo, anios, reclamos });
  }

  function resumen(g: Grupo, usuarioId?: string): ResumenGrupo {
    const ms = miembrosDe(g);
    const p = g.turnoActual;
    const periodo = p > 0 ? cuotasDe(g).filter((q) => q.periodo === p) : [];
    const mio = usuarioId ? ms.find((m) => m.usuarioId === usuarioId) : undefined;
    const misPendientes = usuarioId ? cuotasDe(g).filter((q) => q.usuarioId === usuarioId && ["pendiente", "en_gracia"].includes(q.estado)) : [];
    const atrasada = misPendientes.some((q) => new Date(q.vence) < new Date());
    const receptor = p > 0 ? receptorDe(g, p) : undefined;
    return {
      grupo: g,
      lider: publico(usuario(g.liderId)),
      paises: Array.from(new Set(ms.map((m) => usuario(m.usuarioId).pais))),
      miembrosCount: ms.length,
      receptor: receptor ? publico(usuario(receptor.usuarioId)) : undefined,
      pagadas: periodo.filter((q) => ["pagada", "regularizada"].includes(q.estado)).length,
      cubiertas: periodo.filter((q) => ["cubierta_reserva", "cubierta_grupo", "descontada"].includes(q.estado)).length,
      total: g.estado === "activa" ? g.personas : ms.length,
      reserva: reservaGrupo(g, cuotasDe(g)),
      miTurno: mio?.turno || undefined,
      miEstado: mio ? (atrasada ? "atrasada" : misPendientes.length ? "pendiente" : "al_dia") : undefined,
      proximaFecha: g.estado === "activa" && g.inicio ? vencimiento(g.inicio, Math.min(g.personas, p + (entregaDe(g, p) ? 1 : 0)), g.frecuencia, g.diaCuota) : undefined,
    };
  }

  function proximaCuota(g: Grupo, usuarioId: string): ProximaCuota | null {
    const mio = miembrosDe(g).find((m) => m.usuarioId === usuarioId);
    if (!mio || g.estado === "cerrada" || !g.inicio) return null;
    const u = usuario(usuarioId);
    const c = calcularGrupo(g.personas, g.cuotaUsd, g.reservaPct);
    const propias = cuotasDe(g).filter((q) => q.usuarioId === usuarioId).sort((a, b) => a.periodo - b.periodo);
    const abierta = propias.find((q) => ["pendiente", "en_gracia"].includes(q.estado));
    const cubierta = propias.find((q) => ["cubierta_reserva", "cubierta_grupo"].includes(q.estado));
    const periodo = abierta?.periodo ?? (g.estado === "activa" ? Math.min(g.personas, g.turnoActual + 1) : 1);
    if (g.estado === "activa" && !abierta && g.turnoActual >= g.personas) return null;
    return {
      periodo,
      cuotaUsd: g.cuotaUsd,
      reservaUsd: c.reservaPorTurnoUsd,
      totalUsd: c.pagoPorTurnoUsd,
      moneda: monedaDe(u.pais),
      montoLocal: aLocal(c.pagoPorTurnoUsd, u.pais),
      vence: abierta?.vence ?? vencimiento(g.inicio, periodo, g.frecuencia, g.diaCuota),
      pagada: false,
      cuotaId: abierta?.id,
      regularizar: !!cubierta && !abierta,
    };
  }

  function caso(g: Grupo): CasoAtraso | null {
    const q = cuotasDe(g)
      .filter((x) => (x.cubiertaReservaUsd ?? 0) + (x.cubiertaGrupoUsd ?? 0) > 0)
      .sort((a, b) => b.periodo - a.periodo)[0];
    if (!q) return null;
    const m = miembrosDe(g).find((x) => x.usuarioId === q.usuarioId);
    const receptor = receptorDe(g, q.periodo);
    const entrega = entregaDe(g, q.periodo);
    const yaCobro = !!m && !!entregaDe(g, m.turno) && m.turno <= q.periodo;
    const cubierto = (q.cubiertaReservaUsd ?? 0) + (q.cubiertaGrupoUsd ?? 0);
    return {
      usuario: publico(usuario(q.usuarioId)),
      periodo: q.periodo,
      turno: m?.turno ?? 0,
      cuotaUsd: q.montoUsd,
      cubiertoReservaUsd: q.cubiertaReservaUsd ?? 0,
      cubiertoGrupoUsd: q.cubiertaGrupoUsd ?? 0,
      receptor: receptor ? publico(usuario(receptor.usuarioId)) : undefined,
      recibioUsd: entrega?.montoUsd ?? redondear(g.cuotaUsd * g.personas),
      yaCobro,
      cobraEnSuTurnoUsd: redondear(g.cuotaUsd * g.personas - (q.estado === "regularizada" ? 0 : cubierto)),
      regularizada: q.estado === "regularizada",
    };
  }

  function acciones(g: Grupo, usuarioId: string): AccionGrupo[] {
    if (g.liderId !== usuarioId || g.estado !== "activa") return [];
    if (!entregaDe(g, g.turnoActual)) return ["entregar_pozo"];
    return g.turnoActual >= g.personas ? ["cerrar"] : ["siguiente_turno"];
  }

  function detalle(id: string, usuarioId: string): DetalleGrupo {
    const g = obtener(id);
    const ms = miembrosDe(g);
    const p = g.turnoActual;
    const cuotasP = cuotasDe(g).filter((q) => q.periodo === p);
    const miembros: MiembroVista[] = ms.map((m) => ({
      miembro: m,
      usuario: publico(usuario(m.usuarioId)),
      esLider: m.usuarioId === g.liderId,
      cuota: cuotasP.find((q) => q.usuarioId === m.usuarioId),
      recibio: m.turno > 0 && !!entregaDe(g, m.turno),
      esReceptor: m.turno === p && p > 0,
    }));
    const base = resumen(g, usuarioId);
    const c = calcularGrupo(g.personas, g.cuotaUsd, g.reservaPct);
    const promedio = base.reserva.disponibleUsd;
    return {
      ...base,
      miembros,
      calculo: {
        pozoUsd: c.pozoUsd,
        reservaPorTurnoUsd: c.reservaPorTurnoUsd,
        pagoPorTurnoUsd: c.pagoPorTurnoUsd,
        duracion: c.duracion,
        reservaCierreUsd: c.reservaCierreUsd,
        devolucionPorPersonaUsd: c.devolucionPorPersonaUsd,
        recibeCadaUnoUsd: c.recibeCadaUnoUsd,
      },
      proximaCuota: proximaCuota(g, usuarioId),
      entregas: repos.entregas.donde((e) => e.grupoId === g.id).sort((a, b) => a.periodo - b.periodo),
      cuotasPeriodo: cuotasP.map((q) => ({ ...q, usuario: publico(usuario(q.usuarioId)) })).sort((a, b) => {
        const ta = ms.find((m) => m.usuarioId === a.usuarioId)?.turno ?? 0;
        const tb = ms.find((m) => m.usuarioId === b.usuarioId)?.turno ?? 0;
        return ta - tb;
      }),
      caso: caso(g),
      puntajeLider: estadisticasLider(g.liderId),
      rendimiento: { reservaPromedioUsd: promedio, pct: g.rendimientoPct, gananciaUsd: rendimientoReserva(promedio, g.rendimientoPct, g.personas) },
      rol: g.liderId === usuarioId ? "lider" : ms.some((m) => m.usuarioId === usuarioId) ? "miembro" : "ninguno",
      acciones: acciones(g, usuarioId),
    };
  }

  function misGrupos(usuarioId: string) {
    const ids = new Set(repos.miembros.donde((m) => m.usuarioId === usuarioId && m.estado === "activo").map((m) => m.grupoId));
    return repos.grupos
      .donde((g) => ids.has(g.id))
      .map((g) => resumen(g, usuarioId))
      .sort((a, b) => {
        const orden = { activa: 0, invitando: 1, borrador: 2, cerrada: 3 } as const;
        return orden[a.grupo.estado] - orden[b.grupo.estado] || (a.grupo.tipo === "freelancers" ? -1 : 1);
      });
  }

  /** Cubre las cuotas sin pagar del período con la cascada de la garantía solidaria. */
  function aplicarGarantia(g: Grupo, periodo: number) {
    const fecha = ahora();
    const sinPagar = cuotasDe(g).filter((q) => q.periodo === periodo && ["pendiente", "en_gracia"].includes(q.estado));
    for (const q of sinPagar) {
      const m = miembrosDe(g).find((x) => x.usuarioId === q.usuarioId);
      const u = usuario(q.usuarioId);
      const r = cascadaAtraso({
        nombre: u.nombre,
        receptor: "",
        cuotaUsd: q.montoUsd,
        personas: g.personas,
        reservaDisponibleUsd: reservaGrupo(g, cuotasDe(g)).disponibleUsd,
        yaCobro: !!m && m.turno < periodo,
        atrasosPrevios: u.atrasos ?? 0,
      });
      repos.cuotas.actualizar(q.id, {
        estado: r.cubiertoGrupoUsd > 0 ? "cubierta_grupo" : "cubierta_reserva",
        cubiertaReservaUsd: r.cubiertoReservaUsd,
        cubiertaGrupoUsd: r.cubiertoGrupoUsd,
        aTiempo: false,
      });
      if (r.cubiertoGrupoUsd > 0) {
        for (const otro of miembrosDe(g).filter((x) => x.usuarioId !== u.id)) {
          const o = usuario(otro.usuarioId);
          repos.usuarios.actualizar(o.id, { saldoUsd: redondear(o.saldoUsd - r.porPersonaGrupoUsd) });
          mov({ usuarioId: o.id, tipo: "cuota", montoUsd: -r.porPersonaGrupoUsd, fecha, descripcion: `Parte del atraso de ${u.nombre.split(" ")[0]} en «${g.nombre}» (se devuelve si se pone al día)`, grupoId: g.id });
        }
      }
      const atrasos = (u.atrasos ?? 0) + 1;
      repos.usuarios.actualizar(u.id, {
        atrasos,
        bloqueadoHasta: atrasos >= ATRASOS_PARA_BLOQUEO ? sumarMeses(fecha, MESES_BLOQUEO) : u.bloqueadoHasta,
      });
    }
    return sinPagar.length;
  }

  function crearCuotas(g: Grupo, periodo: number) {
    const c = calcularGrupo(g.personas, g.cuotaUsd, g.reservaPct);
    for (const m of miembrosDe(g)) {
      const u = usuario(m.usuarioId);
      repos.cuotas.insertar({
        id: repos.cuotas.nuevoId(),
        grupoId: g.id,
        usuarioId: m.usuarioId,
        periodo,
        montoUsd: g.cuotaUsd,
        reservaUsd: c.reservaPorTurnoUsd,
        vence: vencimiento(g.inicio!, periodo, g.frecuencia, g.diaCuota),
        estado: "pendiente",
        moneda: monedaDe(u.pais),
        montoLocal: aLocal(c.pagoPorTurnoUsd, u.pais),
      });
    }
  }

  /** Cuando se completa el grupo: sorteo de turnos (líder al final) y primer período. */
  function activar(g: Grupo) {
    const ms = miembrosDe(g);
    const azar = () => Math.random();
    const orden = sortearTurnos(ms.map((m) => ({ usuarioId: m.usuarioId, reputacion: reputacionMiembro(usuario(m.usuarioId)) })), g.liderId, azar);
    for (const m of ms) repos.miembros.actualizar(m.id, { turno: orden.get(m.usuarioId) ?? 1 });
    const hoy = new Date();
    const inicio = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, 1, 12)).toISOString();
    repos.grupos.actualizar(g.id, { estado: "activa", turnoActual: 1, inicio });
    crearCuotas(obtener(g.id), 1);
  }

  return {
    obtener,
    resumen,
    detalle,
    misGrupos,
    estadisticasLider,
    proximaCuota,

    principal(usuarioId: string) {
      return misGrupos(usuarioId).find((r) => r.grupo.estado === "activa") ?? misGrupos(usuarioId)[0] ?? null;
    },

    perfilLider(liderId: string): PerfilLider {
      const u = usuario(liderId);
      const grupos = repos.grupos.donde((g) => g.liderId === liderId);
      return {
        usuario: publico(u),
        puntaje: estadisticasLider(liderId),
        cerradas: grupos
          .filter((g) => g.estado === "cerrada")
          .sort((a, b) => (a.cerradoEn ?? "").localeCompare(b.cerradoEn ?? ""))
          .map((g) => ({ grupo: g, personas: g.personas })),
        activas: grupos.filter((g) => g.estado !== "cerrada").map((g) => resumen(g, liderId)),
      };
    },

    /** La líder arma la cajita en un minuto; queda invitando hasta completar el grupo. */
    crear(liderId: string, d: DatosGrupo) {
      const lider = usuario(liderId);
      if (!lider.verificado) throw prohibido("Para armar una cajita tienes que completar la verificación de identidad de Belo.");
      if (lider.bloqueadoHasta && new Date(lider.bloqueadoHasta) > new Date()) throw conflicto("Por atrasos recientes no puedes armar ni unirte a cajitas por ahora.");
      if (d.personas < MIN_PERSONAS || d.personas > MAX_PERSONAS) throw invalido(`Una cajita tiene entre ${MIN_PERSONAS} y ${MAX_PERSONAS} personas.`);
      const g: Grupo = {
        id: repos.grupos.nuevoId(),
        nombre: d.nombre.trim(),
        tipo: d.tipo ?? "freelancers",
        liderId,
        meta: d.meta,
        cuotaUsd: d.cuotaUsd,
        reservaPct: d.reservaPct,
        frecuencia: d.frecuencia,
        personas: d.personas,
        estado: "invitando",
        turnoActual: 0,
        diaCuota: 5,
        codigo: `VQ${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        creadoEn: ahora(),
        rendimientoPct: 4,
        reclamos: 0,
        devueltoReservaUsd: 0,
      };
      repos.grupos.insertar(g);
      repos.miembros.insertar({ id: repos.miembros.nuevoId(), grupoId: g.id, usuarioId: liderId, turno: 0, unidoEn: ahora(), estado: "activo", moneda: monedaDe(lider.pais) });
      if (!lider.liderDesde) repos.usuarios.actualizar(liderId, { liderDesde: ahora() });
      return detalle(g.id, liderId);
    },

    /** Lo que ve quien abre el link de invitación (sin sesión). */
    verInvitacion(codigo: string): InvitacionGrupo {
      const g = repos.grupos.primero((x) => x.codigo.toUpperCase() === codigo.toUpperCase());
      if (!g) throw noEncontrado("La invitación");
      const ms = miembrosDe(g);
      const c = calcularGrupo(g.personas, g.cuotaUsd, g.reservaPct);
      return {
        grupo: g,
        lider: publico(usuario(g.liderId)),
        puntaje: estadisticasLider(g.liderId),
        miembros: ms.map((m) => {
          const u = usuario(m.usuarioId);
          return { nombre: u.nombre, pais: u.pais, color: u.color };
        }),
        calculo: { pozoUsd: c.pozoUsd, reservaPorTurnoUsd: c.reservaPorTurnoUsd, pagoPorTurnoUsd: c.pagoPorTurnoUsd, duracion: c.duracion, reservaCierreUsd: c.reservaCierreUsd, devolucionPorPersonaUsd: c.devolucionPorPersonaUsd, recibeCadaUnoUsd: c.recibeCadaUnoUsd },
        cupos: Math.max(0, g.personas - ms.length),
      };
    },

    /**
     * Se une a la cajita desde el link. Si no tiene cuenta, la crea con su documento,
     * selfie y huella (KYC de Belo): sin banco y sin contraseña.
     */
    unirse(codigo: string, d: DatosUnirse, usuarioId?: string) {
      const g = repos.grupos.primero((x) => x.codigo.toUpperCase() === codigo.toUpperCase());
      if (!g) throw noEncontrado("La invitación");
      if (g.estado !== "invitando") throw conflicto("Esta cajita ya completó su grupo.");
      const ms = miembrosDe(g);
      let u: Usuario;
      if (usuarioId) {
        u = usuario(usuarioId);
        if (ms.some((m) => m.usuarioId === u.id)) throw conflicto("Ya eres parte de esta cajita.");
      } else {
        if (!d.nombre || d.nombre.trim().length < 2) throw invalido("Escribe tu nombre.");
        if (!d.documento || d.documento.replace(/\D/g, "").length < 6) throw invalido("Escribe el número de tu documento.");
        const pais = d.pais && PAISES[d.pais] ? d.pais : "pe";
        const nombre = d.nombre.trim();
        u = {
          id: repos.usuarios.nuevoId(),
          nombre,
          belotag: "$" + nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, "").split(" ").filter(Boolean).map((p, i) => (i === 0 ? p : p[0])).join(""),
          pais,
          ciudad: PAISES[pais].nombre,
          rol: "ahorrador",
          verificado: true,
          habilidades: [],
          calificacion: 0,
          proyectosCompletados: 0,
          proyectosActivos: 0,
          saldoUsd: 0,
          ingresoMensualUsd: 0,
          color: "#E0679A",
          telefono: d.telefono ?? "",
          bio: `Se unió a «${g.nombre}» desde un link, sin cuenta de banco.`,
          invitadoPor: g.liderId,
          fechaAlta: ahora(),
          documento: d.documento.replace(/\s/g, ""),
          atrasos: 0,
          seguridad: { passkey: true, biometria: true, cuarentena: true, antiphishing: false, modoViaje: false, limiteUsd: 300 },
        };
        repos.usuarios.insertar(u);
      }
      if (!u.verificado) throw prohibido("Antes de unirte tienes que completar la verificación de identidad de Belo.");
      if (u.bloqueadoHasta && new Date(u.bloqueadoHasta) > new Date()) throw conflicto("Por atrasos recientes no puedes unirte a otra cajita por ahora.");
      repos.miembros.insertar({ id: repos.miembros.nuevoId(), grupoId: g.id, usuarioId: u.id, turno: 0, unidoEn: ahora(), estado: "activo", moneda: monedaDe(u.pais) });
      if (miembrosDe(g).length >= g.personas) activar(g);
      return { usuario: u, grupo: detalle(g.id, u.id) };
    },

    /** Paga la cuota del período (o pone al día una cubierta por la garantía). Se confirma con la huella. */
    pagarCuota(usuarioId: string, grupoId: string) {
      const g = obtener(grupoId);
      const u = usuario(usuarioId);
      if (!miembrosDe(g).some((m) => m.usuarioId === u.id)) throw prohibido("No eres parte de esta cajita.");
      if (!u.verificado) throw prohibido("Completa la verificación de identidad de Belo antes de tu primera cuota.");
      const propias = cuotasDe(g).filter((q) => q.usuarioId === u.id).sort((a, b) => a.periodo - b.periodo);
      const abierta = propias.find((q) => ["pendiente", "en_gracia"].includes(q.estado));
      const cubierta = propias.find((q) => ["cubierta_reserva", "cubierta_grupo"].includes(q.estado));
      const q: Cuota | undefined = abierta ?? cubierta;
      if (!q) throw conflicto("No tienes cuotas por pagar en esta cajita.");
      const total = abierta ? redondear(q.montoUsd + q.reservaUsd) : redondear((q.cubiertaReservaUsd ?? 0) + (q.cubiertaGrupoUsd ?? 0));
      if (u.saldoUsd < total) throw conflicto(`Tu saldo en Belo (US$ ${u.saldoUsd.toLocaleString("es-CO")}) no alcanza para pagar US$ ${total.toLocaleString("es-CO")}.`);
      const fecha = ahora();
      repos.usuarios.actualizar(u.id, { saldoUsd: redondear(u.saldoUsd - total) });
      if (abierta) {
        repos.cuotas.actualizar(q.id, { estado: "pagada", pagadaEn: fecha, aTiempo: new Date(fecha) <= new Date(q.vence), montoLocal: aLocal(total, u.pais) });
        mov({ usuarioId: u.id, tipo: "cuota", montoUsd: -total, fecha, descripcion: `Cuota ${q.periodo} de «${g.nombre}» (pagada en ${monedaDe(u.pais)})`, grupoId: g.id });
      } else {
        // Se pone al día: lo cubierto vuelve a la reserva y a quienes pusieron su parte.
        repos.cuotas.actualizar(q.id, { estado: "regularizada", pagadaEn: fecha });
        repos.grupos.actualizar(g.id, { devueltoReservaUsd: redondear(g.devueltoReservaUsd + (q.cubiertaReservaUsd ?? 0)) });
        if ((q.cubiertaGrupoUsd ?? 0) > 0) {
          const parte = redondear((q.cubiertaGrupoUsd ?? 0) / Math.max(1, g.personas - 1));
          for (const otro of miembrosDe(g).filter((x) => x.usuarioId !== u.id)) {
            const o = usuario(otro.usuarioId);
            repos.usuarios.actualizar(o.id, { saldoUsd: redondear(o.saldoUsd + parte) });
            mov({ usuarioId: o.id, tipo: "devolucion", montoUsd: parte, fecha, descripcion: `${u.nombre.split(" ")[0]} se puso al día en «${g.nombre}»`, grupoId: g.id });
          }
        }
        mov({ usuarioId: u.id, tipo: "cuota", montoUsd: -total, fecha, descripcion: `Se puso al día con la cuota ${q.periodo} de «${g.nombre}» (sin intereses)`, grupoId: g.id });
      }
      return detalle(g.id, u.id);
    },

    /** La líder (o el sistema al vencer la gracia) entrega el pozo, empieza el turno siguiente o cierra la cajita. */
    avanzar(liderId: string, grupoId: string) {
      const g = obtener(grupoId);
      if (g.liderId !== liderId) throw prohibido("Solo la líder puede avanzar los turnos.");
      if (g.estado !== "activa") throw conflicto("La cajita no está activa.");
      const p = g.turnoActual;
      const fecha = ahora();
      if (!entregaDe(g, p)) {
        aplicarGarantia(g, p);
        const receptor = receptorDe(g, p);
        if (!receptor) throw conflicto("No hay a quién entregarle el pozo de este turno.");
        // Si quien recibe tiene cuotas cubiertas sin poner al día, se descuentan de su pozo y vuelven a la reserva.
        const deudas = cuotasDe(g).filter((q) => q.usuarioId === receptor.usuarioId && ["cubierta_reserva", "cubierta_grupo"].includes(q.estado));
        const descuento = redondear(deudas.reduce((s, q) => s + (q.cubiertaReservaUsd ?? 0) + (q.cubiertaGrupoUsd ?? 0), 0));
        for (const q of deudas) repos.cuotas.actualizar(q.id, { estado: "descontada" });
        if (descuento > 0) repos.grupos.actualizar(g.id, { devueltoReservaUsd: redondear(g.devueltoReservaUsd + descuento) });
        const monto = redondear(g.cuotaUsd * g.personas - descuento);
        repos.entregas.insertar({ id: repos.entregas.nuevoId(), grupoId: g.id, periodo: p, usuarioId: receptor.usuarioId, montoUsd: monto, descuentoUsd: descuento, fecha });
        const ru = usuario(receptor.usuarioId);
        repos.usuarios.actualizar(ru.id, { saldoUsd: redondear(ru.saldoUsd + monto) });
        mov({ usuarioId: ru.id, tipo: "pozo", montoUsd: monto, fecha, descripcion: `Pozo del turno ${p} de «${g.nombre}»${descuento ? ` (descontados US$ ${descuento} cubiertos por la garantía)` : ""}`, grupoId: g.id });
        return detalle(g.id, liderId);
      }
      if (p < g.personas) {
        repos.grupos.actualizar(g.id, { turnoActual: p + 1 });
        crearCuotas(obtener(g.id), p + 1);
        return detalle(g.id, liderId);
      }
      // Cierre: se devuelve la reserva (con su rendimiento) en partes iguales y se actualiza la reputación.
      const ms = miembrosDe(g);
      const reserva = reservaGrupo(g, cuotasDe(g));
      const rendimiento = rendimientoReserva(reserva.disponibleUsd / 2, g.rendimientoPct, g.personas);
      const parte = redondear((reserva.disponibleUsd + rendimiento) / ms.length);
      for (const m of ms) {
        const u = usuario(m.usuarioId);
        repos.usuarios.actualizar(u.id, { saldoUsd: redondear(u.saldoUsd + parte) });
        mov({ usuarioId: u.id, tipo: "reserva", montoUsd: parte, fecha, descripcion: `Devolución de la reserva de «${g.nombre}»${rendimiento ? " con su rendimiento" : ""}`, grupoId: g.id });
      }
      const qs = cuotasDe(g);
      const atrasos = qs.filter((q) => (q.cubiertaReservaUsd ?? 0) + (q.cubiertaGrupoUsd ?? 0) > 0).length;
      const perdida = qs.some((q) => q.estado === "cubierta_grupo");
      repos.grupos.actualizar(g.id, {
        estado: "cerrada",
        cerradoEn: fecha,
        resultado: perdida ? "con_perdida" : atrasos ? "atraso_cubierto" : "sin_mora",
        resumenCierre: { cuotas: qs.length, aTiempo: qs.filter((q) => q.aTiempo).length, atrasos, reservaDevueltaUsd: redondear(parte * ms.length) },
      });
      return detalle(g.id, liderId);
    },

    /** «Probar otro atraso»: qué pasaría si esta persona no paga este período (no cambia nada). */
    escenario(grupoId: string, usuarioId: string) {
      const g = obtener(grupoId);
      const m = miembrosDe(g).find((x) => x.usuarioId === usuarioId);
      if (!m) throw noEncontrado("Esa persona en la cajita");
      const u = usuario(usuarioId);
      const receptor = receptorDe(g, g.turnoActual);
      return {
        usuario: publico(u),
        turno: m.turno,
        resultado: cascadaAtraso({
          nombre: u.nombre.split(" ")[0],
          receptor: receptor ? usuario(receptor.usuarioId).nombre.split(" ")[0] : "quien tiene el turno",
          cuotaUsd: g.cuotaUsd,
          personas: g.personas,
          reservaDisponibleUsd: reservaGrupo(g, cuotasDe(g)).disponibleUsd,
          yaCobro: m.turno > 0 && m.turno < g.turnoActual,
          atrasosPrevios: u.atrasos ?? 0,
        }),
      };
    },

    /** Textos para compartir por chat: invitación y resumen del mes para el grupo. */
    textosChat(grupoId: string, urlPublica: string) {
      const g = obtener(grupoId);
      const r = resumen(g);
      const lider = usuario(g.liderId);
      const caso_ = caso(g);
      const link = `${urlPublica.replace(/\/$/, "")}/unirse-cajita/${g.codigo}`;
      const invitacion =
        `Hola 👋 Soy ${lider.nombre.split(" ")[0]}. Te invito a la cajita «${g.nombre}» en Belo: somos ${g.personas} personas, ` +
        `cuota de US$ ${g.cuotaUsd} al mes y una reserva del ${g.reservaPct} % que cubre si alguien se atrasa. ` +
        `No necesitas banco: te creas la cuenta con tu documento en minutos y cada cuota la confirmas con tu huella.\n\nEntra aquí: ${link}`;
      const resumenMes =
        `📊 Resumen de «${g.nombre}» · turno ${g.turnoActual} de ${g.personas}\n` +
        `💰 Pozo: US$ ${redondear(g.cuotaUsd * g.personas)}${r.receptor ? ` para ${r.receptor.nombre.split(" ")[0]}` : ""} ✅\n` +
        `👥 ${r.pagadas} de ${r.total} pagaron${r.cubiertas ? ` · ${r.cubiertas} cubierta por la reserva` : ""}\n` +
        (caso_ && caso_.periodo === g.turnoActual ? `🛟 La reserva cubrió a ${caso_.usuario.nombre.split(" ")[0]} (US$ ${caso_.cubiertoReservaUsd}), sin intereses\n` : "") +
        `🔒 Reserva disponible: US$ ${r.reserva.disponibleUsd}\n` +
        (r.proximaFecha ? `📅 Próxima cuota: ${new Date(r.proximaFecha).toLocaleDateString("es-CO", { day: "numeric", month: "long" })}\n` : "") +
        `\nTodo está en la app: ${urlPublica.replace(/\/$/, "")}/mi-cajita`;
      return { invitacion, resumen: resumenMes, link, grupo: g, lider: publico(lider) };
    },

    /** Saldo entre cuentas Belo (por ejemplo, Lucía le manda US$ 60 a su mamá para su primera cuota). */
    transferir(deId: string, aId: string, montoUsd: number, descripcion?: string) {
      const de = usuario(deId);
      const a = usuario(aId);
      if (de.id === a.id) throw invalido("No puedes enviarte plata a ti misma.");
      if (montoUsd <= 0) throw invalido("El monto tiene que ser mayor que cero.");
      if (de.saldoUsd < montoUsd) throw conflicto("Tu saldo no alcanza.");
      const previas = repos.movimientos.donde((m) => m.usuarioId === de.id && m.tipo === "transferencia" && m.contraparteId === a.id && m.montoUsd < 0);
      if (de.seguridad?.cuarentena && !previas.length && montoUsd > 200) {
        throw conflicto("Destinatario nuevo en cuarentena: los primeros envíos tienen tope de US$ 200 por 24 h. Confirma con tu huella para enviar más.");
      }
      const fecha = ahora();
      repos.usuarios.actualizar(de.id, { saldoUsd: redondear(de.saldoUsd - montoUsd) });
      repos.usuarios.actualizar(a.id, { saldoUsd: redondear(a.saldoUsd + montoUsd) });
      mov({ usuarioId: de.id, tipo: "transferencia", montoUsd: -montoUsd, fecha, descripcion: descripcion || `Envío a ${a.nombre} (${a.belotag})`, contraparteId: a.id });
      mov({ usuarioId: a.id, tipo: "transferencia", montoUsd, fecha, descripcion: `Recibido de ${de.nombre} (${de.belotag})`, contraparteId: de.id });
      return { saldoUsd: usuario(de.id).saldoUsd };
    },

    estadoCuotaSaldada: (q: Cuota) => ESTADOS_SALDADOS.includes(q.estado),
  };
}

export type ServicioGrupos = ReturnType<typeof crearServicioGrupos>;
