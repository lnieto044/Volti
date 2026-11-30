import { Link } from "react-router-dom";
import { type DetalleGrupo, type ResumenGrupo } from "../api";
import { Avatar, Aviso, Bandera, Cargando } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { PAISES, usd, useApi, useEsMovil } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

export function Familia() {
  const movil = useEsMovil();
  const grupos = useApi<ResumenGrupo[]>("/grupos");
  const familiar = grupos.datos?.find((g) => g.grupo.tipo === "familia" && g.grupo.estado !== "cerrada");
  const det = useApi<DetalleGrupo>(familiar ? `/grupos/${familiar.grupo.id}` : null);

  if (grupos.error) return <Aviso tipo="error">{grupos.error}</Aviso>;
  if (!grupos.datos) return <Cargando />;
  const g = det.datos?.grupo;
  const desde = det.datos?.miembros.find((m) => m.usuario.pais === "es") ?? det.datos?.miembros.find((m) => m.usuario.id !== g?.liderId);
  const nombreFamiliar = desde?.usuario.nombre ?? "Mateo Quispe";
  const paisFamiliar = desde?.usuario.pais ?? "es";
  const cuota = g?.cuotaUsd ?? 20;
  const enMonedaFamiliar = (cuota * (PAISES[paisFamiliar]?.cotizacion ?? 1)).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const simbolo = PAISES[paisFamiliar]?.simbolo ?? "US$";
  const faltan = g ? g.personas - (det.datos?.miembrosCount ?? 0) : 0;

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">VOLTI · Refuerzo de la diáspora · Hoja de ruta</span>
        <h1>Cajita familiar entre países<BotonAyuda /></h1>
        <p className="muted">
          Segundo caso de uso: {g ? `la familia ahorra en la cajita «${g.nombre}» desde ${det.datos?.paises.length ?? 4} países` : "la familia ahorra junta desde varios países"}. Un familiar en el exterior puede cubrir la cuota de otro como regalo.
        </p>
      </div>

      <section className="tarjeta">
        <h3>{nombreFamiliar.split(" ")[0]}, desde {PAISES[paisFamiliar]?.nombre ?? "el exterior"}, cubre la cuota de su mamá</h3>
        {movil ? (
        <svg className="familia-diagrama" viewBox="0 0 420 560" role="img" aria-label="Un familiar en el exterior cubre la cuota de Rosa">
          <defs>
            <marker id="flecha-fam-m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#7b8196" />
            </marker>
            <marker id="flecha-verde-fam-m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#0f9f74" />
            </marker>
          </defs>
          <g className="red-nodo aparece">
            <rect x="20" y="12" width="380" height="84" rx="22" fill="#fff" stroke="#e0679a" strokeWidth="3" />
            <circle cx="70" cy="54" r="24" fill="#fde7f0" />
            <text x="70" y="62" textAnchor="middle" style={{ fontSize: 22, fontWeight: 800, fill: "#e0679a" }}>{nombreFamiliar[0]}</text>
            <text x="108" y="48" style={{ fontSize: 19, fontWeight: 800, fill: "#14122b" }}>{nombreFamiliar}</text>
            <text x="108" y="76" style={{ fontSize: 17, fontWeight: 800, fill: "#e0679a" }}>{enMonedaFamiliar} {simbolo} · {PAISES[paisFamiliar]?.nombre}</text>
          </g>
          <line x1="210" y1="98" x2="210" y2="150" stroke="#e8a3c2" strokeWidth="3" markerEnd="url(#flecha-fam-m)" className="flujo" strokeDasharray="8 6" />
          <circle cx="210" cy="262" r="108" fill="#efebff" className="respira" style={{ transformOrigin: "210px 262px" }} />
          <circle cx="210" cy="262" r="92" fill="#fff" stroke="#5b3df5" strokeWidth="12" />
          <text x="210" y="228" textAnchor="middle" style={{ fontSize: 17, fontWeight: 700, fill: "#5b6075" }}>Cuota de Rosa</text>
          <text x="210" y="272" textAnchor="middle" style={{ fontSize: 42, fontWeight: 800, fill: "#14122b" }}>100%</text>
          <text x="210" y="302" textAnchor="middle" style={{ fontSize: 16, fill: "#5b6075" }}>{usd(cuota)} de {usd(cuota)}</text>
          <line x1="210" y1="372" x2="210" y2="440" stroke="#0f9f74" strokeWidth="4" markerEnd="url(#flecha-verde-fam-m)" />
          <text x="222" y="412" style={{ fontSize: 15, fill: "#5b6075" }}>pago directo</text>
          <g className="red-nodo aparece" style={{ animationDelay: "0.3s" }}>
            <rect x="60" y="452" width="300" height="88" rx="22" fill="#fff" stroke="#0f9f74" strokeWidth="3" />
            <text x="210" y="490" textAnchor="middle" style={{ fontSize: 19, fontWeight: 800, fill: "#14122b" }}>Pozo de la cajita</text>
            <text x="210" y="518" textAnchor="middle" style={{ fontSize: 16, fill: "#5b6075" }}>a nombre de Rosa</text>
          </g>
        </svg>
        ) : (
        <svg className="familia-diagrama" viewBox="0 0 900 420" role="img" aria-label="Un familiar en el exterior cubre la cuota de Rosa">
          <defs>
            <marker id="flecha-fam" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#7b8196" />
            </marker>
            <marker id="flecha-verde-fam" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#0f9f74" />
            </marker>
          </defs>
          <g className="red-nodo aparece">
            <rect x="30" y="50" width="270" height="74" rx="22" fill="#fff" stroke="#e0679a" strokeWidth="3" />
            <circle cx="76" cy="87" r="20" fill="#fde7f0" />
            <text x="76" y="94" textAnchor="middle" style={{ fontSize: 19, fontWeight: 800, fill: "#e0679a" }}>{nombreFamiliar[0]}</text>
            <text x="108" y="82" style={{ fontSize: 17, fontWeight: 800, fill: "#14122b" }}>{nombreFamiliar} · {PAISES[paisFamiliar]?.nombre}</text>
            <text x="108" y="106" style={{ fontSize: 15, fontWeight: 800, fill: "#e0679a" }}>{enMonedaFamiliar} {simbolo}</text>
          </g>
          <path d="M300 88 C 380 90, 360 230, 400 250" fill="none" stroke="#e8a3c2" strokeWidth="3" markerEnd="url(#flecha-fam)" className="flujo" strokeDasharray="8 6" />
          <circle cx="490" cy="255" r="112" fill="#efebff" className="respira" style={{ transformOrigin: "490px 255px" }} />
          <circle cx="490" cy="255" r="96" fill="#fff" stroke="#5b3df5" strokeWidth="12" />
          <text x="490" y="222" textAnchor="middle" style={{ fontSize: 15, fontWeight: 700, fill: "#5b6075" }}>Cuota de Rosa</text>
          <text x="490" y="264" textAnchor="middle" style={{ fontSize: 40, fontWeight: 800, fill: "#14122b" }}>100%</text>
          <text x="490" y="290" textAnchor="middle" style={{ fontSize: 14, fill: "#5b6075" }}>{usd(cuota)}</text>
          <text x="490" y="310" textAnchor="middle" style={{ fontSize: 14, fill: "#5b6075" }}>de {usd(cuota)}</text>
          <line x1="602" y1="255" x2="680" y2="255" stroke="#0f9f74" strokeWidth="4" markerEnd="url(#flecha-verde-fam)" />
          <text x="640" y="238" textAnchor="middle" style={{ fontSize: 13, fill: "#5b6075" }}>pago directo</text>
          <g className="red-nodo aparece" style={{ animationDelay: "0.3s" }}>
            <rect x="690" y="215" width="190" height="80" rx="20" fill="#fff" stroke="#0f9f74" strokeWidth="3" />
            <text x="710" y="250" style={{ fontSize: 17, fontWeight: 800, fill: "#14122b" }}>Pozo de la cajita</text>
            <text x="710" y="275" style={{ fontSize: 14, fill: "#5b6075" }}>a nombre de Rosa</text>
          </g>
        </svg>
        )}
      </section>

      <div className="dos-tarjetas">
        <section className="tarjeta">
          <div className="fila-entre"><h3>Cubrir una cuota</h3><span className="pildora verde">Sin interés</span></div>
          <ul className="lista-puntos">
            <li>{nombreFamiliar.split(" ")[0]} paga en {PAISES[paisFamiliar]?.moneda === "EUR" ? "euros" : "su moneda"} desde Belo; entra al pozo a nombre de su mamá, Rosa.</li>
            <li>Es un regalo: no genera deuda ni cambia el orden de turnos.</li>
            <li>El familiar ve el comprobante y el avance de la cajita.</li>
            <li>Rosa conserva su historial de cumplimiento.</li>
          </ul>
        </section>
        <section className="tarjeta">
          <div className="fila-entre"><h3>Adelantar un turno</h3><span className="pildora ambar">Fuera del alcance</span></div>
          <ul className="lista-puntos">
            <li>Si alguien pone plata para que otro cobre antes y después se la devuelvan, es un préstamo.</li>
            <li>Con intereses o comisión, es crédito regulado en los 7 países.</li>
            <li>Los «préstamos blandos internos» quedan para una etapa con Belo y el regulador de cada país.</li>
          </ul>
          <div className="diaspora">
            {["es", "us", "cl", "ar"].map((p) => <Bandera key={p} pais={p} tam={20} />)}
            <span>Diáspora que podría sumar</span>
          </div>
        </section>
      </div>

      {det.datos && g && (
        <section className="tarjeta resaltada" style={{ marginTop: 18 }}>
          <div className="fila-entre">
            <div>
              <span className="etiqueta">Cajita «{g.nombre}»</span>
              <h3>{g.estado === "invitando" ? `Faltan ${faltan} para empezar` : `Turno ${g.turnoActual} de ${g.personas}`}</h3>
            </div>
            <span className="pildora">{usd(g.cuotaUsd)} + {g.reservaPct} % de reserva</span>
          </div>
          <ul className="lista">
            {det.datos.miembros.map((m) => (
              <li key={m.miembro.id}>
                <Avatar usuario={m.usuario} tam={34} />
                <div className="lista-texto"><strong>{m.usuario.nombre}{m.esLider ? " · líder" : ""}</strong><small>{m.usuario.ciudad} · aporta en {PAISES[m.usuario.pais]?.moneda ?? "USD"}</small></div>
                <span className="pildora verde">{g.estado === "invitando" ? "Lista" : m.miembro.turno ? `Turno ${m.miembro.turno}` : "Activa"}</span>
              </li>
            ))}
            {g.estado === "invitando" && (
              <li>
                <span className="icono-mov"><Icono nombre="usuario" tam={16} /></span>
                <div className="lista-texto"><strong>Rosa (mamá)</strong><small>Invitación por link · no necesita banco</small></div>
                <span className="pildora gris">Pendiente</span>
              </li>
            )}
          </ul>
          {g.estado === "invitando" && (
            <div className="botones" style={{ marginTop: 12 }}>
              <Link className="boton" to="/chat"><Icono nombre="chat" tam={18} /> Invitar a Rosa por chat</Link>
              <Link className="boton secundario" to={`/unirse-cajita/${g.codigo}`}>Ver lo que recibe Rosa</Link>
            </div>
          )}
        </section>
      )}
      <div className="aviso-hoja" style={{ marginTop: 18 }}>
        <strong>Hoja de ruta.</strong> Cubrir una cuota como regalo es posible sin intereses. Adelantar un turno a cambio de devolución sería un préstamo y requiere licencia: solo se haría con Belo y el regulador de cada país.
      </div>
    </>
  );
}
