import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, type DetalleGrupo, type MiembroVista, type UsuarioPublico } from "../api";
import { EJEMPLOS, ESTADO_CUOTA, PAISES, iniciales, usd, useApi, useEsMovil, useFlotar } from "../util";
import { Avatar, Aviso, BANDERAS, Modal, VERTICALES } from "./Basicos";
import { Icono, IconoSvg } from "./Icono";

/** Bandera redonda para dibujar dentro de un SVG grande. */
export function BanderaSvg({ pais, x, y, r }: { pais: string; x: number; y: number; r: number }) {
  const franjas = BANDERAS[pais] ?? ["#A0A4B5"];
  const vertical = VERTICALES.has(pais);
  const id = `bs-${pais}-${Math.round(x)}-${Math.round(y)}`;
  const d = r * 2;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        {franjas.map((c, i) =>
          vertical ? (
            <rect key={i} x={x - r + (d / franjas.length) * i} y={y - r} width={d / franjas.length + 0.5} height={d} fill={c} />
          ) : (
            <rect key={i} x={x - r} y={y - r + (d / franjas.length) * i} width={d} height={d / franjas.length + 0.5} fill={c} />
          ),
        )}
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke="#fff" strokeWidth={2} />
    </g>
  );
}

/** Mes en que le toca el pozo a un turno (el turno 1 cobra el mes en que empezó la cajita). */
function mesDelTurno(inicio: string | undefined, turno: number) {
  if (!inicio || !turno) return "";
  const d = new Date(inicio);
  d.setUTCMonth(d.getUTCMonth() + turno - 1);
  return d.toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
}

const TONO_PILDORA: Record<string, string> = { ok: "verde", alerta: "ambar", error: "rojo", info: "" };

/** Ficha de una persona del globo: su turno, si ya pagó la cuota de este mes y si ya recibió el pozo. */
function FichaPersona({ usuario, turno, vista, grupo, onCerrar }: { usuario: UsuarioPublico; turno: number; vista?: MiembroVista; grupo?: DetalleGrupo["grupo"]; onCerrar: () => void }) {
  const mes = mesDelTurno(grupo?.inicio, turno);
  const estado = vista?.cuota ? ESTADO_CUOTA[vista.cuota.estado] : null;
  const pozo = !vista ? "…" : vista.esReceptor ? "Lo recibe este mes" : vista.recibio ? "Ya lo recibió" : turno ? `Lo recibe en ${mes.split(" ")[0]}` : "Turno por sortear";
  return (
    <div className="ficha-persona" key={usuario.id} role="region" aria-label={`Ficha de ${usuario.nombre}`}>
      <div className="ficha-cabeza">
        <Avatar usuario={usuario} tam={46} />
        <div>
          <strong>{usuario.nombre}{vista?.esLider ? " · líder" : ""}</strong>
          <small>{usuario.ciudad ? `${usuario.ciudad} · ` : ""}{PAISES[usuario.pais]?.nombre ?? ""}{vista ? ` · aporta en ${vista.miembro.moneda}` : ""}</small>
        </div>
        <button className="boton-icono" onClick={onCerrar} aria-label="Cerrar la ficha"><Icono nombre="cerrar" tam={18} /></button>
      </div>
      <div className="ficha-datos">
        <div>
          <span className="et">Turno</span>
          <strong>{turno ? `${turno} de ${grupo?.personas ?? "…"}` : "Por sortear"}</strong>
          {mes && <small>{mes}</small>}
        </div>
        <div>
          <span className="et">Cuota de este mes</span>
          {estado ? <span className={`pildora ${TONO_PILDORA[estado.tono]}`}>{estado.texto}</span> : <strong>{vista ? "Sin cuota aún" : "…"}</strong>}
          {vista?.cuota && <small>{usd(vista.cuota.montoUsd + vista.cuota.reservaUsd)} con la reserva</small>}
        </div>
        <div>
          <span className="et">El pozo</span>
          <strong>{pozo}</strong>
          {vista?.esReceptor && grupo && <small>{usd(grupo.cuotaUsd * grupo.personas)}</small>}
        </div>
      </div>
    </div>
  );
}

/** Vista 1: los freelancers de la cajita conectados desde sus países alrededor del globo. Al tocar a alguien se ve su ficha. */
export function Globo({ miembros, grupoId }: { miembros: { usuario: UsuarioPublico; turno: number }[]; grupoId?: string }) {
  const W = 440;
  const H = 400;
  const CX = W / 2;
  const CY = H / 2;
  const R = 118;
  const lista = miembros.slice(0, 8);
  const mov = useFlotar(lista.length, 5);
  const paso = 360 / Math.max(lista.length, 1);
  const [sel, setSel] = useState<string | null>(null);
  const det = useApi<DetalleGrupo>(grupoId ? `/grupos/${grupoId}` : null);
  const elegido = lista.find((m) => m.usuario.id === sel);
  const elegir = (id: string) => setSel((s) => (s === id ? null : id));
  return (
    <div className="globo-interactivo">
      <svg className="globo" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Integrantes de la cajita en sus países: toca a una persona para ver su turno">
        <defs>
          <radialGradient id="esfera" cx="40%" cy="35%">
            <stop offset="0" stopColor="#e6e0ff" />
            <stop offset="0.7" stopColor="#c9bdff" />
            <stop offset="1" stopColor="#b3a3ff" />
          </radialGradient>
          <linearGradient id="rayo-centro" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8f6bff" />
            <stop offset="1" stopColor="#4f7bff" />
          </linearGradient>
        </defs>
        <circle cx={CX} cy={CY} r={R + 34} fill="#efebff" opacity="0.7" className="respira" style={{ transformOrigin: `${CX}px ${CY}px` }} />
        <g className="globo-orbita">
          <ellipse cx={CX} cy={CY} rx={R + 70} ry={R - 10} fill="none" stroke="#c9bdff" strokeWidth="1.4" transform={`rotate(-18 ${CX} ${CY})`} />
        </g>
        <g className="globo-orbita inversa">
          <ellipse cx={CX} cy={CY} rx={R + 62} ry={R - 30} fill="none" stroke="#d9d0ff" strokeWidth="1.2" strokeDasharray="5 7" transform={`rotate(24 ${CX} ${CY})`} />
        </g>
        <circle cx={CX} cy={CY} r={R} fill="url(#esfera)" opacity="0.55" />
        {[R, R * 0.66, R * 0.33].map((rx) => (
          <ellipse key={rx} cx={CX} cy={CY} rx={rx} ry={R} fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.2" />
        ))}
        {[-0.55, 0, 0.55].map((k) => (
          <ellipse key={k} cx={CX} cy={CY + k * R} rx={Math.sqrt(1 - k * k) * R} ry={R * 0.16} fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.2" />
        ))}
        <circle cx={CX} cy={CY} r={R} fill="none" stroke="#fff" strokeWidth="1.5" />
        {lista.map((m, i) => {
          const a = ((-90 + i * paso) * Math.PI) / 180;
          const x = CX + (R + 62) * Math.cos(a) + (mov[i]?.dx ?? 0);
          const y = CY + (R + 50) * Math.sin(a) + (mov[i]?.dy ?? 0);
          const px = CX + R * 0.78 * Math.cos(a);
          const py = CY + R * 0.78 * Math.sin(a);
          const activa = sel === m.usuario.id;
          return (
            <g
              key={m.usuario.id}
              className={"red-nodo aparece globo-persona" + (activa ? " activa" : sel ? " atenuada" : "")}
              style={{ animationDelay: `${0.1 + i * 0.08}s` }}
              role="button"
              tabIndex={0}
              aria-pressed={activa}
              aria-label={`${m.usuario.nombre}${m.turno ? `, turno ${m.turno}` : ""}`}
              onClick={() => elegir(m.usuario.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  elegir(m.usuario.id);
                }
              }}
            >
              <line x1={x} y1={y} x2={px} y2={py} stroke={activa ? "#5b3df5" : "#8f6bff"} strokeWidth={activa ? 2.6 : 1.6} strokeDasharray={activa ? undefined : "4 5"} className={activa ? undefined : "flujo"} />
              <circle cx={px} cy={py} r={9} fill="none" stroke="#8f6bff" strokeWidth="1.5" className="onda" style={{ animationDelay: `${i * 0.3}s` }} />
              <circle cx={px} cy={py} r={6} fill="#fff" stroke="#5b3df5" strokeWidth="2.5" />
              {activa && <circle cx={x} cy={y} r={35} fill="none" stroke="#5b3df5" strokeWidth="2.5" strokeDasharray="5 4" className="gira" style={{ transformOrigin: `${x}px ${y}px` }} />}
              <circle cx={x} cy={y} r={30} fill="transparent" />
              <circle cx={x} cy={y} r={27} fill={m.usuario.color} stroke="#fff" strokeWidth="3" />
              <text x={x} y={y + 6} textAnchor="middle" className="globo-iniciales" style={{ fontSize: 16 }}>{iniciales(m.usuario.nombre)}</text>
              <BanderaSvg pais={m.usuario.pais} x={x + 19} y={y + 19} r={9} />
              {m.turno > 0 && (
                <g>
                  <circle cx={x - 20} cy={y - 20} r={10} fill={activa ? "#5b3df5" : "#fff"} stroke="#5b3df5" strokeWidth="1.5" />
                  <text x={x - 20} y={y - 16} textAnchor="middle" style={{ fontSize: 11, fontWeight: 800, fill: activa ? "#fff" : "#5b3df5" }}>{m.turno}</text>
                </g>
              )}
            </g>
          );
        })}
        <circle cx={CX} cy={CY} r={36} fill="url(#rayo-centro)" />
        <circle cx={CX} cy={CY} r={36} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" />
        <IconoSvg nombre="rayo" x={CX} y={CY} tam={34} color="#ffffff" />
      </svg>
      {elegido ? (
        <FichaPersona
          usuario={elegido.usuario}
          turno={elegido.turno}
          vista={det.datos?.miembros.find((v) => v.usuario.id === elegido.usuario.id)}
          grupo={det.datos?.grupo}
          onCerrar={() => setSel(null)}
        />
      ) : (
        <p className="globo-pista"><Icono nombre="usuario" tam={15} /> Toca a una persona para ver su turno y si ya pagó este mes</p>
      )}
    </div>
  );
}
/** Vista 2: orden de turnos, visible para todos. El pozo en el centro y cada miembro con su número de turno. */
export function RedTurnos({ miembros, periodo, pozoUsd, cuotaUsd, receptor, grupo }: { miembros: MiembroVista[]; periodo: number; pozoUsd: number; cuotaUsd: number; receptor?: UsuarioPublico; grupo?: DetalleGrupo["grupo"] }) {
  const [sel, setSel] = useState<string | null>(null);
  const elegir = (id: string) => setSel((x) => (x === id ? null : id));
  const elegido = miembros.find((m) => m.usuario.id === sel);
  // En el celular la red es más alta que ancha y los círculos un poco más chicos: el texto se lee.
  const movil = useEsMovil();
  const s = movil ? 0.78 : 1;
  const W = movil ? 420 : 760;
  const H = movil ? 560 : 580;
  const CX = W / 2;
  const CY = H / 2;
  const RP = movil ? 68 : 118;
  const OX = movil ? 168 : 250;
  const OY = movil ? 200 : 218;
  const n = Math.max(miembros.length, 1);
  const mov = useFlotar(n, 3);
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: CX + OX * Math.cos(a) + (mov[i]?.dx ?? 0), y: CY + OY * Math.sin(a) + (mov[i]?.dy ?? 0), a };
  };
  const ordenados = [...miembros].sort((a, b) => (a.miembro.turno || 99) - (b.miembro.turno || 99));
  // Al tocar a alguien, su ficha sale debajo de la red: se desplaza hasta ella para que no quede fuera de la pantalla.
  const fichaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sel) fichaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [sel]);
  return (
    <div className="turnos-interactivo">
    <p className="globo-pista destacada"><Icono nombre="usuario" tam={15} /> Toca a una persona para ver su turno, si ya pagó este mes y cuándo recibe el pozo</p>
    <svg className="red-turnos" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Orden de turnos: pozo del mes ${periodo}. Toca a una persona para ver su ficha`}>
      <defs>
        <marker id="flecha-gris" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#a7abbd" />
        </marker>
        <marker id="flecha-ambar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#a16207" />
        </marker>
        <marker id="flecha-verde" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#0f9f74" />
        </marker>
      </defs>
      <ellipse cx={CX} cy={CY} rx={OX} ry={OY} fill="none" stroke="#e7e5f2" strokeDasharray="3 9" strokeWidth="1.5" />
      {ordenados.map((m, i) => {
        const p = pos(i);
        const ux = Math.cos(p.a);
        const uy = Math.sin(p.a);
        const cubierta = !!m.cuota && ["cubierta_reserva", "cubierta_grupo", "descontada"].includes(m.cuota.estado);
        if (m.esReceptor) {
          return (
            <g key={`l-${m.miembro.id}`}>
              <line x1={CX + ux * (RP + 36 * s)} y1={CY + uy * (RP + 36 * s)} x2={p.x - ux * 52 * s} y2={p.y - uy * 52 * s} stroke="#0f9f74" strokeWidth="5" markerEnd="url(#flecha-verde)" />
              <line className="flujo" x1={CX + ux * (RP + 36 * s)} y1={CY + uy * (RP + 36 * s)} x2={p.x - ux * 56 * s} y2={p.y - uy * 56 * s} stroke="#fff" strokeWidth="2" strokeDasharray="4 14" strokeLinecap="round" />
            </g>
          );
        }
        return (
          <line
            key={`l-${m.miembro.id}`}
            x1={p.x - ux * 46 * s}
            y1={p.y - uy * 46 * s}
            x2={CX + ux * (RP + 34 * s)}
            y2={CY + uy * (RP + 34 * s)}
            stroke={cubierta ? "#a16207" : "#a7abbd"}
            strokeWidth={cubierta ? 2.4 : 2}
            strokeDasharray={cubierta ? "6 6" : undefined}
            markerEnd={cubierta ? "url(#flecha-ambar)" : "url(#flecha-gris)"}
          />
        );
      })}
      <circle cx={CX} cy={CY} r={RP + 30 * s} fill="#efebff" className="respira" style={{ transformOrigin: `${CX}px ${CY}px` }} />
      <circle cx={CX} cy={CY} r={RP} fill="#fff" stroke="#5b3df5" strokeWidth="4" />
      <text x={CX} y={CY - 36 * s} textAnchor="middle" className="pozo-et" style={movil ? { fontSize: 11 } : undefined}>Pozo del mes {periodo}</text>
      <text x={CX} y={CY + 6 * s} textAnchor="middle" className="pozo-monto" style={movil ? { fontSize: 25 } : undefined}>{usd(pozoUsd)}</text>
      <text x={CX} y={CY + 30 * s} textAnchor="middle" className="pozo-sub" style={movil ? { fontSize: 10.5 } : undefined}>{n} cuotas de {usd(cuotaUsd)}</text>
      {receptor && <text x={CX} y={CY + 54 * s} textAnchor="middle" className="pozo-recibe" style={movil ? { fontSize: 12.5 } : undefined}>recibe {receptor.nombre.split(" ")[0]}</text>}
      {ordenados.map((m, i) => {
        const p = pos(i);
        const cubierta = !!m.cuota && ["cubierta_reserva", "cubierta_grupo", "descontada"].includes(m.cuota.estado);
        const borde = m.esReceptor ? "#0f9f74" : cubierta ? "#a16207" : m.esLider ? "#5b3df5" : "#e7e5f2";
        const arriba = p.y < CY + 10;
        const activa = sel === m.usuario.id;
        return (
          <g
            key={m.miembro.id}
            className={"red-nodo aparece globo-persona" + (activa ? " activa" : sel ? " atenuada" : "")}
            style={{ animationDelay: `${0.15 + i * 0.07}s` }}
            role="button"
            tabIndex={0}
            aria-pressed={activa}
            aria-label={`${m.usuario.nombre}, turno ${m.miembro.turno || "por sortear"}`}
            onClick={() => elegir(m.usuario.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                elegir(m.usuario.id);
              }
            }}
          >
            {activa && <circle cx={p.x} cy={p.y} r={52 * s} fill="none" stroke="#5b3df5" strokeWidth="2.5" strokeDasharray="6 5" className="gira" style={{ transformOrigin: `${p.x}px ${p.y}px` }} />}
            {m.esReceptor && <circle cx={p.x} cy={p.y} r={44 * s} fill="none" stroke="#0f9f74" strokeWidth="2" className="onda" />}
            <circle cx={p.x} cy={p.y} r={44 * s} fill="#fff" stroke={borde} strokeWidth={borde === "#e7e5f2" ? 2 : 4} />
            <circle cx={p.x} cy={p.y} r={34 * s} fill={m.usuario.color} opacity="0.16" />
            <text x={p.x} y={p.y + 6 * s} textAnchor="middle" className="turno-iniciales" fill={m.usuario.color} style={movil ? { fontSize: 15 } : undefined}>{iniciales(m.usuario.nombre)}</text>
            {m.recibio && !m.esReceptor ? (
              <g>
                <circle cx={p.x - 34 * s} cy={p.y - 34 * s} r={12} fill="#0f9f74" stroke="#fff" strokeWidth="2" />
                <path d={`M${p.x - 34 * s - 6} ${p.y - 34 * s} l4 4 l7 -8`} stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <circle cx={p.x - 34 * s} cy={p.y - 34 * s} r={12} fill={m.esReceptor ? "#0f9f74" : "#5b3df5"} stroke="#fff" strokeWidth="2" />
                <text x={p.x - 34 * s} y={p.y - 34 * s + 4} textAnchor="middle" className="turno-num">{m.miembro.turno || "?"}</text>
              </g>
            )}
            <BanderaSvg pais={m.usuario.pais} x={p.x + 32 * s} y={p.y + 30 * s} r={10} />
            <text x={p.x} y={arriba ? p.y - 54 * s : p.y + 68 * s} textAnchor="middle" className="turno-nombre">
              {m.usuario.nombre.split(" ")[0]}{m.esLider ? " · líder" : ""}
            </text>
          </g>
        );
      })}
    </svg>
    <div ref={fichaRef} className="ficha-ancla">
      {elegido && <FichaPersona usuario={elegido.usuario} turno={elegido.miembro.turno} vista={elegido} grupo={grupo} onCerrar={() => setSel(null)} />}
    </div>
    </div>
  );
}

/** Anillo del puntaje (0 a 100). */
export function Anillo({ valor, tam = 150, color = "#0f9f74" }: { valor: number; tam?: number; color?: string }) {
  const r = tam / 2 - 12;
  const c = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), 80);
    return () => clearTimeout(t);
  }, [valor]);
  return (
    <svg className="anillo" width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} role="img" aria-label={`Puntaje ${valor} de 100`}>
      <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="#e7e5f2" strokeWidth="14" />
      <circle
        cx={tam / 2}
        cy={tam / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={`${(c * v) / 100} ${c}`}
        transform={`rotate(-90 ${tam / 2} ${tam / 2})`}
        style={{ transition: "stroke-dasharray 1.1s cubic-bezier(0.2, 0.8, 0.2, 1)" }}
      />
      <text x={tam / 2} y={tam / 2 + 12} textAnchor="middle" className="anillo-num">{valor}</text>
    </svg>
  );
}

/** Confirmación con la huella: cada cuota la aprueba la persona, nada se debita solo. */
export function HuellaModal({ titulo, detalle, onConfirmar, onCerrar }: { titulo: string; detalle: ReactNode; onConfirmar: () => Promise<void>; onCerrar: () => void }) {
  const [estado, setEstado] = useState<"espera" | "leyendo" | "lista">("espera");
  const [error, setError] = useState<string | null>(null);
  async function leer() {
    if (estado !== "espera") return;
    setEstado("leyendo");
    setError(null);
    await new Promise((r) => setTimeout(r, 750));
    try {
      await onConfirmar();
      setEstado("lista");
      setTimeout(onCerrar, 700);
    } catch (e) {
      setEstado("espera");
      setError(e instanceof Error ? e.message : "No se pudo confirmar.");
    }
  }
  return (
    <Modal titulo={titulo} abierto onCerrar={onCerrar} ancho={420}>
      <div className="huella-modal">
        {detalle}
        <button className={`huella-boton ${estado}`} onClick={leer} aria-label="Confirmar con la huella">
          <Icono nombre={estado === "lista" ? "check" : "huella"} tam={44} />
        </button>
        <strong>{estado === "espera" ? "Toca para confirmar con tu huella" : estado === "leyendo" ? "Leyendo tu huella…" : "¡Confirmado!"}</strong>
        <small className="muted">Nada se debita solo: este pago lo apruebas tú.</small>
        {error && <Aviso tipo="error">{error}</Aviso>}
      </div>
    </Modal>
  );
}

interface Senal {
  id: string;
  titulo: string;
  explicacion: string;
  cita: string;
}
interface Resultado {
  riesgo: "alto" | "medio" | "bajo";
  titulo: string;
  resumen: string;
  senales: Senal[];
  recomendaciones: string[];
  pasos: { titulo: string; detalle: string }[];
  motor: "reglas" | "ia";
}

/** Verificador de juntas y mensajes con IA (vista 6). El mensaje no se guarda. */
export function Verificador({ compacto }: { compacto?: boolean }) {
  const [texto, setTexto] = useState("");
  const [r, setR] = useState<Resultado | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function verificar() {
    setCargando(true);
    setError(null);
    try {
      setR(await api.post<Resultado>("/seguridad/verificar", { texto }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setCargando(false);
    }
  }
  const formulario = (
    <section className={compacto ? "" : "tarjeta"}>
      <label className="campo">
        <span>Mensaje recibido</span>
        <textarea rows={compacto ? 4 : 5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pega aquí la invitación o el mensaje que te llegó" maxLength={4000} />
      </label>
      <div className="chips-prueba" style={{ margin: "10px 0" }}>
        <span>Probá con:</span>
        <button onClick={() => setTexto(EJEMPLOS.falso_lider)}>Falso líder</button>
        <button onClick={() => setTexto(EJEMPLOS.promesa_ganancia)}>Promesa de ganancia</button>
        <button onClick={() => setTexto(EJEMPLOS.invitacion_real)}>Invitación real</button>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <button className="boton ancho" disabled={texto.trim().length < 5 || cargando} onClick={verificar}>
        {cargando ? "Analizando…" : "Verificar mensaje"}
      </button>
    </section>
  );
  const resultado = r && (
    <div>
      <div className={`semaforo ${r.riesgo}`}>
        <h3><i /> {r.titulo}</h3>
        <div>{r.resumen}</div>
      </div>
      <section className={compacto ? "" : "tarjeta"}>
        {r.senales.length > 0 && (
          <>
            <h3>Señales que encontramos</h3>
            {r.senales.map((s) => (
              <div key={s.id} className="senal">
                <strong>{s.titulo}</strong>
                <p>{s.explicacion}</p>
                {s.cita && <em>“{s.cita}”</em>}
              </div>
            ))}
          </>
        )}
        <h3>Qué te recomendamos</h3>
        <ul className="lista-puntos">{r.recomendaciones.map((x) => <li key={x}>{x}</li>)}</ul>
        <h3 style={{ marginTop: 14 }}>¿Y ahora qué hago?</h3>
        <p className="muted chico">La seguridad no te frena: te damos caminos seguros para seguir.</p>
        <ol className="pasos-lista">
          {r.pasos.map((p, i) => (
            <li key={p.titulo}>
              <span className="num-circulo">{i + 1}</span>
              <div><strong>{p.titulo}</strong><small>{p.detalle}</small></div>
            </li>
          ))}
        </ol>
        <p className="muted chico" style={{ marginTop: 10 }}>
          {r.motor === "ia" ? "Análisis con IA y reglas de detección." : "Análisis con reglas de detección."} Es una guía, no una garantía. El mensaje no se guarda.
        </p>
      </section>
    </div>
  );
  if (compacto) return <div className="form">{formulario}{resultado}</div>;
  return (
    <div className="verificador-grid">
      {formulario}
      {resultado ?? (
        <section className="tarjeta resaltada">
          <h3>Así funciona</h3>
          <p className="muted">Pega la invitación o el mensaje que te llegó y te decimos si es de fiar antes de pagar una cuota: buscamos pagos por fuera, urgencia, capturas, promesas de ganancia, cobros para entrar y links que no son de VOLTI.</p>
        </section>
      )}
    </div>
  );
}

/** Botón flotante «¿Te invitaron a una cajita? La reviso por vos». */
export function BotonVerificar() {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const abrir = () => setAbierto(true);
    window.addEventListener("volti:verificar", abrir);
    return () => window.removeEventListener("volti:verificar", abrir);
  }, []);
  return (
    <>
      <div className="flotante-verificar" data-guia="verificar">
        <span className="burbuja-ayuda">¿Te invitaron a una cajita? La reviso por vos</span>
        <button onClick={() => setAbierto(true)} aria-label="Verificar un mensaje o invitación">
          <Icono nombre="verificar" tam={26} />
          <span className="flotante-texto">Verificar una invitación</span>
        </button>
      </div>
      {abierto && (
        <Modal titulo="Verificador de juntas y mensajes" abierto onCerrar={() => setAbierto(false)} ancho={620}>
          <Verificador compacto />
        </Modal>
      )}
    </>
  );
}

/** Abre el verificador desde cualquier botón («Verificar» en el inicio). */
export const abrirVerificador = () => window.dispatchEvent(new Event("volti:verificar"));
