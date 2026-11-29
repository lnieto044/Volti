// Reglas de las cajitas sociales con líder (ahorro rotativo sin interés).
// Con n personas, una cuota c y un porcentaje de reserva r, las cuentas son siempre las mismas.
import { redondear } from "./reglas";
import type { Cuota, EstadoCuota, Frecuencia, Grupo, PuntajeLider, Usuario } from "./types";

export const MIN_PERSONAS = 5;
export const MAX_PERSONAS = 12;
export const DIAS_AVISO = 3; // recordatorio 3 días antes y el día de la cuota
export const DIAS_GRACIA = 3;
export const ATRASOS_PARA_BLOQUEO = 2;
export const MESES_BLOQUEO = 3;

/** Países donde opera Belo (y de la diáspora): moneda, nombre local del ahorro en grupo y cotización de referencia por US$. */
export const PAISES: Record<string, { nombre: string; moneda: string; simbolo: string; local: string; aporta: string; confirmar: string; cotizacion: number }> = {
  pe: { nombre: "Perú", moneda: "PEN", simbolo: "S/", local: "Junta", aporta: "Desde USD (cuenta virtual) o dólares digitales; usa el pozo con QR", confirmar: "Si acredita en soles", cotizacion: 3.81 },
  ar: { nombre: "Argentina", moneda: "ARS", simbolo: "$", local: "Vaquita, pozo", aporta: "Pesos o dólares digitales; QR", confirmar: "Reglas de liquidación de divisas", cotizacion: 1180 },
  bo: { nombre: "Bolivia", moneda: "BOB", simbolo: "Bs", local: "Pasanaku", aporta: "Dólares digitales; QR (tipo de cambio flexible desde 2026)", confirmar: "Si acredita en bolivianos", cotizacion: 6.96 },
  br: { nombre: "Brasil", moneda: "BRL", simbolo: "R$", local: "Vaquinha, consórcio", aporta: "Reales; Pix", confirmar: "Límites por cuota", cotizacion: 5.4 },
  cl: { nombre: "Chile", moneda: "CLP", simbolo: "$", local: "Pozo", aporta: "Pesos chilenos; transferencia", confirmar: "Disponibilidad de alcancías", cotizacion: 940 },
  co: { nombre: "Colombia", moneda: "COP", simbolo: "$", local: "Natillera, vaca", aporta: "Pesos colombianos; transferencia (Bre-B)", confirmar: "Disponibilidad de alcancías", cotizacion: 3950 },
  mx: { nombre: "México", moneda: "MXN", simbolo: "$", local: "Tanda, cundina", aporta: "Pesos mexicanos; SPEI", confirmar: "Disponibilidad de alcancías", cotizacion: 18.4 },
  es: { nombre: "España", moneda: "EUR", simbolo: "€", local: "—", aporta: "Euros desde la cuenta virtual en EUR", confirmar: "—", cotizacion: 0.9135 },
  us: { nombre: "Estados Unidos", moneda: "USD", simbolo: "US$", local: "—", aporta: "Dólares", confirmar: "—", cotizacion: 1 },
  ve: { nombre: "Venezuela", moneda: "USD", simbolo: "US$", local: "Sociedad", aporta: "Dólares digitales", confirmar: "—", cotizacion: 1 },
  ec: { nombre: "Ecuador", moneda: "USD", simbolo: "US$", local: "Cadena", aporta: "Dólares", confirmar: "—", cotizacion: 1 },
};

/** Países donde opera Belo, en el orden del estudio de mercado. */
export const PAISES_BELO = ["co", "pe", "ar", "bo", "br", "cl", "mx"];

export const monedaDe = (pais: string) => PAISES[pais]?.moneda ?? "USD";
export const aLocal = (usd: number, pais: string) => redondear(usd * (PAISES[pais]?.cotizacion ?? 1));

/** Las cuentas de la cajita (tabla «Mecánica detallada»). */
export function calcularGrupo(personas: number, cuotaUsd: number, reservaPct: number) {
  const n = personas;
  const c = cuotaUsd;
  const r = reservaPct / 100;
  return {
    pozoUsd: redondear(c * n),
    reservaPorTurnoUsd: redondear(c * r),
    pagoPorTurnoUsd: redondear(c * (1 + r)),
    duracion: n,
    reservaCierreUsd: redondear(c * r * n * n),
    devolucionPorPersonaUsd: redondear(c * r * n),
    recibeCadaUnoUsd: redondear(c * n + c * r * n),
    /** Cuántas cuotas puede cubrir la reserva al mes k: r × n × k. */
    coberturaCuotas: (k: number) => redondear(r * n * k),
  };
}

export const ESTADOS_SALDADOS: EstadoCuota[] = ["pagada", "cubierta_reserva", "cubierta_grupo", "regularizada", "descontada"];

/** Reserva solidaria del grupo: lo juntado, lo usado para cubrir atrasos y lo disponible. */
export function reservaGrupo(g: Grupo, cuotas: Cuota[]) {
  const propias = cuotas.filter((q) => q.grupoId === g.id);
  const juntadoUsd = redondear(propias.filter((q) => ESTADOS_SALDADOS.includes(q.estado)).reduce((s, q) => s + q.reservaUsd, 0));
  const usadoUsd = redondear(propias.reduce((s, q) => s + (q.cubiertaReservaUsd ?? 0), 0));
  const disponibleUsd = redondear(juntadoUsd - usadoUsd + g.devueltoReservaUsd);
  const meses = propias.length ? Math.max(...propias.map((q) => q.periodo)) : 0;
  return { juntadoUsd, usadoUsd, devueltoUsd: g.devueltoReservaUsd, disponibleUsd, meses };
}

/** Rendimiento estimado de la reserva en una alcancía de Belo (supuesto visible, se reparte al grupo). */
export function rendimientoReserva(reservaPromedioUsd: number, rendimientoPct: number, meses: number) {
  return redondear(reservaPromedioUsd * (rendimientoPct / 100) * (meses / 12));
}

export type PasoCascada = "recordatorio" | "gracia" | "reserva" | "grupo" | "descuento" | "reputacion";

export const PASOS_CASCADA: { paso: PasoCascada; titulo: string; texto: string }[] = [
  { paso: "recordatorio", titulo: "Recordatorio", texto: "VOLTI avisa 3 días antes y el día de la cuota. La persona confirma cada pago con su huella." },
  { paso: "gracia", titulo: "3 días de gracia", texto: "La líder ve el atraso y puede escribirle; el turno del mes no se frena." },
  { paso: "reserva", titulo: "Cubre la reserva solidaria", texto: "Si sigue sin pagar, la reserva del grupo completa la cuota y quien recibe cobra el pozo entero." },
  { paso: "grupo", titulo: "Se reparte entre el grupo", texto: "Solo si la reserva no alcanza, el faltante se divide entre los demás, en partes iguales y con aviso." },
  { paso: "descuento", titulo: "Se descuenta de su turno", texto: "Si la persona todavía no cobró, lo que se cubrió se descuenta de su pozo y vuelve a la reserva." },
  { paso: "reputacion", titulo: "Baja su reputación", texto: "El atraso queda en su historial de cumplimiento: con 2 atrasos no puede unirse a otra cajita por 3 meses." },
];

export interface ResultadoCascada {
  pasos: { paso: PasoCascada; titulo: string; aplica: boolean; detalle: string }[];
  cubiertoReservaUsd: number;
  cubiertoGrupoUsd: number;
  porPersonaGrupoUsd: number;
  descuentoTurnoUsd: number;
  recibeTurnoUsd: number; // lo que cobra quien tiene el turno
  reservaRestanteUsd: number;
  bloqueado: boolean;
}

/** Qué pasa si alguien no paga, en el orden de la garantía solidaria. */
export function cascadaAtraso(p: {
  nombre: string;
  receptor: string;
  cuotaUsd: number;
  personas: number;
  reservaDisponibleUsd: number;
  yaCobro: boolean;
  atrasosPrevios: number;
}): ResultadoCascada {
  const pozo = redondear(p.cuotaUsd * p.personas);
  const cubiertoReservaUsd = redondear(Math.min(p.cuotaUsd, Math.max(0, p.reservaDisponibleUsd)));
  const cubiertoGrupoUsd = redondear(p.cuotaUsd - cubiertoReservaUsd);
  const porPersonaGrupoUsd = cubiertoGrupoUsd > 0 ? redondear(cubiertoGrupoUsd / Math.max(1, p.personas - 1)) : 0;
  const descuentoTurnoUsd = p.yaCobro ? 0 : p.cuotaUsd;
  const bloqueado = p.atrasosPrevios + 1 >= ATRASOS_PARA_BLOQUEO;
  const usd = (x: number) => `US$ ${x.toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;
  const detalle: Record<PasoCascada, [boolean, string]> = {
    recordatorio: [true, `${p.nombre} recibió el aviso 3 días antes y el día de la cuota.`],
    gracia: [true, `Pasaron 3 días de gracia sin pago; la líder lo vio y le escribió.`],
    reserva: [
      cubiertoReservaUsd > 0,
      cubiertoReservaUsd > 0 ? `La reserva cubrió ${usd(cubiertoReservaUsd)} y ${p.receptor} cobra ${usd(pozo)} completos.` : "La reserva está vacía: no puede cubrir.",
    ],
    grupo: [
      cubiertoGrupoUsd > 0,
      cubiertoGrupoUsd > 0 ? `Faltaron ${usd(cubiertoGrupoUsd)}: cada una de las otras ${p.personas - 1} personas pone ${usd(porPersonaGrupoUsd)}, con aviso.` : "No hizo falta: la reserva alcanzó.",
    ],
    descuento: [
      !p.yaCobro,
      p.yaCobro ? `${p.nombre} ya cobró su pozo: no hay de dónde descontar; baja fuerte su reputación.` : `Si no se pone al día, en su turno recibe ${usd(pozo - descuentoTurnoUsd)} y lo descontado vuelve a la reserva.`,
    ],
    reputacion: [
      true,
      bloqueado ? `Es su atraso número ${p.atrasosPrevios + 1}: no puede entrar a otra cajita por 3 meses.` : `Queda 1 atraso en su historial. Con 2 no podría unirse a otra cajita por 3 meses.`,
    ],
  };
  return {
    pasos: PASOS_CASCADA.map((x) => ({ paso: x.paso, titulo: x.titulo, aplica: detalle[x.paso][0], detalle: detalle[x.paso][1] })),
    cubiertoReservaUsd,
    cubiertoGrupoUsd,
    porPersonaGrupoUsd,
    descuentoTurnoUsd,
    recibeTurnoUsd: pozo,
    reservaRestanteUsd: redondear(Math.max(0, p.reservaDisponibleUsd - cubiertoReservaUsd)),
    bloqueado,
  };
}

/**
 * Puntaje de la líder (0 a 100), visible antes de unirse:
 * cajitas cerradas sin mora (50), cuotas a tiempo en sus grupos (30), antigüedad (10) y reclamos (10).
 * Con menos de 10 cajitas cerradas, el criterio de reclamos llega como máximo a 5 (poca historia).
 */
export function puntajeLider(d: { cerradas: number; sinMora: number; cuotas: number; aTiempo: number; anios: number; reclamos: number }): PuntajeLider {
  const ptsCerradas = d.cerradas ? Math.round((50 * d.sinMora) / d.cerradas) : 0;
  const pct = d.cuotas ? d.aTiempo / d.cuotas : 0;
  const ptsPuntualidad = Math.floor(30 * pct);
  const ptsAntiguedad = Math.min(10, Math.floor(d.anios * 5));
  const ptsReclamos = Math.min(d.cerradas >= 10 ? 10 : 5, Math.max(0, 10 - 5 * d.reclamos));
  const total = ptsCerradas + ptsPuntualidad + ptsAntiguedad + ptsReclamos;
  return {
    total,
    etiqueta: total >= 85 ? "Confiable" : total >= 70 ? "Buena" : "En observación",
    cerradas: { sinMora: d.sinMora, total: d.cerradas, pts: ptsCerradas },
    puntualidad: { pct: Math.round(pct * 100), pts: ptsPuntualidad },
    antiguedad: { anios: d.anios, pts: ptsAntiguedad },
    reclamos: { cantidad: d.reclamos, pts: ptsReclamos },
  };
}

/** Reputación simple de un miembro para el sorteo: los primeros turnos van a quien tiene mejor historial. */
export function reputacionMiembro(u: Pick<Usuario, "atrasos" | "verificado" | "calificacion">) {
  return 100 - 30 * (u.atrasos ?? 0) + (u.verificado ? 0 : -50) + Math.round((u.calificacion ?? 4) * 2);
}

/** Sorteo de turnos: la líder recibe al final; el resto, por reputación y al azar entre iguales. */
export function sortearTurnos(miembros: { usuarioId: string; reputacion: number }[], liderId: string, azar: () => number) {
  const otros = miembros
    .filter((m) => m.usuarioId !== liderId)
    .map((m) => ({ ...m, desempate: azar() }))
    .sort((a, b) => b.reputacion - a.reputacion || a.desempate - b.desempate);
  const orden = new Map<string, number>();
  otros.forEach((m, i) => orden.set(m.usuarioId, i + 1));
  if (miembros.some((m) => m.usuarioId === liderId)) orden.set(liderId, otros.length + 1);
  return orden;
}

/** Fecha en que vence la cuota del período k. */
export function vencimiento(inicio: string, periodo: number, frecuencia: Frecuencia, diaCuota: number) {
  const d = new Date(inicio);
  if (frecuencia === "mensual") {
    d.setUTCMonth(d.getUTCMonth() + periodo - 1);
    d.setUTCDate(Math.min(diaCuota, 28));
  } else {
    d.setUTCDate(d.getUTCDate() + (periodo - 1) * (frecuencia === "quincenal" ? 15 : 7));
  }
  d.setUTCHours(12, 0, 0, 0);
  return d.toISOString();
}

export const NOMBRE_META: Record<string, string> = {
  equipo: "Equipo de trabajo",
  emergencia: "Fondo de emergencia",
  equipo_emergencia: "Equipo de trabajo o fondo de emergencia",
  estudios: "Estudios",
  vivienda: "Vivienda",
  viaje: "Viaje",
  familia: "Gastos de la familia",
};

/** Estado de cada cuota, como lo ve el grupo (datos mínimos: nombre y estado de pago). */
export const ESTADO_CUOTA: Record<EstadoCuota, { texto: string; tono: "ok" | "alerta" | "info" | "error" }> = {
  pendiente: { texto: "Pendiente", tono: "info" },
  pagada: { texto: "Pagada", tono: "ok" },
  en_gracia: { texto: "En gracia", tono: "alerta" },
  cubierta_reserva: { texto: "Cubierta por la reserva", tono: "alerta" },
  cubierta_grupo: { texto: "Cubierta por el grupo", tono: "alerta" },
  regularizada: { texto: "Regularizada", tono: "ok" },
  descontada: { texto: "Descontada del turno", tono: "error" },
};
