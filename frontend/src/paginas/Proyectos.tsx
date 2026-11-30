import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type DetallePool, type Pagina, type ResumenPool, type UsuarioPublico } from "../api";
import { Aviso, Cargando, Modal, Progreso } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { useSesion } from "../sesion";
import { cop, useApi, useEsMovil } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const ROL: Record<string, string> = { cliente: "Eres el cliente", lider: "Eres líder", integrante: "Estás en el equipo", ninguno: "" };

/** Pasos del flujo, en orden, para el celular: quién hace qué y si se mueve dinero o información. */
const PASOS_FLUJO: { de: string; a: string; texto: string; dinero: boolean }[] = [
  { de: "Equipo", a: "Belo", texto: "El líder crea el pool, el reparto y las fechas de cada hito.", dinero: false },
  { de: "Cliente", a: "Aliado regulado", texto: "Fondea el hito antes de que el equipo trabaje.", dinero: true },
  { de: "Equipo", a: "Cliente", texto: "Entrega el trabajo del hito.", dinero: false },
  { de: "Cliente", a: "Belo", texto: "Aprueba el entregable (o se aprueba solo a los 5 días hábiles).", dinero: false },
  { de: "Belo", a: "Aliado regulado", texto: "Envía la orden de pago con el reparto. Belo nunca recibe la plata.", dinero: false },
  { de: "Aliado regulado", a: "Equipo", texto: "Cada integrante cobra su parte directo por Bre\u2011B.", dinero: true },
];

function FlujoPoolMovil() {
  return (
    <div className="flujo-movil">
      <div className="flujo-leyenda">
        <span><i className="dinero" /> Dinero (solo pasa por el aliado)</span>
        <span><i /> Información e instrucciones (Belo)</span>
      </div>
      <ol>
        {PASOS_FLUJO.map((p, i) => (
          <li key={i} className={p.dinero ? "dinero" : ""}>
            <span className="num-circulo">{i + 1}</span>
            <div>
              <strong>{p.de} <span aria-hidden>→</span> {p.a}</strong>
              <small>{p.texto}</small>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Flujo del dinero de Project Pool: el dinero solo pasa por el aliado; Belo organiza y ordena los pagos. */
export function FlujoPool() {
  const movil = useEsMovil();
  const caja = (x: number, y: number, w: number, h: number, etiqueta: string, titulo: string, texto: string[], tono: "violeta" | "menta" | "blanco") => (
    <g className="red-nodo aparece">
      <rect x={x} y={y} width={w} height={h} rx={18} fill={tono === "violeta" ? "#efebff" : "#fff"} stroke={tono === "menta" ? "#0f9f74" : tono === "violeta" ? "#5b3df5" : "#e7e5f2"} strokeWidth={tono === "blanco" ? 1.5 : 2.5} />
      <rect x={x + 16} y={y + 14} width={etiqueta.length * 7.6 + 18} height={22} rx={11} fill={tono === "menta" ? "#e3f6ef" : "#efebff"} />
      <text x={x + 25} y={y + 29} style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.8, fill: tono === "menta" ? "#0f9f74" : "#5b3df5" }}>{etiqueta}</text>
      <text x={x + 16} y={y + 62} style={{ fontSize: 18, fontWeight: 800, fill: "#14122b" }}>{titulo}</text>
      {texto.map((l, i) => (
        <text key={i} x={x + 16} y={y + 86 + i * 19} style={{ fontSize: 13, fill: "#5b6075" }}>{l}</text>
      ))}
    </g>
  );
  const pill = (x: number, y: number, texto: string, menta: boolean) => (
    <g>
      <rect x={x - texto.length * 3.7 - 10} y={y - 13} width={texto.length * 7.4 + 20} height={26} rx={13} fill="#fff" stroke={menta ? "#0f9f74" : "#5b3df5"} strokeDasharray={menta ? undefined : "4 3"} />
      <text x={x} y={y + 5} textAnchor="middle" style={{ fontSize: 12, fontWeight: 800, fill: menta ? "#0f9f74" : "#5b3df5" }}>{texto}</text>
    </g>
  );
  if (movil) return <FlujoPoolMovil />;
  return (
    <svg className="flujo-pool" viewBox="0 0 1000 560" role="img" aria-label="Flujo del dinero en Project Pool">
      <defs>
        <marker id="fp-verde" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#0f9f74" /></marker>
        <marker id="fp-violeta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#5b3df5" /></marker>
      </defs>
      <line x1="24" y1="24" x2="60" y2="24" stroke="#0f9f74" strokeWidth="3" />
      <text x="70" y="29" style={{ fontSize: 13, fill: "#14122b" }}><tspan fontWeight="800">Dinero</tspan> (solo pasa por el aliado)</text>
      <line x1="24" y1="48" x2="60" y2="48" stroke="#5b3df5" strokeWidth="3" strokeDasharray="5 4" />
      <text x="70" y="53" style={{ fontSize: 13, fill: "#14122b" }}><tspan fontWeight="800">Información e instrucciones</tspan> (Belo)</text>

      <path d="M230 230 C 290 170, 330 140, 385 130" fill="none" stroke="#0f9f74" strokeWidth="3" markerEnd="url(#fp-verde)" className="flujo" strokeDasharray="10 4" />
      <path d="M385 170 C 320 200, 280 230, 240 262" fill="none" stroke="#7fd1b4" strokeWidth="2.5" markerEnd="url(#fp-verde)" />
      <path d="M615 130 C 680 140, 720 180, 770 228" fill="none" stroke="#0f9f74" strokeWidth="3" markerEnd="url(#fp-verde)" className="flujo" strokeDasharray="10 4" />
      <line x1="500" y1="218" x2="500" y2="372" stroke="#5b3df5" strokeWidth="2.5" strokeDasharray="6 5" markerEnd="url(#fp-violeta)" markerStart="url(#fp-violeta)" />
      <path d="M230 345 C 280 400, 320 430, 365 440" fill="none" stroke="#5b3df5" strokeWidth="2.5" strokeDasharray="6 5" markerEnd="url(#fp-violeta)" markerStart="url(#fp-violeta)" />
      <path d="M770 345 C 720 400, 680 430, 635 440" fill="none" stroke="#5b3df5" strokeWidth="2.5" strokeDasharray="6 5" markerEnd="url(#fp-violeta)" markerStart="url(#fp-violeta)" />

      {caja(385, 70, 230, 150, "ALIADO REGULADO", "Fiduciaria o SEDPE", ["Recibe y custodia los fondos del", "cliente y ejecuta cada pago", "instruido."], "menta")}
      {caja(20, 210, 210, 150, "CLIENTE", "Quien contrata", ["Fondea cada hito antes de que", "el equipo trabaje, aprueba", "entregables y paga la comisión."], "blanco")}
      {caja(770, 210, 210, 150, "EQUIPO DE FREELANCERS", "Líder + integrantes", ["El líder arma el equipo y el", "reparto. Cada uno cobra su", "parte directo por Bre-B."], "blanco")}
      {caja(365, 375, 270, 160, "BELO · PLATAFORMA", "Contrato, reparto e hitos", ["Registra el reparto, las fechas y", "las aprobaciones; envía cada orden", "de pago al aliado. Nunca recibe", "la plata."], "violeta")}

      {pill(285, 160, "2. Fondeo del hito", true)}
      {pill(300, 250, "Excedentes y rendimientos", true)}
      {pill(712, 160, "6. Cada uno cobra su parte", true)}
      {pill(580, 300, "5. Orden de pago · saldo", false)}
      {pill(262, 425, "Aprobar hitos", false)}
      {pill(738, 425, "1. Crear pool y reparto", false)}
    </svg>
  );
}

export function Proyectos() {
  const { usuario } = useSesion();
  const [todos, setTodos] = useState(false);
  const mios = useApi<ResumenPool[]>("/pools");
  const lista = useApi<ResumenPool[]>(todos || (mios.datos && !mios.datos.length) ? "/pools?todos=1" : null);
  const [nuevo, setNuevo] = useState(false);
  const [mostrar, setMostrar] = useState(6);
  const navegar = useNavigate();
  const pools = todos || (mios.datos && !mios.datos.length) ? lista.datos : mios.datos;

  return (
    <>
      <div className="cabecera-pagina fila-entre">
        <div>
          <span className="etiqueta">Project Pool · proyectos en común de freelancers</span>
          <h1>Cada hito fondeado, cada freelancer cobra directo<BotonAyuda /></h1>
          <p className="muted">El cliente fondea cada hito con un aliado regulado y cada integrante cobra su parte en su llave Bre-B. Belo pone la plataforma y cobra una comisión del 1,5 % al cliente, sin custodiar ni invertir la plata.</p>
        </div>
        {usuario && <button className="boton" onClick={() => setNuevo(true)}><Icono nombre="mas" tam={18} /> Nuevo pool</button>}
      </div>

      <details className="tarjeta plegable">
        <summary>Cómo se mueve la plata en un proyecto <small>5 pasos</small></summary>
        <FlujoPool />
      </details>

      <div className="seccion-titulo">
        <h2>{todos || (mios.datos && !mios.datos.length) ? "Proyectos en la plataforma" : "Tus proyectos"}</h2>
        {mios.datos && mios.datos.length > 0 && (
          <label className="interruptor"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Ver todos</label>
        )}
      </div>
      {(mios.error || lista.error) && <Aviso tipo="error">{mios.error ?? lista.error}</Aviso>}
      {!pools ? (
        <Cargando />
      ) : (
        <div className="pools-grid">
          {pools.slice(0, mostrar).map((p) => (
            <Link key={p.pool.id} to={`/proyectos/${p.pool.id}`} className="tarjeta pool-tarjeta">
              <div className="fila-entre">
                <span className={`pildora ${p.pool.estado === "cerrado" ? "gris" : "verde"}`}>{p.pool.estado === "cerrado" ? "Cerrado" : "Activo"}</span>
                {ROL[p.rol] && <span className="pildora">{ROL[p.rol]}</span>}
              </div>
              <h3 style={{ margin: "4px 0 0" }}>{p.pool.nombre}</h3>
              <small className="muted">{p.cliente.nombre} · líder {p.lider.nombre} · {p.integrantes} integrantes</small>
              <Progreso valor={p.hitosTotal ? (p.hitosPagados / p.hitosTotal) * 100 : 0} />
              <div className="pool-montos">
                <span>Presupuesto<b>{cop(p.pool.presupuestoCop)}</b></span>
                <span>Pagado<b>{cop(p.pagadoCop)}</b></span>
                <span>Hitos<b>{p.hitosPagados} de {p.hitosTotal}</b></span>
              </div>
            </Link>
          ))}
        </div>
      )}
      {pools && pools.length > mostrar && (
        <div className="ver-mas">
          <button className="boton secundario" onClick={() => setMostrar((n) => n + 12)}>Ver más proyectos ({pools.length - mostrar})</button>
        </div>
      )}
      {nuevo && <NuevoPool onCerrar={() => setNuevo(false)} onCreado={(d) => navegar(`/proyectos/${d.pool.id}`)} />}
    </>
  );
}

function NuevoPool({ onCerrar, onCreado }: { onCerrar: () => void; onCreado: (d: DetallePool) => void }) {
  const { usuario } = useSesion();
  const personas = useApi<Pagina<UsuarioPublico>>("/usuarios?tam=100");
  const soyEmpresa = usuario?.rol === "empresa";
  const empresas = personas.datos?.items.filter((u) => u.rol === "empresa") ?? [];
  const freelancers = personas.datos?.items.filter((u) => u.habilidades.length > 0 && u.verificado) ?? [];
  const [nombre, setNombre] = useState("Tienda online");
  const [descripcion, setDescripcion] = useState("");
  const [clienteId, setClienteId] = useState(soyEmpresa ? usuario!.id : "usr_212");
  const [liderId, setLiderId] = useState(soyEmpresa ? "usr_002" : usuario?.id ?? "");
  const [presupuesto, setPresupuesto] = useState("30000000");
  const [hitos, setHitos] = useState(3);
  const [equipo, setEquipo] = useState<{ usuarioId: string; rol: string; porcentaje: number; coordinacionPct: number }[]>([
    { usuarioId: soyEmpresa ? "usr_002" : usuario?.id ?? "", rol: "Diseño (líder)", porcentaje: 40, coordinacionPct: 5 },
    { usuarioId: "usr_004", rol: "Desarrollo", porcentaje: 60, coordinacionPct: 0 },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const suma = useMemo(() => equipo.reduce((s, i) => s + (Number(i.porcentaje) || 0), 0), [equipo]);
  const montoHito = Math.floor((Number(presupuesto) || 0) / hitos / 1000) * 1000;

  async function crear() {
    setEnviando(true);
    setError(null);
    const total = Number(presupuesto);
    try {
      const d = await api.post<DetallePool>("/pools", {
        nombre,
        descripcion,
        clienteId,
        liderId,
        presupuestoCop: total,
        duracionMeses: hitos,
        integrantes: equipo.map((i) => ({ ...i, porcentaje: Number(i.porcentaje) })),
        hitos: Array.from({ length: hitos }, (_, k) => ({
          titulo: `Hito ${k + 1}`,
          criterio: "Entregable aprobado por el cliente",
          montoCop: k === hitos - 1 ? total - montoHito * (hitos - 1) : montoHito,
        })),
      });
      onCreado(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setEnviando(false);
    }
  }

  return (
    <Modal titulo="Nuevo Project Pool" abierto onCerrar={onCerrar} ancho={680}>
      {!personas.datos ? (
        <Cargando />
      ) : (
        <div className="form">
          <label className="campo"><span>Proyecto</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} /></label>
          <label className="campo"><span>Descripción y entregables</span><textarea rows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={300} /></label>
          <div className="campos-dos">
            <label className="campo">
              <span>Cliente</span>
              <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} disabled={soyEmpresa}>
                {empresas.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
              </select>
            </label>
            <label className="campo">
              <span>Freelancer líder</span>
              <select value={liderId} onChange={(e) => { setLiderId(e.target.value); setEquipo((xs) => xs.map((x, k) => (k === 0 ? { ...x, usuarioId: e.target.value } : x))); }} disabled={!soyEmpresa}>
                {freelancers.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
              </select>
            </label>
          </div>
          <div className="campos-dos">
            <label className="campo"><span>Presupuesto (COP)</span><input type="number" min={1000000} step={500000} value={presupuesto} onChange={(e) => setPresupuesto(e.target.value)} /></label>
            <label className="campo"><span>Hitos (uno por mes)</span><input type="number" min={1} max={8} value={hitos} onChange={(e) => setHitos(Math.max(1, Math.min(8, Number(e.target.value) || 1)))} /></label>
          </div>
          <div className="campo">
            <span>Equipo y reparto (aceptado por todos antes de empezar)</span>
            {equipo.map((i, k) => (
              <div key={k} className="integrante-form">
                <select value={i.usuarioId} disabled={k === 0} onChange={(e) => setEquipo((xs) => xs.map((x, j) => (j === k ? { ...x, usuarioId: e.target.value } : x)))}>
                  {freelancers.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                </select>
                <input value={i.rol} onChange={(e) => setEquipo((xs) => xs.map((x, j) => (j === k ? { ...x, rol: e.target.value } : x)))} placeholder="Rol" />
                <input type="number" min={1} max={100} value={i.porcentaje} onChange={(e) => setEquipo((xs) => xs.map((x, j) => (j === k ? { ...x, porcentaje: Number(e.target.value) } : x)))} aria-label="Porcentaje" />
                {k > 0 ? <button className="boton secundario chico" onClick={() => setEquipo((xs) => xs.filter((_, j) => j !== k))}>Quitar</button> : <span className="muted chico">líder</span>}
              </div>
            ))}
            <div className="fila-entre">
              <button className="boton enlace chico" onClick={() => setEquipo((xs) => [...xs, { usuarioId: freelancers.find((u) => !xs.some((x) => x.usuarioId === u.id))?.id ?? "", rol: "Contenido", porcentaje: 0, coordinacionPct: 0 }])} disabled={equipo.length >= 8}>+ Agregar integrante</button>
              <span className={`suma-reparto ${suma === 100 ? "bien" : "mal"}`}>Reparto: {suma} %</span>
            </div>
          </div>
          <Aviso>Cada hito de {cop(montoHito)} se fondea con el aliado antes de empezar. Al aprobarlo, cada integrante cobra su parte directo y Belo cobra 1,5 % al cliente ({cop(Math.round(montoHito * 0.015))} por hito).</Aviso>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="acciones-form">
            <button className="boton secundario" onClick={onCerrar}>Cancelar</button>
            <button className="boton" disabled={enviando || suma !== 100 || nombre.trim().length < 3} onClick={crear}>{enviando ? "Creando…" : "Crear pool"}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
