import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EstadoNodo, UsuarioPublico } from "../api";
import { ESTADO, iniciales, usd } from "../util";
import { Icono } from "./Icono";

export const BANDERAS: Record<string, string[]> = {
  co: ["#FCD116", "#FCD116", "#003893", "#CE1126"],
  pe: ["#D91023", "#FFFFFF", "#D91023"],
  mx: ["#006847", "#FFFFFF", "#CE1126"],
  ar: ["#74ACDF", "#FFFFFF", "#74ACDF"],
  cl: ["#FFFFFF", "#D52B1E"],
  ec: ["#FFDD00", "#FFDD00", "#034EA2", "#ED1C24"],
  ve: ["#FFCC00", "#00247D", "#CF142B"],
  es: ["#AA151B", "#F1BF00", "#F1BF00", "#AA151B"],
  us: ["#B22234", "#FFFFFF", "#B22234", "#3C3B6E"],
  bo: ["#D52B1E", "#F9E300", "#007934"],
  br: ["#009C3B", "#FFDF00", "#009C3B"],
};
export const VERTICALES = new Set(["pe", "mx"]);

export function Bandera({ pais, tam = 16 }: { pais: string; tam?: number }) {
  const franjas = BANDERAS[pais] ?? ["#A0A4B5"];
  const vertical = VERTICALES.has(pais);
  const id = `b-${pais}-${tam}`;
  return (
    <svg className="bandera" width={tam} height={tam} viewBox="0 0 24 24" aria-label={pais.toUpperCase()}>
      <defs>
        <clipPath id={id}>
          <circle cx="12" cy="12" r="11" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        {franjas.map((c, i) =>
          vertical ? (
            <rect key={i} x={(24 / franjas.length) * i} y={0} width={24 / franjas.length + 0.5} height={24} fill={c} />
          ) : (
            <rect key={i} x={0} y={(24 / franjas.length) * i} width={24} height={24 / franjas.length + 0.5} fill={c} />
          ),
        )}
      </g>
      <circle cx="12" cy="12" r="11" fill="none" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}

export function Avatar({ usuario, tam = 36 }: { usuario: Pick<UsuarioPublico, "nombre" | "color" | "pais">; tam?: number }) {
  return (
    <span className="avatar" style={{ width: tam, height: tam, background: usuario.color, fontSize: tam * 0.36 }}>
      {iniciales(usuario.nombre)}
      <span className="avatar-bandera">
        <Bandera pais={usuario.pais} tam={Math.max(12, tam * 0.42)} />
      </span>
    </span>
  );
}

export function Estado({ estado }: { estado: EstadoNodo }) {
  const e = ESTADO[estado];
  return <span className={`chip-estado ${e.clase}`}>{e.texto}</span>;
}

export function Progreso({ valor, color }: { valor: number; color?: string }) {
  return (
    <div className="progreso" role="progressbar" aria-valuenow={Math.round(valor)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${Math.min(100, Math.max(0, valor))}%`, background: color }} />
    </div>
  );
}

export function Modal({ titulo, abierto, onCerrar, children, ancho = 560 }: { titulo: string; abierto: boolean; onCerrar: () => void; children: ReactNode; ancho?: number }) {
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  return (
    <div className="modal-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal" style={{ maxWidth: ancho }} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-cabecera">
          <h2>{titulo}</h2>
          <button className="boton-icono" onClick={onCerrar} aria-label="Cerrar">
            <Icono nombre="cerrar" />
          </button>
        </div>
        <div className="modal-cuerpo">{children}</div>
      </div>
    </div>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="cargando">
      <span className="punto" />
      {texto}
    </div>
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "ok" | "alerta" | "error"; children: ReactNode }) {
  return <div className={`aviso ${tipo}`}>{children}</div>;
}

/** Cifra que cuenta desde 0 (o desde su valor anterior) hasta el valor, para dar vida a los montos. */
export function Cifra({ valor, formato = (v: number) => usd(v, true), duracion = 900 }: { valor: number; formato?: (v: number) => string; duracion?: number }) {
  const [mostrado, setMostrado] = useState(0);
  const actual = useRef(0); // lo que se ve ahora; la animación siguiente parte de aquí
  useEffect(() => {
    const fijar = (v: number) => {
      actual.current = v;
      setMostrado(v);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return fijar(valor);
    const inicio = performance.now();
    const origen = actual.current;
    let raf = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracion);
      fijar(t < 1 ? origen + (valor - origen) * (1 - Math.pow(1 - t, 3)) : valor);
      if (t < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, duracion]);
  return <span className="cifra">{formato(mostrado)}</span>;
}

export function Stat({ etiqueta, valor, destacado, color, sub }: { etiqueta: string; valor: ReactNode; destacado?: boolean; color?: string; sub?: ReactNode }) {
  return (
    <div className={"stat" + (destacado ? " destacado" : "")}>
      <div className="stat-etiqueta">{etiqueta}</div>
      <div className="stat-valor" style={color ? { color } : undefined}>{valor}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
