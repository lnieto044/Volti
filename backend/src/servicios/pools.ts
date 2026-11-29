// Project Pool: Belo organiza (contrato, reparto, hitos, órdenes de pago); el aliado regulado custodia y paga.
import { publico, redondear } from "../domain/reglas";
import { ALIADO_POR_DEFECTO, COMISION_POOL_PCT, accionesHito, comisionHito, repartirHito, validarReparto, venceAprobacion } from "../domain/pool";
import type { AccionHito, DetallePool, Hito, Pool, ResumenPool, RolPool } from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import { conflicto, invalido, noEncontrado, prohibido } from "./errores";

const COP_POR_USD = 3950; // cotización de referencia para mostrar el pago en la cuenta Belo

export interface DatosPool {
  nombre: string;
  descripcion: string;
  clienteId: string;
  liderId: string;
  presupuestoCop: number;
  duracionMeses: number;
  integrantes: { usuarioId: string; rol: string; porcentaje: number; coordinacionPct?: number }[];
  hitos: { titulo: string; criterio: string; montoCop: number }[];
}

export function crearServicioPools(repos: Repos) {
  const obtener = (id: string) => {
    const p = repos.pools.buscar(id);
    if (!p) throw noEncontrado("El proyecto");
    return p;
  };
  const usuario = (id: string) => {
    const u = repos.usuarios.buscar(id);
    if (!u) throw noEncontrado("La persona");
    return u;
  };
  const equipo = (p: Pool) => repos.integrantes.donde((i) => i.poolId === p.id);
  const hitosDe = (p: Pool) => repos.hitos.donde((h) => h.poolId === p.id).sort((a, b) => a.numero - b.numero);
  const rolDe = (p: Pool, usuarioId: string): RolPool =>
    p.clienteId === usuarioId ? "cliente" : p.liderId === usuarioId ? "lider" : equipo(p).some((i) => i.usuarioId === usuarioId) ? "integrante" : "ninguno";

  /** El aliado ejecuta la orden de pago: cada integrante cobra su parte directo en su llave Bre-B. */
  function pagar(p: Pool, h: Hito, automatico = false) {
    const fecha = new Date().toISOString();
    const pagos = repartirHito(h.montoCop, equipo(p));
    repos.hitos.actualizar(h.id, {
      estado: "pagado",
      aprobadoEn: h.aprobadoEn ?? fecha,
      aprobadoAuto: automatico,
      pagadoEn: fecha,
      pagos,
      comisionCop: comisionHito(h.montoCop, p.comisionPct),
    });
    for (const pg of pagos) {
      const u = usuario(pg.usuarioId);
      const usd = redondear(pg.montoCop / COP_POR_USD);
      repos.usuarios.actualizar(u.id, { saldoUsd: redondear(u.saldoUsd + usd) });
      repos.movimientos.insertar({
        id: repos.movimientos.nuevoId(),
        usuarioId: u.id,
        tipo: "pool",
        montoUsd: usd,
        fecha,
        descripcion: `Project Pool «${p.nombre}» · hito ${h.numero}: $ ${pg.montoCop.toLocaleString("es-CO")} por Bre-B`,
        poolId: p.id,
      });
    }
    if (hitosDe(p).every((x) => x.estado === "pagado")) repos.pools.actualizar(p.id, { estado: "cerrado" });
  }

  /** Si el cliente no responde en el plazo pactado, el hito entregado se aprueba solo. */
  function revisarVencidos(p: Pool) {
    for (const h of hitosDe(p)) {
      const vence = h.estado === "entregado" ? venceAprobacion(h, p.plazoAprobacionDias) : null;
      if (vence && new Date(vence) <= new Date()) pagar(p, { ...h, aprobadoEn: vence }, true);
    }
  }

  function resumen(p: Pool, usuarioId: string): ResumenPool {
    const hs = hitosDe(p);
    return {
      pool: p,
      cliente: publico(usuario(p.clienteId)),
      lider: publico(usuario(p.liderId)),
      integrantes: equipo(p).length,
      hitosPagados: hs.filter((h) => h.estado === "pagado").length,
      hitosTotal: hs.length,
      fondeadoCop: hs.filter((h) => h.estado !== "por_fondear").reduce((s, h) => s + h.montoCop, 0),
      pagadoCop: hs.filter((h) => h.estado === "pagado").reduce((s, h) => s + h.montoCop, 0),
      comisionCop: hs.reduce((s, h) => s + h.comisionCop, 0),
      rol: rolDe(p, usuarioId),
    };
  }

  function detalle(id: string, usuarioId: string): DetallePool {
    const p = obtener(id);
    revisarVencidos(p);
    const hs = hitosDe(p);
    const rol = rolDe(p, usuarioId);
    const pendientes = equipo(p).filter((i) => !i.aceptado).length;
    return {
      ...resumen(p, usuarioId),
      equipo: equipo(p).map((i) => ({
        ...i,
        usuario: publico(usuario(i.usuarioId)),
        totalCop: Math.round((p.presupuestoCop * i.porcentaje) / 100),
        cobradoCop: hs.reduce((s, h) => s + (h.pagos.find((x) => x.usuarioId === i.usuarioId)?.montoCop ?? 0), 0),
      })),
      hitos: hs.map((h, k) => ({
        ...h,
        acciones: pendientes ? [] : accionesHito(h.estado, rol, k === 0 || hs[k - 1].estado === "pagado"),
        venceAprobacion: h.estado === "entregado" ? venceAprobacion(h, p.plazoAprobacionDias) : null,
      })),
      pendientesAceptar: pendientes,
    };
  }

  return {
    detalle,

    listar(usuarioId: string, todos = false) {
      const involucrado = (p: Pool) => rolDe(p, usuarioId) !== "ninguno";
      return repos.pools
        .donde((p) => todos || involucrado(p))
        .map((p) => resumen(p, usuarioId))
        .sort((a, b) => (a.pool.estado === b.pool.estado ? b.pool.creadoEn.localeCompare(a.pool.creadoEn) : a.pool.estado === "cerrado" ? 1 : -1));
    },

    crear(usuarioId: string, d: DatosPool) {
      if (![d.clienteId, d.liderId].includes(usuarioId)) throw prohibido("El pool lo crea el freelancer líder o el cliente.");
      const cliente = usuario(d.clienteId);
      usuario(d.liderId);
      if (!cliente.verificado) throw prohibido("El cliente también se verifica antes de fondear.");
      if (!d.integrantes.some((i) => i.usuarioId === d.liderId)) throw invalido("El líder tiene que estar en el equipo.");
      if (new Set(d.integrantes.map((i) => i.usuarioId)).size !== d.integrantes.length) throw invalido("Hay integrantes repetidos.");
      const reparto = validarReparto(d.integrantes);
      if (!reparto.ok) throw invalido(`El reparto tiene que sumar 100 % (hoy suma ${reparto.suma} %).`);
      const sumaHitos = d.hitos.reduce((s, h) => s + h.montoCop, 0);
      if (sumaHitos !== d.presupuestoCop) throw invalido(`Los hitos suman $ ${sumaHitos.toLocaleString("es-CO")} y el presupuesto es $ ${d.presupuestoCop.toLocaleString("es-CO")}.`);
      for (const i of d.integrantes) if (!usuario(i.usuarioId).verificado) throw invalido(`${usuario(i.usuarioId).nombre} tiene que verificar su identidad antes de cobrar.`);
      const ahora = new Date();
      const p: Pool = {
        id: repos.pools.nuevoId(),
        nombre: d.nombre.trim(),
        descripcion: d.descripcion.trim(),
        clienteId: d.clienteId,
        liderId: d.liderId,
        presupuestoCop: d.presupuestoCop,
        duracionMeses: d.duracionMeses,
        estado: "activo",
        comisionPct: COMISION_POOL_PCT,
        aliado: ALIADO_POR_DEFECTO,
        plazoAprobacionDias: 5,
        creadoEn: ahora.toISOString(),
      };
      repos.pools.insertar(p);
      for (const i of d.integrantes) {
        const u = usuario(i.usuarioId);
        repos.integrantes.insertar({
          id: repos.integrantes.nuevoId(),
          poolId: p.id,
          usuarioId: u.id,
          rol: i.rol,
          porcentaje: i.porcentaje,
          coordinacionPct: i.coordinacionPct ?? 0,
          llaveBreB: `@${u.belotag.slice(1)}`,
          aceptado: u.id === usuarioId,
        });
      }
      d.hitos.forEach((h, k) => {
        const limite = new Date(ahora);
        limite.setUTCDate(limite.getUTCDate() + Math.round(((k + 1) * 30 * d.duracionMeses) / d.hitos.length));
        repos.hitos.insertar({ id: repos.hitos.nuevoId(), poolId: p.id, numero: k + 1, titulo: h.titulo, criterio: h.criterio, montoCop: h.montoCop, estado: "por_fondear", fechaLimite: limite.toISOString(), pagos: [], comisionCop: 0 });
      });
      return detalle(p.id, usuarioId);
    },

    /** Cada integrante acepta su parte antes de empezar. */
    aceptar(usuarioId: string, poolId: string) {
      const p = obtener(poolId);
      const i = equipo(p).find((x) => x.usuarioId === usuarioId);
      if (!i) throw prohibido("No estás en el equipo de este proyecto.");
      repos.integrantes.actualizar(i.id, { aceptado: true });
      return detalle(p.id, usuarioId);
    },

    accion(usuarioId: string, poolId: string, hitoId: string, accion: AccionHito, motivo?: string) {
      const p = obtener(poolId);
      const d = detalle(p.id, usuarioId);
      const h = d.hitos.find((x) => x.id === hitoId);
      if (!h) throw noEncontrado("El hito");
      if (!h.acciones.includes(accion)) {
        if (d.pendientesAceptar) throw conflicto("Falta que todo el equipo acepte el reparto.");
        throw prohibido("Esa acción no está disponible para ti en este momento.");
      }
      const fecha = new Date().toISOString();
      if (accion === "fondear") repos.hitos.actualizar(h.id, { estado: "fondeado", fondeadoEn: fecha });
      if (accion === "entregar") repos.hitos.actualizar(h.id, { estado: "entregado", entregadoEn: fecha });
      if (accion === "disputar") {
        if (!motivo || motivo.trim().length < 5) throw invalido("Cuéntale al equipo qué falta para aprobar.");
        repos.hitos.actualizar(h.id, { estado: "en_disputa", disputa: motivo.trim() });
      }
      if (accion === "resolver") repos.hitos.actualizar(h.id, { estado: "entregado", entregadoEn: fecha, disputa: undefined });
      if (accion === "aprobar") pagar(p, { ...repos.hitos.buscar(h.id)!, aprobadoEn: fecha });
      return detalle(p.id, usuarioId);
    },
  };
}

export type ServicioPools = ReturnType<typeof crearServicioPools>;
