// Reglas de negocio puras: no leen ni escriben la base de datos.
import type {
  AccionNodo,
  Cajita,
  EstadoNodo,
  Frecuencia,
  Habilidad,
  IconoNodo,
  Nodo,
  Plazo,
  ResumenCajita,
  TipoNodo,
  Usuario,
  UsuarioPublico,
  Validacion,
} from "./types";

export const COMISION_PCT = 1.5; // comisión de Belo sobre cada pago liberado (supuesto de la demo)
export const CUSTODIO = "Aliado regulado";

export const redondear = (x: number) => Math.round(x * 100) / 100;

export const ESTADOS_PAGADOS: EstadoNodo[] = ["liberado"];
export const ESTADOS_RESERVADOS: EstadoNodo[] = ["fondeado", "entregado"];
export const ESTADOS_COMPLETOS: EstadoNodo[] = ["liberado", "cumplido"];
export const ESTADOS_CON_BENEFICIARIO: EstadoNodo[] = ["vinculado", "fondeado", "entregado", "liberado"];

export const requiereBeneficiario = (tipo: TipoNodo) => tipo === "servicio" || tipo === "compra";

export function estadoInicial(tipo: TipoNodo): EstadoNodo {
  return requiereBeneficiario(tipo) ? "por_vincular" : "pendiente";
}

export function mesesEntre(desde: Date, hasta: Date): number {
  return (hasta.getFullYear() - desde.getFullYear()) * 12 + (hasta.getMonth() - desde.getMonth());
}

/** Corto: hasta 6 meses. Mediano: hasta 24. Largo: más de 24. */
export function clasificarPlazo(fechaInicio: string, fechaObjetivo: string): Plazo {
  const meses = mesesEntre(new Date(fechaInicio), new Date(fechaObjetivo));
  if (meses <= 6) return "corto";
  if (meses <= 24) return "mediano";
  return "largo";
}

export function aporteMensual(montoUsd: number, frecuencia: Frecuencia): number {
  const factor = frecuencia === "semanal" ? 52 / 12 : frecuencia === "quincenal" ? 2 : 1;
  return redondear(montoUsd * factor);
}

export function siguienteFecha(fecha: string, frecuencia: Frecuencia): string {
  const d = new Date(fecha);
  if (frecuencia === "semanal") d.setDate(d.getDate() + 7);
  else if (frecuencia === "quincenal") d.setDate(d.getDate() + 15);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

/** Montos de la cajita calculados desde sus nodos: nada de esto se guarda, así no se descuadra. */
export function resumirCajita(cajita: Cajita, nodos: Nodo[], hoy = new Date()): ResumenCajita {
  const propios = nodos.filter((n) => n.cajitaId === cajita.id && n.estado !== "cancelado");
  const pagado = sum(propios.filter((n) => ESTADOS_PAGADOS.includes(n.estado)).map((n) => n.montoUsd));
  const reservado = sum(
    propios
      .filter((n) => ESTADOS_RESERVADOS.includes(n.estado) || (n.tipo === "ahorro" && n.estado === "cumplido"))
      .map((n) => n.montoUsd),
  );
  const totalNodos = sum(propios.map((n) => n.montoUsd));
  const meta = Math.max(cajita.metaUsd, totalNodos);
  const disponible = redondear(cajita.depositadoUsd - pagado - reservado);
  const mensual = cajita.aporte.activo ? aporteMensual(cajita.aporte.montoUsd, cajita.aporte.frecuencia) : 0;
  const falta = Math.max(0, meta - cajita.depositadoUsd);
  let fechaEstimada: string | null = hoy.toISOString();
  if (falta > 0) {
    if (mensual > 0) {
      const d = new Date(hoy);
      d.setMonth(d.getMonth() + Math.ceil(falta / mensual));
      fechaEstimada = d.toISOString();
    } else fechaEstimada = null;
  }
  return {
    cajita,
    plazo: clasificarPlazo(cajita.fechaInicio, cajita.fechaObjetivo),
    mesesRestantes: Math.max(0, mesesEntre(hoy, new Date(cajita.fechaObjetivo))),
    totalNodosUsd: redondear(totalNodos),
    depositadoUsd: redondear(cajita.depositadoUsd),
    pagadoUsd: redondear(pagado),
    reservadoUsd: redondear(reservado),
    disponibleUsd: disponible,
    avancePct: meta > 0 ? Math.min(100, Math.round((cajita.depositadoUsd / meta) * 100)) : 0,
    nodosTotal: propios.length,
    nodosCompletos: propios.filter((n) => ESTADOS_COMPLETOS.includes(n.estado)).length,
    proyeccion: {
      fechaEstimada,
      aTiempo: fechaEstimada !== null && new Date(fechaEstimada) <= new Date(cajita.fechaObjetivo),
      aporteMensualUsd: mensual,
    },
  };
}

/** Acciones posibles según el estado, el tipo y quién mira (dueño o quien recibe). */
export function accionesPermitidas(nodo: Nodo, rol: "dueno" | "beneficiario" | "otro"): AccionNodo[] {
  const a: AccionNodo[] = [];
  if (rol === "dueno") {
    if (nodo.estado === "vinculado") a.push("fondear");
    if (nodo.estado === "entregado") a.push("liberar");
    if (nodo.tipo === "ahorro" && nodo.estado === "pendiente") a.push("fondear");
    if (nodo.tipo === "hito" && nodo.estado === "pendiente") a.push("cumplir");
    if (["propuesta_enviada", "invitacion_enviada", "vinculado"].includes(nodo.estado)) a.push("desvincular");
    if (!["liberado", "cumplido", "cancelado", "entregado"].includes(nodo.estado)) a.push("cancelar");
  }
  if (rol === "beneficiario" && nodo.estado === "fondeado") a.push("entregar");
  return a;
}

export function dependenciasCompletas(nodo: Nodo, todos: Nodo[]): string[] {
  return nodo.dependeDe
    .map((id) => todos.find((n) => n.id === id))
    .filter((d): d is Nodo => !!d && !ESTADOS_COMPLETOS.includes(d.estado))
    .map((d) => d.titulo);
}

export function validarLiberacion(nodo: Nodo, todos: Nodo[]): Validacion {
  const faltantes: string[] = [];
  if (nodo.estado !== "entregado") faltantes.push("Quien recibe todavía no marcó el entregable como hecho");
  const sinHacer = nodo.checklist.filter((c) => !c.hecho);
  if (sinHacer.length) faltantes.push(`Faltan ${sinHacer.length} puntos de la lista de verificación`);
  const deps = dependenciasCompletas(nodo, todos);
  if (deps.length) faltantes.push(`Primero se deben completar: ${deps.join(", ")}`);
  return { ok: faltantes.length === 0, faltantes };
}

export function calcularComision(montoUsd: number) {
  const comisionUsd = redondear((montoUsd * COMISION_PCT) / 100);
  return { comisionUsd, recibeUsd: redondear(montoUsd) };
}

/** Detecta si agregar estas dependencias crea un ciclo (A depende de B y B de A). */
export function creaCiclo(nodoId: string, dependeDe: string[], todos: Nodo[]): boolean {
  const mapa = new Map(todos.map((n) => [n.id, n.id === nodoId ? dependeDe : n.dependeDe]));
  if (!mapa.has(nodoId)) mapa.set(nodoId, dependeDe);
  const visitando = new Set<string>();
  const visto = new Set<string>();
  const dfs = (id: string): boolean => {
    if (visitando.has(id)) return true;
    if (visto.has(id)) return false;
    visitando.add(id);
    for (const d of mapa.get(id) ?? []) if (dfs(d)) return true;
    visitando.delete(id);
    visto.add(id);
    return false;
  };
  return dfs(nodoId);
}

export const ICONO_POR_HABILIDAD: Record<Habilidad, IconoNodo> = {
  desarrollo_app: "codigo",
  desarrollo_web: "codigo",
  diseno_marca: "diseno",
  fotografia: "camara",
  video: "camara",
  marketing_digital: "megafono",
  contabilidad: "documento",
  legal: "documento",
  traduccion: "libro",
  tutoria: "libro",
  construccion: "casa",
  logistica: "carrito",
};

export const NOMBRE_HABILIDAD: Record<Habilidad, string> = {
  desarrollo_app: "Desarrollo de apps",
  desarrollo_web: "Desarrollo web",
  diseno_marca: "Diseño de marca",
  fotografia: "Fotografía",
  video: "Video",
  marketing_digital: "Marketing digital",
  contabilidad: "Contabilidad",
  legal: "Asesoría legal",
  traduccion: "Traducción",
  tutoria: "Tutoría",
  construccion: "Construcción y remodelación",
  logistica: "Proveedores y logística",
};

/** Habilidades cercanas: sirven cuando nadie tiene la habilidad exacta. */
export const HABILIDADES_AFINES: Record<Habilidad, Habilidad[]> = {
  desarrollo_app: ["desarrollo_web"],
  desarrollo_web: ["desarrollo_app"],
  diseno_marca: ["fotografia", "video"],
  fotografia: ["video", "diseno_marca"],
  video: ["fotografia", "marketing_digital"],
  marketing_digital: ["video", "diseno_marca"],
  contabilidad: ["legal"],
  legal: ["contabilidad"],
  traduccion: ["tutoria"],
  tutoria: ["traduccion"],
  construccion: ["logistica"],
  logistica: ["construccion"],
};

export function publico(u: Usuario): UsuarioPublico {
  return {
    id: u.id,
    nombre: u.nombre,
    belotag: u.belotag,
    pais: u.pais,
    ciudad: u.ciudad,
    rol: u.rol,
    verificado: u.verificado,
    habilidades: u.habilidades,
    tarifaHoraUsd: u.tarifaHoraUsd,
    calificacion: u.calificacion,
    proyectosCompletados: u.proyectosCompletados,
    proyectosActivos: u.proyectosActivos,
    color: u.color,
    bio: u.bio,
  };
}

function sum(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0);
}
