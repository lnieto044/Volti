// Guía para quien entra por primera vez: 4 pasos que resaltan, en la pantalla real, lo que hay que tocar.
// Sale sola la primera vez en el inicio; después se vuelve a ver con «Ver la guía».
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icono } from "./Icono";

const CLAVE = "volti.guia";
const MARGEN = 16;

interface Paso {
  objetivo: string; // valor de data-guia del elemento que se resalta
  titulo: string;
  texto: string;
}

const PASOS: Paso[] = [
  {
    objetivo: "globo",
    titulo: "Esta es tu cajita",
    texto: "Cada círculo es una persona del grupo, en su país. Toca a alguien para ver su turno y si ya pagó este mes.",
  },
  {
    objetivo: "garantia",
    titulo: "Si alguien se atrasa, el grupo no pierde",
    texto: "En Garantía toca «Simular un atraso»: verás paso a paso cómo la reserva cubre la cuota y quien tiene el turno cobra completo.",
  },
  {
    objetivo: "verificar",
    titulo: "¿Te llegó una invitación o un mensaje raro?",
    texto: "Pégalo en el verificador y te dice si es seguro o si tiene señales de estafa, como pedirte pagar por fuera.",
  },
  {
    objetivo: "avisos",
    titulo: "Te avisamos antes de cada cuota",
    texto: "Aquí ves lo que vence pronto. Activa los avisos y te llegan al celular o al computador, también con la app cerrada.",
  },
];

const leerVista = () => {
  try {
    return localStorage.getItem(CLAVE) === "vista";
  } catch {
    return false;
  }
};
const marcarVista = () => {
  try {
    localStorage.setItem(CLAVE, "vista");
  } catch {
    /* sin almacenamiento: la guía se puede volver a mostrar */
  }
};

/** El primer elemento visible con ese data-guia (algunos existen dos veces: menú del celular y del computador). */
function buscar(objetivo: string): HTMLElement | null {
  const todos = Array.from(document.querySelectorAll<HTMLElement>(`[data-guia="${objetivo}"]`));
  return todos.find((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden") ?? null;
}

/** Abre la guía desde cualquier botón («Ver la guía»). */
export const abrirGuia = () => window.dispatchEvent(new Event("volti:guia"));

export function Guia() {
  const ruta = useLocation();
  const navegar = useNavigate();
  const [pasos, setPasos] = useState<Paso[] | null>(null);
  const [i, setI] = useState(0);
  const [caja, setCaja] = useState<DOMRect | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const tarjeta = useRef<HTMLDivElement>(null);
  const siguienteRef = useRef<HTMLButtonElement>(null);
  const yaSalio = useRef(false);

  /** Arranca con los pasos cuyo elemento está en pantalla (espera a que el inicio termine de cargar). */
  const empezar = useCallback(() => {
    let intentos = 0;
    const probar = () => {
      intentos++;
      if (!buscar("globo") && intentos < 25) return void setTimeout(probar, 120);
      const visibles = PASOS.filter((p) => buscar(p.objetivo));
      if (!visibles.length) return;
      setI(0);
      setPasos(visibles);
    };
    probar();
  }, []);

  // Primera visita al inicio: sale sola (?guia=0 la apaga, ?guia=1 la fuerza).
  useEffect(() => {
    if (yaSalio.current || ruta.pathname !== "/") return;
    const p = new URLSearchParams(ruta.search).get("guia");
    if (p === "0") {
      yaSalio.current = true;
      return;
    }
    if (p !== "1" && leerVista()) return;
    const t = setTimeout(() => {
      yaSalio.current = true;
      empezar();
    }, 700);
    return () => clearTimeout(t);
  }, [ruta.pathname, ruta.search, empezar]);

  // «Ver la guía» desde el menú: vuelve al inicio y arranca.
  useEffect(() => {
    const abrir = () => {
      if (ruta.pathname !== "/") navegar("/");
      setTimeout(empezar, ruta.pathname !== "/" ? 900 : 100);
    };
    window.addEventListener("volti:guia", abrir);
    return () => window.removeEventListener("volti:guia", abrir);
  }, [ruta.pathname, navegar, empezar]);

  const paso = pasos?.[i];

  // Lleva el elemento a la vista y lo sigue si la pantalla se mueve.
  useEffect(() => {
    if (!paso) return;
    const el = buscar(paso.objetivo);
    if (!el) return;
    const fijo = (e: HTMLElement | null): boolean => !!e && (["fixed", "sticky"].includes(getComputedStyle(e).position) || fijo(e.parentElement));
    if (!fijo(el)) el.scrollIntoView({ behavior: "smooth", block: "center" });
    let cuadro = 0;
    const medir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const actual = buscar(paso.objetivo);
        if (actual) setCaja(actual.getBoundingClientRect());
      });
    };
    medir();
    const t = setTimeout(medir, 450);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(cuadro);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [paso]);

  // La tarjeta va debajo del elemento si cabe; si no, encima. Nunca se sale de la pantalla.
  useLayoutEffect(() => {
    if (!caja || !tarjeta.current) return;
    const w = tarjeta.current.offsetWidth;
    const h = tarjeta.current.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const abajo = caja.bottom + 14;
    const arriba = caja.top - 14 - h;
    let top = abajo + h <= vh - MARGEN ? abajo : arriba >= MARGEN ? arriba : Math.max(MARGEN, vh - h - MARGEN);
    // Si el elemento es muy alto (el globo), la tarjeta va sobre su parte de abajo.
    if (caja.height > vh * 0.55) top = Math.min(vh - h - MARGEN, Math.max(MARGEN, caja.bottom - h - 24));
    const left = Math.min(vw - w - MARGEN, Math.max(MARGEN, caja.left + caja.width / 2 - w / 2));
    setPos({ top, left });
  }, [caja, i]);

  useEffect(() => {
    if (paso) siguienteRef.current?.focus({ preventScroll: true });
  }, [paso, pos === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrar = useCallback(() => {
    marcarVista();
    setPasos(null);
    setCaja(null);
    setPos(null);
  }, []);

  useEffect(() => {
    if (!paso) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
      if (e.key === "ArrowRight" && pasos && i < pasos.length - 1) setI(i + 1);
      if (e.key === "ArrowLeft" && i > 0) setI(i - 1);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [paso, pasos, i, cerrar]);

  if (!pasos || !paso) return null;
  const ultimo = i === pasos.length - 1;
  const r = caja;
  return (
    <div className="guia" role="dialog" aria-modal="true" aria-labelledby="guia-titulo">
      <div className="guia-fondo" onClick={(e) => e.stopPropagation()} />
      {r && (
        <div
          className="guia-foco"
          style={{ top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16, borderRadius: Math.min(22, (r.height + 16) / 2) }}
        />
      )}
      <div className="guia-tarjeta" ref={tarjeta} style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden", top: 0, left: 0 }}>
        <div className="guia-paso">
          <span>Paso {i + 1} de {pasos.length}</span>
          <div className="guia-puntos" aria-hidden>
            {pasos.map((p, k) => <i key={p.objetivo} className={k === i ? "actual" : k < i ? "hecho" : ""} />)}
          </div>
        </div>
        <h3 id="guia-titulo">{paso.titulo}</h3>
        <p>{paso.texto}</p>
        <div className="guia-botones">
          <button type="button" className="boton enlace chico" onClick={cerrar}>Saltar guía</button>
          <div>
            {i > 0 && <button type="button" className="boton secundario chico" onClick={() => setI(i - 1)}>Atrás</button>}
            <button ref={siguienteRef} type="button" className="boton chico" onClick={() => (ultimo ? cerrar() : setI(i + 1))}>
              {ultimo ? "¡Listo, a probar!" : "Siguiente"} {!ultimo && <Icono nombre="flecha" tam={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
