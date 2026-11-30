import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type DetalleGrupo, type ResumenGrupo } from "../api";
import { Avatar, Aviso, Bandera, Cargando, Cifra, Stat } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { HuellaModal, RedTurnos } from "../componentes/Social";
import { useSesion } from "../sesion";
import { ESTADO_CUOTA, PAISES, enMoneda, fecha, mesCorto, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const TONO: Record<string, string> = { ok: "verde", alerta: "ambar", info: "", error: "rojo" };

/** Si la persona no tiene cajita social: invitar a crear o unirse. */
export function SinCajita() {
  return (
    <section className="tarjeta vacio">
      <Icono nombre="alcancia" tam={40} />
      <h2>Todavía no estás en una cajita social</h2>
      <p className="muted">Arma una con tu grupo de freelancers o tu familia en un minuto, o únete desde un link de invitación.</p>
      <Link to="/lider" className="boton">Armar una cajita</Link>
    </section>
  );
}

/** Lo que se repite en Mi cajita y Garantía: elegir el grupo cuando hay más de uno. */
export function useGrupo() {
  const { id } = useParams();
  const lista = useApi<ResumenGrupo[]>("/grupos");
  const activo = id ?? lista.datos?.find((g) => g.grupo.estado === "activa")?.grupo.id ?? lista.datos?.[0]?.grupo.id;
  const det = useApi<DetalleGrupo>(activo ? `/grupos/${activo}` : null);
  return { lista, det, activo };
}

export function SelectorGrupo({ lista, activo, base }: { lista: ResumenGrupo[]; activo?: string; base: string }) {
  const navegar = useNavigate();
  if (lista.length < 2) return null;
  return (
    <div className="pestanas-grupo">
      {lista.map((g) => (
        <button key={g.grupo.id} className={g.grupo.id === activo ? "activo" : ""} onClick={() => navegar(`${base}/${g.grupo.id}`)}>
          {g.grupo.nombre}{g.grupo.estado !== "activa" ? ` · ${g.grupo.estado}` : ""}
        </button>
      ))}
    </div>
  );
}

export function MiCajita() {
  const { usuario, pais, refrescar } = useSesion();
  const { lista, det } = useGrupo();
  const [vista, setVista] = useState<"red" | "lista">("red");
  const [pagando, setPagando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const navegar = useNavigate();

  if (lista.error) return <Aviso tipo="error">{lista.error}</Aviso>;
  if (!lista.datos) return <Cargando />;
  if (!lista.datos.length) return <SinCajita />;
  if (det.error) return <Aviso tipo="error">{det.error}</Aviso>;
  if (!det.datos) return <Cargando />;
  const d = det.datos;
  const g = d.grupo;
  const mio = d.miembros.find((m) => m.usuario.id === usuario?.id);
  const lider = d.lider;
  const pq = d.proximaCuota;

  async function avanzar() {
    const texto = d.acciones.includes("entregar_pozo")
      ? `¿Entregar el pozo del turno ${g.turnoActual}? Si alguien no pagó, la garantía cubre su cuota.`
      : d.acciones.includes("cerrar")
        ? "¿Cerrar la cajita? Se devuelve la reserva a cada persona."
        : `¿Empezar el turno ${g.turnoActual + 1}?`;
    if (!window.confirm(texto)) return;
    setTrabajando(true);
    try {
      const r = await api.post<DetalleGrupo>(`/grupos/${g.id}/avanzar`);
      det.setDatos(r);
      setAviso({ tipo: "ok", texto: d.acciones.includes("entregar_pozo") ? "Pozo entregado." : d.acciones.includes("cerrar") ? "Cajita cerrada: se devolvió la reserva." : `Empezó el turno ${g.turnoActual + 1}: ya llegan los avisos de cuota.` });
      refrescar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "Error" });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">VOLTI · Cajita social con líder</span>
        <h1>Cajita «{g.nombre}»<BotonAyuda /></h1>
        <p className="muted">
          Líder: {lider.nombre} · {d.miembrosCount} {g.tipo === "familia" ? "personas" : "freelancers"} en {d.paises.length} países · cuota fija de {usd(g.cuotaUsd)} al mes · meta: {g.meta.toLowerCase()}
          {g.estado === "activa" ? ` · turno ${g.turnoActual} de ${g.personas}` : g.estado === "invitando" ? ` · faltan ${g.personas - d.miembrosCount} para empezar` : " · cerrada"}
        </p>
      </div>
      <SelectorGrupo lista={lista.datos} activo={g.id} base="/mi-cajita" />

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {g.estado === "invitando" && (
        <Aviso>
          La cajita empieza cuando se completan las {g.personas} personas: ahí se sortean los turnos en la app (la líder recibe al final). Comparte el link: <Link to={`/unirse-cajita/${g.codigo}`}>/unirse-cajita/{g.codigo}</Link>
        </Aviso>
      )}

      {/* Lo primero que se ve: tu cuota y los dos atajos que explica «Qué ves aquí» (turnos y garantía). */}
      <section className={`cuota-arriba ${!pq || !mio ? "sin-cuota" : pq.regularizar ? "regularizar" : pq.cuotaId ? "pendiente" : "al-dia"}`} aria-label="Tu cuota y atajos">
        <div className="cuota-arriba-fila">
          {pq && mio ? (
            <div>
              <span className="opcion-numero">{pq.regularizar ? "La garantía cubrió tu cuota" : pq.cuotaId ? "Tienes una cuota por pagar" : "Estás al día · próxima cuota"}</span>
              <strong>{usd(pq.totalUsd)} <small>· {enMoneda(pq.totalUsd, pais)}</small></strong>
              <small>
                {pq.regularizar
                  ? "Ponte al día sin intereses para devolverle a la reserva."
                  : pq.cuotaId
                    ? `Vence el ${fecha(pq.vence, false)} · la confirmas con tu huella`
                    : `Tu próxima cuota vence el ${fecha(pq.vence, false)}. Te avisamos 3 días antes; todavía no hay nada que pagar.`}
              </small>
            </div>
          ) : (
            <div>
              <span className="opcion-numero">Tu cuota</span>
              <small>{g.estado === "invitando" ? "Todavía no hay cuotas: la cajita empieza cuando se completa el grupo." : "No tienes cuotas pendientes en esta cajita."}</small>
            </div>
          )}
          {pq && mio && (pq.cuotaId || pq.regularizar) && (
            <button className="boton" onClick={() => setPagando(true)}>
              <Icono nombre="huella" tam={18} /> {pq.regularizar ? "Ponerme al día" : "Pagar mi cuota"}
            </button>
          )}
        </div>
        <div className="cuota-atajos">
          <button className="atajo" onClick={() => document.getElementById("turnos")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            <span><Icono nombre="referidos" tam={18} /></span>
            <span><strong>Orden de turnos</strong><small>Quién recibe y quién ya pagó</small></span>
          </button>
          <button className="atajo" onClick={() => navegar("/garantia")}>
            <span><Icono nombre="escudo" tam={18} /></span>
            <span><strong>¿Y si alguien no paga?</strong><small>Ver la garantía</small></span>
          </button>
        </div>
      </section>

      <div className="stats-cuatro">
        <Stat destacado etiqueta="Pozo de este mes" valor={<Cifra valor={d.calculo.pozoUsd} formato={(v) => usd(Math.round(v))} />} sub={d.receptor ? `Recibe ${d.receptor.nombre.split(" ")[0]}` : undefined} />
        <Stat etiqueta={`Cuotas pagadas${d.cubiertas ? ` · ${d.cubiertas} cubierta${d.cubiertas > 1 ? "s" : ""}` : ""}`} valor={g.estado === "activa" ? `${d.pagadas} de ${d.total}` : "—"} />
        <Stat etiqueta="Reserva solidaria" color="var(--menta)" valor={<Cifra valor={d.reserva.disponibleUsd} formato={(v) => usd(Math.round(v))} />} sub={`${g.reservaPct} % de cada cuota`} />
        <Stat etiqueta="Tu turno" valor={d.miTurno ? `${d.miTurno} · ${mesCorto(d.grupo.inicio ? new Date(new Date(d.grupo.inicio).setUTCMonth(new Date(d.grupo.inicio).getUTCMonth() + d.miTurno - 1)).toISOString() : undefined)}` : "Por sortear"} />
      </div>

      <section className="tarjeta" id="turnos">
        <div className="fila-entre">
          <h3>Orden de turnos, visible para todos</h3>
          <div className="segmentado">
            <button className={vista === "red" ? "activo" : ""} onClick={() => setVista("red")}>Red</button>
            <button className={vista === "lista" ? "activo" : ""} onClick={() => setVista("lista")}>Lista</button>
          </div>
        </div>
        {vista === "red" ? (
          <div className="turnos-grid">
            <RedTurnos miembros={d.miembros} periodo={Math.max(1, g.turnoActual)} pozoUsd={d.calculo.pozoUsd} cuotaUsd={g.cuotaUsd} receptor={d.receptor} grupo={g} />
            <div className="leyenda-turnos">
              <span><i style={{ background: "#0f9f74" }} />Recibe el pozo / ya recibió (✓)</span>
              <span><i style={{ background: "#a16207" }} />Cuota cubierta por la reserva</span>
              <span><i style={{ background: "#5b3df5" }} />Número de turno · borde violeta = líder</span>
            </div>
          </div>
        ) : (
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead><tr><th>Turno</th><th>Persona</th><th>Aporta en</th><th className="num">Cuota en su moneda</th><th>Estado del mes</th></tr></thead>
              <tbody>
                {d.miembros.map((m) => (
                  <tr key={m.miembro.id} className={m.usuario.id === usuario?.id ? "sel" : ""}>
                    <td data-l="Turno"><strong>{m.miembro.turno || "—"}</strong>{m.recibio ? " ✓" : ""}</td>
                    <td data-l="Persona"><span className="persona" style={{ margin: 0 }}><Avatar usuario={m.usuario} tam={30} /> {m.usuario.nombre}{m.esLider ? " · líder" : ""}</span></td>
                    <td data-l="Aporta en"><Bandera pais={m.usuario.pais} /> {PAISES[m.usuario.pais]?.moneda ?? "USD"}</td>
                    <td data-l="Cuota en su moneda" className="num">{enMoneda(d.calculo.pagoPorTurnoUsd, m.usuario.pais)}</td>
                    <td data-l="Estado del mes">
                      {m.cuota ? <span className={`pildora ${TONO[ESTADO_CUOTA[m.cuota.estado].tono]}`}>{ESTADO_CUOTA[m.cuota.estado].texto}</span> : <span className="pildora gris">{g.estado === "activa" ? "Sin cuota" : "Esperando inicio"}</span>}
                      {m.esReceptor && <span className="pildora verde" style={{ marginLeft: 6 }}>Recibe el pozo</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {d.rol === "lider" && d.acciones.length > 0 && (
        <section className="tarjeta panel-lider">
          <span className="opcion-numero">Acciones de la líder</span>
          <h3>{d.acciones.includes("entregar_pozo") ? `Entregar el pozo del turno ${g.turnoActual}` : d.acciones.includes("cerrar") ? "Cerrar la cajita y devolver la reserva" : `Empezar el turno ${g.turnoActual + 1}`}</h3>
          <p className="muted chico">La líder no puede retirar el pozo ni la reserva: solo da la orden y Belo entrega la plata a quien tiene el turno. Si alguien no pagó, se aplica la cascada de la garantía.</p>
          <button className="boton" disabled={trabajando} onClick={avanzar}>
            {d.acciones.includes("entregar_pozo") ? "Entregar el pozo" : d.acciones.includes("cerrar") ? "Cerrar la cajita" : "Empezar el siguiente turno"}
          </button>
        </section>
      )}

      <div className="dos-tarjetas">
        <section className="tarjeta">
          <h3>Así funciona</h3>
          <ol className="pasos-lista">
            <li><span className="num-circulo">1</span><div><strong>Grupo de 5 a 12 {g.tipo === "familia" ? "personas" : "freelancers"}</strong><small>No hace falta conocerse en persona: todos pasan por la verificación de identidad de Belo y la líder responde por el grupo.</small></div></li>
            <li><span className="num-circulo">2</span><div><strong>Cuota fija en dólares digitales</strong><small>Cada persona paga {usd(g.cuotaUsd)} al mes desde su país y en su moneda; Belo convierte una sola vez.</small></div></li>
            <li><span className="num-circulo">3</span><div><strong>Cada turno recibe el pozo completo</strong><small>{d.receptor ? `Este mes, ${d.receptor.nombre} recibe ${usd(d.calculo.pozoUsd)}.` : `Cada turno recibe ${usd(d.calculo.pozoUsd)}.`} El orden se sortea en la app y nadie lo puede cambiar.</small></div></li>
            <li><span className="num-circulo">4</span><div><strong>Sin intereses</strong><small>Nadie gana plata con el atraso de otro: es ahorro entre pares, no un préstamo.</small></div></li>
          </ol>
        </section>

        <section className="tarjeta">
          <h3>Tu próxima cuota</h3>
          {pq && mio ? (
            <>
              <div className="desglose-cuota">
                <span className="opcion-numero">Antes de confirmar, lo sabes todo</span>
                <ul className="lineas">
                  <li><span>Cuota de la cajita</span><strong>{usd(pq.cuotaUsd)}</strong></li>
                  <li><span>Reserva solidaria ({g.reservaPct} %)</span><strong>{usd(pq.reservaUsd)}</strong></li>
                  <li><span>Sale de</span><span>Tu cobro en USD (cuenta virtual Belo)</span></li>
                  <li><span>Equivale a</span><span>{enMoneda(pq.totalUsd, pais)}</span></li>
                  <li><span>Comisión</span><span>Sin comisión</span></li>
                  <li><span>Fecha</span><span>{g.diaCuota} de cada mes · próxima: {fecha(pq.vence, false)}</span></li>
                </ul>
                <div className="devolucion"><span>La reserva se te devuelve al cerrar si nadie falla</span><strong>{usd(d.calculo.devolucionPorPersonaUsd)}</strong></div>
              </div>
              <p className="muted chico" style={{ marginTop: 10 }}>VOLTI te avisa y tú confirmas cada cuota con tu huella. Nada se debita solo.</p>
              {(pq.cuotaId || pq.regularizar) && (
                <button className="boton ancho" onClick={() => setPagando(true)}>
                  <Icono nombre="huella" tam={18} /> {pq.regularizar ? "Ponerme al día (sin intereses)" : `Pagar mi cuota de ${usd(pq.totalUsd)}`}
                </button>
              )}
              {!pq.cuotaId && !pq.regularizar && <Aviso tipo="ok">Estás al día. Te avisamos 3 días antes de la próxima cuota.</Aviso>}
            </>
          ) : (
            <p className="muted">No tienes cuotas pendientes en esta cajita.</p>
          )}
          <div className="botones" style={{ marginTop: 12 }}>
            <button className="boton secundario" onClick={() => navegar("/garantia")}>Ver la garantía</button>
            <button className="boton" onClick={() => navegar("/familia")}>Invitar a mi familia</button>
          </div>
        </section>
      </div>

      {pagando && pq && (
        <HuellaModal
          titulo={pq.regularizar ? "Ponerte al día" : `Cuota ${pq.periodo} de «${g.nombre}»`}
          detalle={
            <ul className="lineas" style={{ width: "100%" }}>
              <li><span>Total</span><strong>{usd(pq.totalUsd, true)}</strong></li>
              <li><span>En tu moneda</span><span>{enMoneda(pq.totalUsd, pais)}</span></li>
              <li><span>Va a</span><span>Pozo del grupo, dentro de Belo</span></li>
            </ul>
          }
          onCerrar={() => setPagando(false)}
          onConfirmar={async () => {
            const r = await api.post<DetalleGrupo>(`/grupos/${g.id}/cuotas/pagar`, { confirmacion: "huella" });
            det.setDatos(r);
            setAviso({ tipo: "ok", texto: "Cuota pagada. Quedó en el pozo del grupo y en tu historial." });
            refrescar();
          }}
        />
      )}
    </>
  );
}
