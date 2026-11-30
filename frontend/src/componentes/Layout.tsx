import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import type { Inicio } from "../api";
import { useSesion } from "../sesion";
import { PAISES, PAISES_BELO, enMoneda, usd, useApi } from "../util";
import { Avatar } from "./Basicos";
import { Icono, type NombreIcono } from "./Icono";
import { BotonVerificar } from "./Social";
import { Campana, useAvisos } from "./Avisos";
import { Guia, abrirGuia } from "./Guia";
import { AyudaModulo } from "./AyudaModulo";

interface Enlace {
  a: string;
  texto: string;
  icono: NombreIcono;
}

/** Menú con las secciones del documento: lo que ya tiene Belo y lo que agrega VOLTI. */
const SECCIONES: { titulo: string; enlaces: Enlace[] }[] = [
  {
    titulo: "Tu cuenta Belo",
    enlaces: [
      { a: "/", texto: "Inicio", icono: "inicio" },
      { a: "/conexion", texto: "Conexión Belo", icono: "conexion" },
    ],
  },
  {
    titulo: "VOLTI · Cajitas sociales",
    enlaces: [
      { a: "/mi-cajita", texto: "Mi cajita", icono: "alcancia" },
      { a: "/garantia", texto: "Garantía", icono: "escudo" },
      { a: "/lider", texto: "Líder", icono: "lider" },
      { a: "/familia", texto: "Familia", icono: "enviar" },
      { a: "/seguridad", texto: "Seguridad", icono: "candado" },
    ],
  },
  {
    titulo: "Cajitas con intención",
    enlaces: [
      { a: "/ingreso", texto: "Te llegó plata", icono: "billete" },
      { a: "/cajitas", texto: "Mis cajitas", icono: "objetivo" },
      { a: "/por-recibir", texto: "Por recibir", icono: "recibir" },
      { a: "/referidos", texto: "Referidos", icono: "referidos" },
    ],
  },
  {
    titulo: "Project Pool",
    enlaces: [{ a: "/proyectos", texto: "Proyectos en común", icono: "proyecto" }],
  },
  {
    titulo: "Más",
    enlaces: [
      { a: "/chat", texto: "Cómo llega por chat", icono: "chat" },
      { a: "/movimientos", texto: "Movimientos", icono: "movimientos" },
      { a: "/datos", texto: "Datos", icono: "datos" },
    ],
  },
];

const TODOS = SECCIONES.flatMap((s) => s.enlaces);
/** Menú inferior del celular, como en el documento: uno para las cajitas sociales (vistas 1 a 9)… */
const MOVIL: Enlace[] = [
  { a: "/", texto: "Inicio", icono: "inicio" },
  { a: "/mi-cajita", texto: "Mi cajita", icono: "alcancia" },
  { a: "/garantia", texto: "Garantía", icono: "escudo" },
  { a: "/lider", texto: "Líder", icono: "lider" },
];
/** …y otro para las cajitas con intención (vistas 10 a 15): Inicio, Intención, Red y Grupos. */
const movilIntencion = (red: string): Enlace[] => [
  { a: "/", texto: "Inicio", icono: "inicio" },
  { a: "/cajitas", texto: "Intención", icono: "objetivo" },
  { a: red, texto: "Red", icono: "red" },
  { a: "/mi-cajita", texto: "Grupos", icono: "referidos" },
];
const RUTA_INTENCION = /^\/(ingreso|cajitas|nodos|por-recibir|referidos)(\/|$)/;
const RUTA_SOCIAL = /^\/(mi-cajita|garantia|lider|familia|seguridad|conexion|chat)(\/|$)/;

/** Qué pestaña del menú inferior queda marcada para la ruta actual. */
function pestanaActiva(ruta: string, intencion: boolean): string | null {
  if (ruta === "/") return "Inicio";
  if (intencion) {
    if (/^\/(cajitas\/(?!nueva)[^/]+|nodos\/)/.test(ruta)) return "Red";
    if (/^\/(cajitas|ingreso)(\/|$)/.test(ruta)) return "Intención";
    if (/^\/(mi-cajita|garantia|lider)(\/|$)/.test(ruta)) return "Grupos";
    return null;
  }
  if (/^\/mi-cajita(\/|$)/.test(ruta)) return "Mi cajita";
  if (/^\/garantia(\/|$)/.test(ruta)) return "Garantía";
  if (/^\/lider(\/|$)/.test(ruta)) return "Líder";
  return null;
}

export function Logo({ blanco }: { blanco?: boolean }) {
  return (
    <span className={"logo" + (blanco ? " blanco" : "")}>
      <img src="/logo.svg" alt="" width={30} height={30} />
      VOLTI
    </span>
  );
}

/** Qué hace cada cuenta, en palabras de la app. */
const rolDe = (u: { rol: string; habilidades: string[] }) =>
  u.rol === "empresa" ? "Empresa cliente" : u.rol === "ahorrador" ? "Ahorro" : u.habilidades.length ? "Freelancer" : u.rol.charAt(0).toUpperCase() + u.rol.slice(1);

/** Lista de cuentas para cambiar de persona (como el selector de cuentas de una app empresarial). */
function ListaCuentas({ onElegir }: { onElegir?: () => void }) {
  const { usuario, usuariosDemo, cambiar, pais } = useSesion();
  if (!usuario) return null;
  const lista = usuariosDemo.some((u) => u.id === usuario.id) ? usuariosDemo : [usuario, ...usuariosDemo];
  return (
    <div className="cuenta-lista" role="menu">
      <div className="cuenta-actual">
        <Avatar usuario={usuario} tam={44} />
        <div className="cuenta-actual-texto">
          <strong>{usuario.nombre}</strong>
          <small>{usuario.belotag} · {PAISES[usuario.pais]?.nombre ?? ""}</small>
        </div>
      </div>
      <div className="cuenta-saldo">
        <span>Saldo Belo</span>
        <div>
          <strong>{usd(usuario.saldoUsd, true)}</strong>
          <small>{enMoneda(usuario.saldoUsd, pais)}</small>
        </div>
      </div>
      <div className="cuenta-titulo">Cambiar de cuenta</div>
      <div className="cuenta-opciones">
      {lista.map((u) => {
        const actual = u.id === usuario.id;
        return (
          <button
            key={u.id}
            type="button"
            role="menuitem"
            className={"cuenta-opcion" + (actual ? " actual" : "")}
            onClick={() => {
              if (!actual) cambiar(u.id);
              onElegir?.();
            }}
          >
            <Avatar usuario={u} tam={34} />
            <span className="cuenta-opcion-texto"><strong>{u.nombre}</strong><small>{rolDe(u)} · {PAISES[u.pais]?.nombre ?? ""}</small></span>
            {actual && <Icono nombre="check" tam={18} />}
          </button>
        );
      })}
      </div>
    </div>
  );
}

/** La persona con su saldo; al tocarla se abre el selector de cuentas. */
function SelectorCuenta({ variante }: { variante: "lateral" | "barra" }) {
  const { usuario } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);
  if (!usuario) return null;
  return (
    <div className={`cuenta cuenta-${variante}`} ref={ref}>
      <button type="button" className="cuenta-boton" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto} aria-haspopup="menu" aria-label={`Cuenta de ${usuario.nombre}`}>
        <Avatar usuario={usuario} tam={variante === "barra" ? 34 : 36} />
        {variante === "lateral" && (
          <span className="cuenta-texto">
            <strong>{usuario.nombre}</strong>
            <small>Saldo {usd(usuario.saldoUsd, true)}</small>
          </span>
        )}
        <svg className="cuenta-flecha" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={variante === "lateral" ? "M7 14l5-5 5 5" : "M7 10l5 5 5-5"} />
        </svg>
      </button>
      {abierto && (
        <div className="cuenta-menu">
          <ListaCuentas onElegir={() => setAbierto(false)} />
        </div>
      )}
    </div>
  );
}

/** País donde vive la persona (como «Perú · PEN» en el documento): define la moneda local de los montos. */
function VivoEn() {
  const { pais, setPais } = useSesion();
  const opciones = Array.from(new Set([...PAISES_BELO, pais])).filter((p) => PAISES[p]);
  return (
    <span className="barra-pais">
      <select value={pais} onChange={(e) => setPais(e.target.value)} aria-label="País donde vives (moneda local)">
        {opciones.map((p) => (
          <option key={p} value={p}>{PAISES[p].nombre} · {PAISES[p].moneda}</option>
        ))}
      </select>
    </span>
  );
}
export function Layout() {
  const { error, version } = useSesion();
  const [mas, setMas] = useState(false);
  const ruta = useLocation().pathname;
  // Quien tiene cajitas con intención ve el menú de intención en su inicio (como Ana en el documento).
  const inicio = useApi<Inicio>(`/inicio?v=${version}`);
  const principal = inicio.datos?.principal?.resumen.cajita.id;
  const intencion = RUTA_INTENCION.test(ruta) || (!RUTA_SOCIAL.test(ruta) && (inicio.datos?.cajitas.length ?? 0) > 0);
  const menuMovil = intencion ? movilIntencion(principal ? `/cajitas/${principal}` : "/cajitas") : MOVIL;
  const activa = pestanaActiva(ruta, intencion);
  const avisos = useAvisos();
  return (
    <div className="app">
      <aside className="lateral">
        <NavLink to="/" className="lateral-logo">
          <Logo />
          <span className="etiqueta-belo">para Belo</span>
        </NavLink>
        <Campana c={avisos} variante="lateral" />
        <nav className="lateral-menu">
          {SECCIONES.map((s) => (
            <div key={s.titulo}>
              <div className="menu-seccion">{s.titulo}</div>
              {s.enlaces.map((m) => (
                <NavLink key={m.a} to={m.a} end={m.a === "/"} className="enlace-menu" data-guia={m.a === "/garantia" ? "garantia" : undefined}>
                  <Icono nombre={m.icono} />
                  {m.texto}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="lateral-pie">
          <SelectorCuenta variante="lateral" />
          <VivoEn />
          <button type="button" className="ver-guia" onClick={abrirGuia}>
            <Icono nombre="guia" tam={16} /> Ver la guía de la app
          </button>
          <p><Icono nombre="candado" tam={14} /> La plata de las cajitas queda en Belo y con su aliado regulado: nadie la mueve por fuera, ni la líder.</p>
        </div>
      </aside>

      <div className="principal">
        <header className="barra">
          <NavLink to="/" className="barra-logo">
            <Logo />
          </NavLink>
          <div className="barra-derecha">
            <VivoEn />
            <Campana c={avisos} variante="barra" />
            <SelectorCuenta variante="barra" />
          </div>
        </header>
        <nav className="pestanas">
          {TODOS.map((m) => (
            <NavLink key={m.a} to={m.a} end={m.a === "/"} className="pestana" data-guia={m.a === "/garantia" ? "garantia" : undefined}>
              {m.texto}
            </NavLink>
          ))}
        </nav>
        <main className="contenido">
          {error ? (
            <div className="aviso error">{error}</div>
          ) : (
            <>
              <AyudaModulo />
              <Outlet key={version} />
            </>
          )}
        </main>
      </div>

      <nav className="menu-movil">
        {menuMovil.map((m) => (
          <NavLink key={m.texto} to={m.a} className={() => "enlace-movil" + (activa === m.texto ? " active" : "")} data-guia={m.a === "/garantia" ? "garantia" : undefined}>
            <Icono nombre={m.icono} />
            {m.texto}
          </NavLink>
        ))}
        <button className={"enlace-movil" + (activa === null ? " active" : "")} onClick={() => setMas(true)} style={{ border: 0, background: activa === null ? undefined : "none", cursor: "pointer" }}>
          <Icono nombre="menu" />
          Más
        </button>
      </nav>

      {mas && (
        <div className="hoja-fondo" onClick={() => setMas(false)}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            <div className="hoja-asa" />
            <div className="hoja-cuenta">
              <ListaCuentas onElegir={() => setMas(false)} />
            </div>
            <button type="button" className="ver-guia hoja-guia" onClick={() => { setMas(false); abrirGuia(); }}>
              <Icono nombre="guia" tam={18} /> Ver la guía de la app: 4 pasos para empezar
            </button>
            {SECCIONES.map((s) => (
              <div key={s.titulo} style={{ marginBottom: 10 }}>
                <div className="menu-seccion">{s.titulo}</div>
                <div className="hoja-grilla">
                  {s.enlaces.map((m) => (
                    <NavLink key={m.a} to={m.a} end={m.a === "/"} onClick={() => setMas(false)}>
                      <Icono nombre={m.icono} tam={22} />
                      {m.texto}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <BotonVerificar />
      <Guia />
    </div>
  );
}
