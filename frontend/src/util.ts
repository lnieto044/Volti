import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { Categoria, EstadoNodo, Plazo, TipoMovimiento, TipoNodo } from "./api";

export { NOMBRE_HABILIDAD, COMISION_PCT, CUSTODIO, requiereBeneficiario } from "../../backend/src/domain/reglas";
export { PAISES, PAISES_BELO, calcularGrupo, cascadaAtraso, PASOS_CASCADA, ESTADO_CUOTA, MIN_PERSONAS, MAX_PERSONAS } from "../../backend/src/domain/social";
export { EJEMPLOS } from "../../backend/src/domain/verificador";
export { ESTADO_HITO } from "../../backend/src/domain/pool";
import { cop as copBase } from "../../backend/src/domain/pool";
export { PLANTILLAS_INTENCION, PLAZOS_INTENCION } from "../../backend/src/domain/plantillas";
import { PAISES } from "../../backend/src/domain/social";

/** Pesos colombianos sin cortar la cifra entre líneas. */
export const cop = (x: number) => copBase(x).replace(" ", "\u00a0");

/** Monto en la moneda local del país (cotización de referencia). */
export function enMoneda(usdMonto: number, pais: string) {
  const p = PAISES[pais];
  if (!p || p.moneda === "USD") return `US$${NBSP}${usdMonto.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const v = usdMonto * p.cotizacion;
  const decimales = v >= 1000 && ["COP", "CLP", "ARS"].includes(p.moneda) ? 0 : 2;
  return `${p.simbolo}${NBSP}${v.toLocaleString("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}`;
}

/** Nombre del mes corto: «nov», «dic». */
export const mesCorto = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("es-CO", { month: "short" }).replace(".", "") : "");

/** «hace 2 min», «hace 3 h», «ayer». */
export function hace(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  if (s < 172800) return "ayer";
  return `hace ${Math.round(s / 86400)} días`;
}

/** Espacio que no se corta: «US$ 3.000» nunca queda partido en dos líneas. */
const NBSP = "\u00a0";

export const usd = (x: number, decimales = false) =>
  `US$${NBSP}${x.toLocaleString("es-CO", { minimumFractionDigits: decimales ? 2 : 0, maximumFractionDigits: 2 })}`;

export const fecha = (iso: string | null | undefined, conAnio = true) =>
  iso ? new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", ...(conAnio ? { year: "numeric" } : {}) }) : "—";

export const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const paraInput = (iso: string) => iso.slice(0, 10);

export const enDias = (dias: number) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
};

export const ESTADO: Record<EstadoNodo, { texto: string; clase: string; color: string }> = {
  pendiente: { texto: "Pendiente", clase: "gris", color: "#8A8FA3" },
  por_vincular: { texto: "Falta quién reciba", clase: "ambar", color: "#D97706" },
  propuesta_enviada: { texto: "Propuesta enviada", clase: "lila", color: "#8B5CF6" },
  invitacion_enviada: { texto: "Invitación enviada", clase: "lila", color: "#8B5CF6" },
  vinculado: { texto: "Vinculado", clase: "azul", color: "#2F7BFF" },
  fondeado: { texto: "Pago reservado", clase: "violeta", color: "#5B3DF5" },
  entregado: { texto: "Entregado · por aprobar", clase: "naranja", color: "#EA580C" },
  liberado: { texto: "Pago liberado", clase: "verde", color: "#0F9F74" },
  cumplido: { texto: "Cumplido", clase: "verde", color: "#0F9F74" },
  cancelado: { texto: "Cancelado", clase: "gris", color: "#A0A4B5" },
};

export const TIPO_NODO: Record<TipoNodo, { texto: string; ayuda: string }> = {
  servicio: { texto: "Pago a una persona", ayuda: "Un freelancer hace un trabajo y cobra cuando lo entrega" },
  compra: { texto: "Compra a un proveedor", ayuda: "Se paga cuando el proveedor entrega lo comprado" },
  ahorro: { texto: "Ahorro", ayuda: "Un monto que reservas dentro de la cajita" },
  hito: { texto: "Hito sin pago", ayuda: "Un paso que marcas como hecho, sin plata de por medio" },
};

export const CATEGORIA: Record<Categoria, string> = {
  emprendimiento: "Emprendimiento",
  educacion: "Educación",
  vivienda: "Vivienda",
  salud: "Salud",
  familia: "Familia",
  viaje: "Viaje",
};

export const PLAZO: Record<Plazo, string> = {
  corto: "Corto plazo",
  mediano: "Mediano plazo",
  largo: "Largo plazo",
};

export const MOVIMIENTO: Record<TipoMovimiento, string> = {
  ingreso: "Ingreso",
  aporte: "Aporte a cajita",
  liberacion: "Pago liberado",
  recibido: "Pago recibido",
  comision: "Comisión",
  devolucion: "Devolución",
  cuota: "Cuota de cajita social",
  pozo: "Pozo recibido",
  reserva: "Devolución de la reserva",
  transferencia: "Transferencia",
  pool: "Pago de Project Pool",
};

export const completo = (e: EstadoNodo) => e === "liberado" || e === "cumplido";

export const aporteMensualTexto = (monto: number, frecuencia: "semanal" | "quincenal" | "mensual") =>
  `${usd(monto)} ${frecuencia === "semanal" ? "por semana" : frecuencia === "quincenal" ? "cada quincena" : "al mes"}`;

/** Carga datos de la API y permite recargarlos. */
export function useApi<T>(ruta: string | null) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const vigente = useRef(0);

  const recargar = useCallback(async () => {
    if (!ruta) return;
    const id = ++vigente.current;
    setCargando(true);
    try {
      const r = await api.get<T>(ruta);
      if (id === vigente.current) {
        setDatos(r);
        setError(null);
      }
    } catch (e) {
      if (id === vigente.current) setError(e instanceof Error ? e.message : "Error");
    } finally {
      if (id === vigente.current) setCargando(false);
    }
  }, [ruta]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { datos, error, cargando, recargar, setDatos };
}

/** Movimiento suave de los nodos (se apaga si la persona pidió reducir el movimiento). */
export function useFlotar(cantidad: number, amplitud = 4) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      setT((ahora - inicio) / 1000);
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, []);
  return Array.from({ length: cantidad }, (_, i) => ({
    dx: amplitud * Math.sin(t * 0.55 + i * 1.7),
    dy: amplitud * 1.2 * Math.cos(t * 0.45 + i * 1.3),
  }));
}

export const iniciales = (nombre: string) =>
  nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

/** ¿Pantalla de celular? Las redes y diagramas cambian de geometría para que el texto se lea. */
export function useEsMovil(ancho = 640) {
  const consulta = `(max-width: ${ancho}px)`;
  const [movil, setMovil] = useState(() => typeof window !== "undefined" && window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const cambio = () => setMovil(m.matches);
    cambio();
    m.addEventListener("change", cambio);
    return () => m.removeEventListener("change", cambio);
  }, [consulta]);
  return movil;
}