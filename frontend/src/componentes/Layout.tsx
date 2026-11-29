import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useSesion } from "../sesion";
import { PAISES, PAISES_BELO, enMoneda, usd } from "../util";
import { Avatar } from "./Basicos";
import { Icono, type NombreIcono } from "./Icono";
import { BotonVerificar } from "./Social";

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
const MOVIL: Enlace[] = [
  { a: "/", texto: "Inicio", icono: "inicio" },
  { a: "/mi-cajita", texto: "Mi cajita", icono: "alcancia" },
  { a: "/garantia", texto: "Garantía", icono: "escudo" },
  { a: "/lider", texto: "Líder", icono: "lider" },
];

export function Logo({ blanco }: { blanco?: boolean }) {
  return (
    <span className={"logo" + (blanco ? " blanco" : "")}>
      <img src="/logo.svg" alt="" width={30} height={30} />
      VOLTI
    </span>
  );
}

function Perfil() {
  const { usuario, usuariosDemo, cambiar } = useSesion();
  if (!usuario) return null;
  const rol = (u: { rol: string; habilidades: string[] }) =>
    u.rol === "empresa" ? "cliente" : u.rol === "ahorrador" ? "ahorro" : u.habilidades.length ? "freelancer" : u.rol;
  return (
    <label className="ver-como">
      <span>Perfil</span>
      <select value={usuario.id} onChange={(e) => cambiar(e.target.value)}>
        {usuariosDemo.map((u) => (
          <option key={u.id} value={u.id}>
            {u.nombre} · {rol(u)}
          </option>
        ))}
        {!usuariosDemo.some((u) => u.id === usuario.id) && <option value={usuario.id}>{usuario.nombre}</option>}
      </select>
    </label>
  );
}

function VivoEn({ compacto }: { compacto?: boolean }) {
  const { pais, setPais } = useSesion();
  const opciones = Array.from(new Set([...PAISES_BELO, pais])).filter((p) => PAISES[p]);
  const select = (
    <select value={pais} onChange={(e) => setPais(e.target.value)} aria-label="País donde vives">
      {opciones.map((p) => (
        <option key={p} value={p}>{PAISES[p].nombre} · {PAISES[p].moneda}</option>
      ))}
    </select>
  );
  if (compacto) return <span className="barra-pais">{select}</span>;
  return (
    <label className="vivo-en">
      <span>Vivo en</span>
      {select}
    </label>
  );
}

export function Layout() {
  const { usuario, error, version, pais } = useSesion();
  const [mas, setMas] = useState(false);
  const ubicacion = useLocation();
  const enMas = !MOVIL.some((m) => (m.a === "/" ? ubicacion.pathname === "/" : ubicacion.pathname.startsWith(m.a)));
  return (
    <div className="app">
      <aside className="lateral">
        <NavLink to="/" className="lateral-logo">
          <Logo />
          <span className="etiqueta-belo">para Belo</span>
        </NavLink>
        <nav className="lateral-menu">
          {SECCIONES.map((s) => (
            <div key={s.titulo}>
              <div className="menu-seccion">{s.titulo}</div>
              {s.enlaces.map((m) => (
                <NavLink key={m.a} to={m.a} end={m.a === "/"} className="enlace-menu">
                  <Icono nombre={m.icono} />
                  {m.texto}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="lateral-pie">
          {usuario && (
            <div className="quien">
              <Avatar usuario={usuario} tam={36} />
              <div>
                <strong>{usuario.nombre}</strong>
                <small>Saldo Belo {usd(usuario.saldoUsd, true)} · {enMoneda(usuario.saldoUsd, pais)}</small>
              </div>
            </div>
          )}
          <VivoEn />
          <Perfil />
          <p><Icono nombre="candado" tam={14} /> La plata de las cajitas queda en Belo y con su aliado regulado: nadie la mueve por fuera, ni la líder.</p>
        </div>
      </aside>

      <div className="principal">
        <header className="barra">
          <NavLink to="/" className="barra-logo">
            <Logo />
          </NavLink>
          <div className="barra-derecha">
            <div className="solo-tablet">
              <Perfil />
            </div>
            <span className="solo-movil"><VivoEn compacto /></span>
            {usuario && (
              <div className="barra-usuario">
                <div className="barra-saldo">
                  <small>Saldo Belo · {enMoneda(usuario.saldoUsd, pais)}</small>
                  <strong>{usd(usuario.saldoUsd, true)}</strong>
                </div>
                <Avatar usuario={usuario} tam={34} />
              </div>
            )}
          </div>
        </header>
        <nav className="pestanas">
          {TODOS.map((m) => (
            <NavLink key={m.a} to={m.a} end={m.a === "/"} className="pestana">
              {m.texto}
            </NavLink>
          ))}
        </nav>
        <div className="solo-movil ver-como-movil">
          <Perfil />
        </div>
        <main className="contenido">
          {error ? <div className="aviso error">{error}</div> : <Outlet key={version} />}
        </main>
      </div>

      <nav className="menu-movil">
        {MOVIL.map((m) => (
          <NavLink key={m.a} to={m.a} end={m.a === "/"} className="enlace-movil">
            <Icono nombre={m.icono} />
            {m.texto}
          </NavLink>
        ))}
        <button className={"enlace-movil" + (enMas ? " active" : "")} onClick={() => setMas(true)} style={{ border: 0, background: enMas ? undefined : "none", cursor: "pointer" }}>
          <Icono nombre="menu" />
          Más
        </button>
      </nav>

      {mas && (
        <div className="hoja-fondo" onClick={() => setMas(false)}>
          <div className="hoja" onClick={(e) => e.stopPropagation()}>
            <div className="hoja-asa" />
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
            <VivoEn />
          </div>
        </div>
      )}

      <BotonVerificar />
    </div>
  );
}
