import type { IconoNodo } from "../api";

type NombreIcono =
  | IconoNodo
  | "inicio"
  | "cajitas"
  | "recibir"
  | "referidos"
  | "movimientos"
  | "datos"
  | "mas"
  | "ia"
  | "chat"
  | "candado"
  | "editar"
  | "borrar"
  | "cerrar"
  | "flecha"
  | "usuario"
  | "enviar"
  | "billete"
  | "reloj"
  | "campana"
  | "guia"
  | "red"
  | "escudo"
  | "lider"
  | "familia"
  | "verificar"
  | "conexion"
  | "rayo"
  | "proyecto"
  | "globo"
  | "huella"
  | "regalo"
  | "alerta"
  | "dispositivo"
  | "menu"
  | "objetivo"
  | "camaraFoto"
  | "documentoId"
  | "dolar"
  | "copiar"
  | "candadoAbierto";

const TRAZOS: Record<NombreIcono, JSX.Element> = {
  inicio: <path d="M3 11l9-7 9 7v8a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  cajitas: <><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M8 7V5a4 4 0 0 1 8 0v2M12 12v3" /></>,
  recibir: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M4 19h16" /></>,
  referidos: <><circle cx="8" cy="8" r="3" /><circle cx="17" cy="7" r="2.5" /><path d="M3 19c0-3 2.5-5 5-5s5 2 5 5M14 13.5c.9-.4 1.8-.6 3-.6 2.2 0 4 1.6 4 4.1" /></>,
  movimientos: <path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" />,
  datos: <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  ia: <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.7L12 15.3l-1.8-4.6L5.5 9l4.7-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z" />,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  candado: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  editar: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  borrar: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  flecha: <path d="M5 12h14M13 6l6 6-6 6" />,
  usuario: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>,
  enviar: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  billete: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></>,
  reloj: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  campana: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>,
  guia: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6M12 17h.01" /></>,
  escudo: <><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  lider: <><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9" r="2.4" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.3c.6-.2 1.3-.3 2-.3 2.2 0 4 1.8 4 4.5" /></>,
  familia: <><path d="M4 20l16-16" /><path d="M20 4l-7 2 5 5z" /><path d="M4 13l3 3" /></>,
  verificar: <><path d="M4 5h16v11H9l-5 4z" /><path d="M12 7.5v5M9.5 10h5" /></>,
  conexion: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  rayo: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  proyecto: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18" /></>,
  globo: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></>,
  huella: <path d="M12 11v3a8 8 0 0 0 1.5 4.5M8.5 9.5A3.5 3.5 0 0 1 15.5 11v1.5M6 12a6 6 0 0 1 12-1v2.5a12 12 0 0 1-.7 4M9 13.5a14 14 0 0 0 1.8 6.5M5 8a8.5 8.5 0 0 1 14 0" />,
  regalo: <><rect x="4" y="9" width="16" height="11" rx="1.5" /><path d="M3 9h18v3H3zM12 9v11M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9zm0 0c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z" /></>,
  alerta: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></>,
  dispositivo: <><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 18h2" /></>,
  menu: <><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></>,
  objetivo: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  camaraFoto: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  documentoId: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16c.5-1.5 1.6-2.3 3-2.3s2.5.8 3 2.3M14 10h4M14 13h4" /></>,
  dolar: <><circle cx="12" cy="12" r="9" /><path d="M14.8 9c-.4-1-1.5-1.6-2.8-1.6-1.6 0-2.8.9-2.8 2.2 0 3 5.8 1.6 5.8 4.6 0 1.3-1.3 2.3-3 2.3-1.4 0-2.6-.7-3-1.8M12 6v1.4M12 16.6V18" /></>,
  copiar: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  candadoAbierto: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></>,
  red: <><circle cx="12" cy="12" r="3" /><circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="5" cy="18" r="2" /><circle cx="19" cy="18" r="2" /><path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" /></>,
  // Íconos de nodos
  codigo: <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />,
  diseno: <><circle cx="12" cy="12" r="8" /><circle cx="9" cy="10" r="1.2" /><circle cx="14" cy="9" r="1.2" /><path d="M12 20a3 3 0 0 1 0-6h3" /></>,
  camara: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  documento: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>,
  carrito: <><path d="M3 4h2l2.5 11h10l2-8H6.5" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></>,
  alcancia: <><path d="M4 12a7 6 0 0 1 13-3h2v4l-2 1v3h-3v-2H9v2H6v-3a6 6 0 0 1-2-2z" /><path d="M9 7h4" /></>,
  megafono: <><path d="M4 10v4h3l9 5V5L7 10z" /><path d="M19 9a4 4 0 0 1 0 6" /></>,
  casa: <path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />,
  libro: <path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM8 7h6" />,
  avion: <path d="M3 13l18-7-5 15-3-6zM13 15l3-6" />,
  corazon: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
};

export function Icono({ nombre, tam = 20, className }: { nombre: NombreIcono; tam?: number; className?: string }) {
  return (
    <svg className={className} width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRAZOS[nombre]}
    </svg>
  );
}

/** Para dibujar un ícono dentro de un SVG grande (la red de nodos). */
export function IconoSvg({ nombre, x, y, tam, color }: { nombre: NombreIcono; x: number; y: number; tam: number; color: string }) {
  return (
    <g transform={`translate(${x - tam / 2} ${y - tam / 2}) scale(${tam / 24})`} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[nombre]}
    </g>
  );
}

export type { NombreIcono };
