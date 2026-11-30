import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, type DetalleGrupo, type PerfilLider, type ResumenGrupo } from "../api";
import { Aviso, Cargando } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Anillo } from "../componentes/Social";
import { useSesion } from "../sesion";
import { calcularGrupo, fecha, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const METAS = ["Equipo de trabajo", "Fondo de emergencia", "Equipo de trabajo o fondo de emergencia", "Estudios", "Viaje", "Vivienda", "Gastos de la familia"];
const RESULTADO: Record<string, [string, string]> = {
  sin_mora: ["Sin mora", "verde"],
  atraso_cubierto: ["1 atraso cubierto", "ambar"],
  con_perdida: ["Con pérdida", "rojo"],
};

export function Lider() {
  const { usuario } = useSesion();
  const grupos = useApi<ResumenGrupo[]>("/grupos");
  // La líder que se muestra: la de tu cajita activa, o tú si no estás en ninguna.
  const liderId = grupos.datos ? grupos.datos.find((g) => g.grupo.estado === "activa")?.lider.id ?? usuario?.id : null;
  const perfil = useApi<PerfilLider>(liderId ? `/lideres/${liderId}` : null);

  if (grupos.error || perfil.error) return <Aviso tipo="error">{grupos.error ?? perfil.error}</Aviso>;
  if (!perfil.datos) return <Cargando />;
  const p = perfil.datos;
  const pt = p.puntaje;
  const soyYo = p.usuario.id === usuario?.id;

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">VOLTI · Líder de la cajita</span>
        <h1>{p.usuario.nombre} · líder<BotonAyuda /></h1>
        <p className="muted">Arma cajitas de {soyYo ? "su grupo" : "freelancers"}, define las reglas, responde por el grupo y su puntaje es visible antes de unirse. Igual que en los grupos solidarios de microfinanzas.</p>
      </div>

      <div className="lider-grid">
        <section className="tarjeta">
          <div className="fila-entre">
            <h3>Puntaje de la líder</h3>
            <span className={"pildora " + (pt.etiqueta === "Confiable" ? "verde" : pt.etiqueta === "Buena" ? "" : "ambar")}>{pt.etiqueta}</span>
          </div>
          <div className="puntaje-fila">
            <Anillo valor={pt.total} color={pt.total >= 85 ? "#0f9f74" : pt.total >= 70 ? "#5b3df5" : "#d97706"} />
            <div className="criterios">
              <div><span>Cajitas cerradas sin mora · {pt.cerradas.sinMora} de {pt.cerradas.total}</span><b>{pt.cerradas.pts}/50</b></div>
              <div><span>Cuotas pagadas a tiempo en sus grupos · {pt.puntualidad.pct} %</span><b>{pt.puntualidad.pts}/30</b></div>
              <div><span>Antigüedad como líder · {pt.antiguedad.anios} {pt.antiguedad.anios === 1 ? "año" : "años"}</span><b>{pt.antiguedad.pts}/10</b></div>
              <div><span>Reclamos de miembros · {pt.reclamos.cantidad}</span><b>{pt.reclamos.pts}/10</b></div>
            </div>
          </div>
          <h3>Cajitas que cerró</h3>
          {p.cerradas.length ? (
            <ul className="lista cerradas">
              {p.cerradas.map(({ grupo }) => (
                <li key={grupo.id}>
                  <div className="lista-texto">
                    <strong>{grupo.nombre}</strong>
                    <small>{grupo.personas} personas · {usd(grupo.cuotaUsd)} · cerró {grupo.cerradoEn ? new Date(grupo.cerradoEn).toLocaleDateString("es-CO", { month: "short", year: "numeric" }).replace(".", "") : ""}</small>
                  </div>
                  <span className={`pildora ${RESULTADO[grupo.resultado ?? "sin_mora"][1]}`}>{RESULTADO[grupo.resultado ?? "sin_mora"][0]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Todavía no cerró cajitas: el puntaje crece con cada cajita que termina sin pérdidas.</p>
          )}
          {p.activas.length > 0 && (
            <>
              <h3 style={{ marginTop: 12 }}>Cajitas activas</h3>
              <ul className="lista">
                {p.activas.map((a) => (
                  <li key={a.grupo.id}>
                    <div className="lista-texto"><strong>{a.grupo.nombre}</strong><small>{a.miembrosCount} de {a.grupo.personas} personas · {a.grupo.estado === "activa" ? `turno ${a.grupo.turnoActual}` : "invitando"}</small></div>
                    <Link className="enlace-chico" to={`/mi-cajita/${a.grupo.id}`}>Ver</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <NuevaCajitaSocial />
      </div>
    </>
  );
}

function NuevaCajitaSocial() {
  const { usuario } = useSesion();
  const [nombre, setNombre] = useState("Diseñadores LATAM");
  const [meta, setMeta] = useState("Equipo de trabajo");
  const [cuota, setCuota] = useState("40");
  const [frecuencia, setFrecuencia] = useState<"mensual" | "quincenal">("mensual");
  const [personas, setPersonas] = useState(8);
  const [reserva, setReserva] = useState(10);
  const [creada, setCreada] = useState<DetalleGrupo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const c = useMemo(() => calcularGrupo(personas, Number(cuota) || 0, reserva), [personas, cuota, reserva]);
  const link = creada ? `${window.location.origin}/unirse-cajita/${creada.grupo.codigo}` : "";
  const mensaje = creada
    ? `Hola 👋 Soy ${usuario?.nombre.split(" ")[0]}. Te invito a la cajita «${creada.grupo.nombre}» en Belo: ${creada.grupo.personas} personas, cuota de ${usd(creada.grupo.cuotaUsd)} ${frecuencia === "mensual" ? "al mes" : "cada 15 días"} y una reserva del ${creada.grupo.reservaPct} % que cubre si alguien se atrasa. Revisa las reglas y mi puntaje antes de unirte: ${link}`
    : "";

  async function crear() {
    setEnviando(true);
    setError(null);
    try {
      setCreada(await api.post<DetalleGrupo>("/grupos", { nombre, meta, cuotaUsd: Number(cuota), frecuencia, personas, reservaPct: reserva, tipo: /famil/i.test(meta) ? "familia" : "freelancers" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="tarjeta form" id="crear">
      <span className="etiqueta">Nueva cajita</span>
      <h3>Armá una cajita en 1 minuto</h3>
      <label className="campo"><span>Nombre</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} disabled={!!creada} /></label>
      <label className="campo">
        <span>Meta del grupo</span>
        <select value={meta} onChange={(e) => setMeta(e.target.value)} disabled={!!creada}>{METAS.map((m) => <option key={m}>{m}</option>)}</select>
      </label>
      <div className="campos-dos">
        <label className="campo"><span>Cuota (US$)</span><input type="number" min={5} value={cuota} onChange={(e) => setCuota(e.target.value)} disabled={!!creada} /></label>
        <label className="campo">
          <span>Frecuencia</span>
          <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as "mensual" | "quincenal")} disabled={!!creada}>
            <option value="mensual">Mensual</option>
            <option value="quincenal">Quincenal</option>
          </select>
        </label>
      </div>
      <label className="campo rango"><span>Personas: {personas} (entre 5 y 12)</span><input type="range" min={5} max={12} value={personas} onChange={(e) => setPersonas(Number(e.target.value))} disabled={!!creada} /></label>
      <label className="campo rango"><span>Reserva solidaria: {reserva} % de la cuota</span><input type="range" min={5} max={20} step={5} value={reserva} onChange={(e) => setReserva(Number(e.target.value))} disabled={!!creada} /></label>
      <div className="resumen-cajita">
        <span className="opcion-numero">Resumen de la cajita</span>
        <ul className="lineas">
          <li><span>Pozo por turno</span><strong>{usd(c.pozoUsd)}</strong></li>
          <li><span>Duración</span><span>{c.duracion} {frecuencia === "mensual" ? "meses" : "quincenas"}</span></li>
          <li><span>Cada persona paga por turno</span><span>{usd(c.pagoPorTurnoUsd)}</span></li>
          <li><span>Reserva total del grupo al cerrar</span><span>{usd(c.reservaCierreUsd)}</span></li>
          <li><span>Orden de turnos</span><span>Sorteo en la app · líder al final</span></li>
          <li><span>Si alguien se atrasa</span><span>Cubre la reserva · se descuenta de su turno</span></li>
          <li><span>Intereses o multas en plata</span><span>Ninguno</span></li>
        </ul>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {!creada ? (
        <button className="boton ancho" onClick={crear} disabled={enviando || nombre.trim().length < 3 || !(Number(cuota) > 0)}>
          {enviando ? "Creando…" : "Crear e invitar por link"}
        </button>
      ) : (
        <div className="form">
          <Aviso tipo="ok">Cajita creada el {fecha(creada.grupo.creadoEn)}. Empieza cuando se unan las {creada.grupo.personas} personas.</Aviso>
          <div className="link-creado"><Icono nombre="candado" tam={16} /> {link}</div>
          <div className="botones">
            <a className="boton menta" href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer"><Icono nombre="chat" tam={18} /> Invitar por WhatsApp</a>
            <button className="boton secundario" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => undefined); setCopiado(true); }}>{copiado ? "¡Copiado!" : "Copiar link"}</button>
            <Link className="boton secundario" to={`/mi-cajita/${creada.grupo.id}`}>Ver la cajita</Link>
          </div>
        </div>
      )}
      <p className="muted chico">Cada persona que se une pasa por la verificación de identidad de Belo antes de su primera cuota.</p>
    </section>
  );
}
