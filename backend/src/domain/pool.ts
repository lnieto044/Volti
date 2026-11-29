// Project Pool: proyectos en común de freelancers.
// El cliente fondea cada hito con un aliado regulado; cada integrante cobra su parte directo.
// Belo pone la plataforma (contrato, reparto, hitos, órdenes de pago) y cobra una comisión: nunca toca la plata.
import type { AccionHito, EstadoHito, Hito, IntegrantePool, PagoHito, RolPool } from "./types";

export const COMISION_POOL_PCT = 1.5; // supuesto del documento, a cargo del cliente
export const DIAS_APROBACION = 5; // días hábiles; si el cliente no responde, se aprueba solo
export const ALIADO_POR_DEFECTO = "Fiduciaria aliada (encargo de administración y pagos)";

/** El reparto lo aceptan todos antes de empezar y tiene que sumar 100 %. */
export function validarReparto(integrantes: Pick<IntegrantePool, "porcentaje">[]) {
  const suma = Math.round(integrantes.reduce((s, i) => s + i.porcentaje, 0) * 100) / 100;
  return { ok: suma === 100, suma };
}

/** Cuánto cobra cada integrante de un hito; el último absorbe el redondeo a pesos. */
export function repartirHito(montoCop: number, integrantes: Pick<IntegrantePool, "usuarioId" | "porcentaje">[]): PagoHito[] {
  let asignado = 0;
  return integrantes.map((i, k) => {
    const monto = k === integrantes.length - 1 ? montoCop - asignado : Math.round((montoCop * i.porcentaje) / 100);
    asignado += monto;
    return { usuarioId: i.usuarioId, montoCop: monto };
  });
}

export const comisionHito = (montoCop: number, pct = COMISION_POOL_PCT) => Math.round((montoCop * pct) / 100);

/** Suma días hábiles (lunes a viernes). */
export function sumarDiasHabiles(desde: string, dias: number) {
  const d = new Date(desde);
  let n = 0;
  while (n < dias) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dia = d.getUTCDay();
    if (dia !== 0 && dia !== 6) n++;
  }
  return d.toISOString();
}

export const venceAprobacion = (h: Pick<Hito, "entregadoEn">, dias = DIAS_APROBACION) => (h.entregadoEn ? sumarDiasHabiles(h.entregadoEn, dias) : null);

/** Quién puede hacer qué en cada estado del hito. */
export function accionesHito(estado: EstadoHito, rol: RolPool, anteriorPagado: boolean): AccionHito[] {
  const a: AccionHito[] = [];
  if (rol === "cliente" && estado === "por_fondear") a.push("fondear");
  if (rol === "lider" && estado === "fondeado" && anteriorPagado) a.push("entregar");
  if (rol === "cliente" && estado === "entregado") a.push("aprobar", "disputar");
  if (rol === "cliente" && estado === "en_disputa") a.push("resolver");
  return a;
}

export const ESTADO_HITO: Record<EstadoHito, { texto: string; tono: "ok" | "alerta" | "info" | "error" }> = {
  por_fondear: { texto: "Por fondear", tono: "info" },
  fondeado: { texto: "Hito fondeado", tono: "ok" },
  entregado: { texto: "Entregado · en revisión", tono: "alerta" },
  aprobado: { texto: "Aprobado · orden de pago", tono: "ok" },
  pagado: { texto: "Pagado a cada integrante", tono: "ok" },
  en_disputa: { texto: "En disputa · congelado", tono: "error" },
};

export const cop = (x: number) => `$ ${Math.round(x).toLocaleString("es-CO")}`;
