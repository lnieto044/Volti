import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type AccionNodo, type DetalleCajita, type DetalleNodo } from "../api";
import { Avatar, Aviso, Cargando, Cifra, Estado } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Recorrido, pasoDeNodo } from "../componentes/Recorrido";
import { useSesion } from "../sesion";
import { COMISION_PCT, NOMBRE_HABILIDAD, TIPO_NODO, fecha, fechaHora, requiereBeneficiario, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const PASOS = ["Quién recibe", "Pago reservado", "Entregado", "Pago liberado"];
// Estados que informa el webhook de WhatsApp (Meta) para la invitación enviada por la API.
const ENVIO: Record<string, string> = { accepted: "enviada", sent: "enviada", delivered: "entregada", read: "leída", failed: "no entregada" };
const indicePaso: Record<string, number> = {
  por_vincular: -1, propuesta_enviada: -1, invitacion_enviada: -1, vinculado: 0, fondeado: 1, entregado: 2, liberado: 3,
};

const TEXTO_ACCION: Record<AccionNodo, string> = {
  fondear: "Reservar el monto en la cajita",
  entregar: "Marcar entregable como hecho",
  liberar: "Liberar el pago",
  cumplir: "Marcar como cumplido",
  cancelar: "Cancelar nodo",
  desvincular: "Quitar a quien recibe",
};

export function Nodo() {
  const { id } = useParams();
  const { usuario, refrescar } = useSesion();
  const { datos, error, setDatos, recargar } = useApi<DetalleNodo>(`/nodos/${id}`);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error" | "alerta"; texto: string } | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const navegar = useNavigate();

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { nodo, cajita, resumen, dueno, liberacion, acciones, propuestas, invitaciones, dependencias } = datos;
  const esDueno = usuario?.id === dueno.id;
  const esBenef = usuario?.id === nodo.beneficiarioId;
  const conPago = requiereBeneficiario(nodo.tipo);
  const paso = indicePaso[nodo.estado] ?? -1;
  const cerrado = ["liberado", "cumplido", "cancelado"].includes(nodo.estado);
  const puedeMarcar = (esDueno || esBenef) && !cerrado;

  async function ejecutar(fn: () => Promise<unknown>, ok: string) {
    setTrabajando(true);
    setAviso(null);
    try {
      const r = await fn();
      if (r && typeof r === "object" && "nodo" in r) setDatos(r as DetalleNodo);
      else await recargar();
      setAviso({ tipo: "ok", texto: ok });
      refrescar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "Error" });
    } finally {
      setTrabajando(false);
    }
  }

  const accion = (a: AccionNodo, como?: string) => {
    if ((a === "cancelar" || a === "desvincular") && !window.confirm(`¿Seguro? ${TEXTO_ACCION[a]}.`)) return;
    const textos: Record<AccionNodo, string> = {
      fondear: nodo.tipo === "ahorro" ? "Monto reservado: el nodo quedó cumplido." : "Monto reservado. Quien recibe ya sabe que el pago está asegurado.",
      entregar: "Entregable marcado como hecho. Falta la aprobación del dueño.",
      liberar: `Pago liberado: ${usd(nodo.montoUsd, true)} para ${nodo.beneficiario?.nombre ?? "quien recibe"}.`,
      cumplir: "Hito cumplido.",
      cancelar: "Nodo cancelado.",
      desvincular: "Se quitó a quien recibe. Puedes vincular a otra persona.",
    };
    // Si la acción la hace la otra parte (por ejemplo «Daniela entrega»), la respuesta trae su vista;
    // se recarga la del dueño para que vea sus propias acciones (como «Liberar el pago»).
    ejecutar(async () => {
      const r = await api.post<DetalleNodo>(`/nodos/${nodo.id}/acciones/${a}`, {}, como);
      return como ? undefined : r;
    }, textos[a]);
  };

  const marcar = (itemId: string, hecho: boolean, como?: string) =>
    ejecutar(() => api.patch<DetalleNodo>(`/nodos/${nodo.id}/checklist/${itemId}`, { hecho }, como), hecho ? "Punto marcado." : "Punto desmarcado.");

  const pendientes = propuestas.filter((p) => p.estado === "enviada");

  return (
    <>
      {conPago && <Recorrido paso={pasoDeNodo(nodo.estado)} cajitaId={cajita.id} nodoId={nodo.id} />}
      <div className="migas">
        <Link to="/cajitas">Mis cajitas</Link> / <Link to={`/cajitas/${cajita.id}`}>{cajita.titulo}</Link> / {nodo.titulo}
      </div>
      <div className="cabecera-pagina fila-entre">
        <div>
          <span className="etiqueta">{conPago ? "Liberación del pago" : TIPO_NODO[nodo.tipo].texto}</span>
          <h1>{nodo.titulo}<BotonAyuda /></h1>
          <p className="muted">{nodo.descripcion}</p>
        </div>
        <Estado estado={nodo.estado} />
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {conPago && (
        <ol className="pasos">
          {PASOS.map((p, i) => (
            <li key={p} className={i <= paso ? "hecho" : i === paso + 1 ? "actual" : ""}>
              <span>{i <= paso ? <Icono nombre="check" tam={16} /> : i + 1}</span>
              {p}
            </li>
          ))}
        </ol>
      )}

      {nodo.estado === "liberado" && nodo.beneficiario && <NodoCumplido datos={datos} />}

      <div className="nodo-grid">
        <div className="columna">
          {conPago ? (
            <section className="tarjeta pago-tarjeta">
              <div className="pago-hero">
                <span className="opcion-numero" style={{ color: "rgba(255,255,255,0.75)" }}>Liberación del pago</span>
                <h2>El pago se libera al cumplir el nodo</h2>
                <div className="monto-grande"><Cifra valor={nodo.montoUsd} /></div>
                <p>Condición: «{nodo.condicion}»</p>
              </div>
              <div className="pago-cuerpo">
              <ul className="lineas">
                <li><span>Recibe {nodo.beneficiario?.nombre.split(" ")[0] ?? "quien se vincule"}</span><strong>{usd(liberacion.recibeUsd, true)}</strong></li>
                <li><span>Comisión de Belo ({COMISION_PCT.toLocaleString("es-CO")}%, a cargo de {dueno.nombre.split(" ")[0]})</span><span>{usd(liberacion.comisionUsd, true)}</span></li>
                <li><span>Fecha límite</span><span>{fecha(nodo.fechaLimite)}</span></li>
                <li><span>Custodia del monto</span><span className="derecha"><Icono nombre="candado" tam={14} /> {liberacion.custodio}</span></li>
                <li><span>Disponible en la cajita</span><span>{usd(resumen.disponibleUsd, true)}</span></li>
              </ul>
              {nodo.estado !== "liberado" && liberacion.faltantes.length > 0 && nodo.estado === "entregado" && (
                <Aviso tipo="alerta">
                  <strong>Antes de liberar falta:</strong>
                  <ul>{liberacion.faltantes.map((f) => <li key={f}>{f}</li>)}</ul>
                </Aviso>
              )}
              {nodo.estado === "liberado" && <Aviso tipo="ok">El pago ya se liberó. Quedó registrado en el historial de ambos.</Aviso>}
              </div>
            </section>
          ) : (
            <section className="tarjeta pago-tarjeta">
              <div className="pago-hero">
                <span className="opcion-numero" style={{ color: "rgba(255,255,255,0.75)" }}>{TIPO_NODO[nodo.tipo].texto}</span>
                <h2>{nodo.tipo === "ahorro" ? "Ahorro dentro de la cajita" : "Hito del propósito"}</h2>
                {nodo.tipo === "ahorro" && <div className="monto-grande"><Cifra valor={nodo.montoUsd} /></div>}
                <p>Condición: «{nodo.condicion}»</p>
              </div>
              {nodo.tipo === "ahorro" && <div className="pago-cuerpo"><p className="muted chico">Disponible en la cajita: {usd(resumen.disponibleUsd, true)}. Al reservarlo, el nodo queda cumplido.</p></div>}
            </section>
          )}

          {nodo.checklist.length > 0 && (
            <section className="tarjeta">
              <div className="fila-entre">
                <h3>Lista de verificación</h3>
                <span className="pildora">{nodo.checklist.filter((i) => i.hecho).length} de {nodo.checklist.length}</span>
              </div>
              <ul className="checklist">
                {nodo.checklist.map((i) => (
                  <li key={i.id}>
                    <label className={i.hecho ? "hecho" : ""}>
                      <input type="checkbox" checked={i.hecho} disabled={!puedeMarcar || trabajando} onChange={(e) => marcar(i.id, e.target.checked)} />
                      {i.texto}
                    </label>
                  </li>
                ))}
              </ul>
              {!puedeMarcar && !cerrado && <p className="muted chico">Solo el dueño o quien recibe el pago pueden marcar la lista.</p>}
            </section>
          )}

          <section className="tarjeta">
            <h3>Acciones</h3>
            <div className="botones">
              {acciones.filter((a) => a !== "cancelar" && a !== "desvincular").map((a) => (
                <button key={a} className="boton" disabled={trabajando || (a === "liberar" && !liberacion.ok)} onClick={() => accion(a)}>
                  {TEXTO_ACCION[a]}{a === "fondear" && nodo.montoUsd ? ` (${usd(nodo.montoUsd)})` : ""}
                </button>
              ))}
              {esDueno && ["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(nodo.estado) && (
                <button className="boton" onClick={() => navegar(`/nodos/${nodo.id}/vincular`)}><Icono nombre="ia" tam={18} /> ¿Quién recibe este pago?</button>
              )}
              {acciones.filter((a) => a === "cancelar" || a === "desvincular").map((a) => (
                <button key={a} className="boton secundario" disabled={trabajando} onClick={() => accion(a)}>{TEXTO_ACCION[a]}</button>
              ))}
            </div>
            {!acciones.length && !cerrado && <p className="muted chico">No hay acciones para ti en este estado.</p>}
          </section>

          {/* Respuesta de la otra parte (atajo para el recorrido sin cambiar de perfil) */}
          {esDueno && (pendientes.length > 0 || (nodo.beneficiario && nodo.estado === "fondeado")) && (
            <section className="tarjeta resaltada">
              <span className="etiqueta">Del lado de quien recibe</span>
              <h3>Respuesta de {pendientes[0]?.freelancer.nombre.split(" ")[0] ?? nodo.beneficiario?.nombre.split(" ")[0]}</h3>
              <p className="muted chico">Lo que la otra persona hace desde su app Belo, registrado en este nodo.</p>
              <div className="botones">
                {pendientes.map((p) => (
                  <span key={p.id} className="botones">
                    <button className="boton secundario" disabled={trabajando} onClick={() => ejecutar(() => api.post(`/propuestas/${p.id}/aceptar`, {}, p.freelancerId), `${p.freelancer.nombre} aceptó la propuesta.`)}>
                      {p.freelancer.nombre.split(" ")[0]} acepta
                    </button>
                    <button className="boton secundario" disabled={trabajando} onClick={() => ejecutar(() => api.post(`/propuestas/${p.id}/rechazar`, {}, p.freelancerId), `${p.freelancer.nombre} rechazó la propuesta.`)}>
                      {p.freelancer.nombre.split(" ")[0]} rechaza
                    </button>
                  </span>
                ))}
                {nodo.beneficiario && nodo.estado === "fondeado" && (
                  <>
                    {nodo.checklist.filter((i) => !i.hecho).length > 0 && (
                      <button className="boton secundario" disabled={trabajando} onClick={async () => {
                        for (const i of nodo.checklist.filter((x) => !x.hecho)) await api.patch(`/nodos/${nodo.id}/checklist/${i.id}`, { hecho: true }, nodo.beneficiarioId);
                        await recargar();
                        setAviso({ tipo: "ok", texto: `${nodo.beneficiario!.nombre} completó la lista.` });
                      }}>
                        {nodo.beneficiario.nombre.split(" ")[0]} completa la lista
                      </button>
                    )}
                    <button className="boton secundario" disabled={trabajando} onClick={() => accion("entregar", nodo.beneficiarioId)}>
                      {nodo.beneficiario.nombre.split(" ")[0]} entrega
                    </button>
                  </>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="columna">
          {conPago && (
            <section className="tarjeta">
              <h3>Quién recibe el pago</h3>
              {nodo.beneficiario ? (
                <div className="persona grande">
                  <Avatar usuario={nodo.beneficiario} tam={48} />
                  <div>
                    <strong>{nodo.beneficiario.nombre}</strong>
                    <small>{nodo.beneficiario.ciudad} · {nodo.beneficiario.habilidades.map((h) => NOMBRE_HABILIDAD[h]).join(", ")}</small>
                    <small>{nodo.beneficiario.calificacion ? `★ ${nodo.beneficiario.calificacion.toFixed(1)} · ${nodo.beneficiario.proyectosCompletados} proyectos` : "Nuevo en Belo"}{nodo.origenVinculo === "whatsapp" ? " · llegó por WhatsApp" : nodo.origenVinculo === "ia" ? " · recomendado por la IA" : ""}</small>
                  </div>
                </div>
              ) : (
                <p className="muted">Todavía nadie. {nodo.habilidad ? `Necesitas: ${NOMBRE_HABILIDAD[nodo.habilidad].toLowerCase()}.` : ""}</p>
              )}
              {esBenef && <Aviso tipo="info">Eres quien recibe este pago. {nodo.estado === "fondeado" ? "El monto ya está reservado: cuando termines, marca la lista y el entregable." : ""}</Aviso>}
            </section>
          )}

          {dependencias.length > 0 && (
            <section className="tarjeta">
              <h3>Depende de</h3>
              <ul className="lista">
                {dependencias.map((d) => (
                  <li key={d.id}><Link to={`/nodos/${d.id}`} className="lista-texto"><strong>{d.titulo}</strong></Link><Estado estado={d.estado} /></li>
                ))}
              </ul>
            </section>
          )}

          {(propuestas.length > 0 || invitaciones.length > 0) && (
            <section className="tarjeta">
              <h3>Propuestas e invitaciones</h3>
              <ul className="lista">
                {propuestas.map((p) => (
                  <li key={p.id}>
                    <Avatar usuario={p.freelancer} tam={30} />
                    <div className="lista-texto"><strong>{p.freelancer.nombre}</strong><small>Propuesta{p.puntaje ? ` · afinidad ${p.puntaje}/100` : ""} · {fecha(p.creadaEn)}</small></div>
                    <span className={"pildora " + (p.estado === "aceptada" ? "verde" : p.estado === "rechazada" ? "gris" : "")}>{p.estado}</span>
                  </li>
                ))}
                {invitaciones.map((i) => (
                  <li key={i.id}>
                    <span className="icono-mov"><Icono nombre="chat" tam={16} /></span>
                    <div className="lista-texto"><strong>{i.nombre}</strong><small>WhatsApp · <Link to={`/unirse/${i.codigo}`}>{i.codigo}</Link>{i.envio?.canal === "meta" && i.envio.estado ? ` · ${ENVIO[i.envio.estado] ?? i.envio.estado}` : ""}</small></div>
                    <span className={"pildora " + (i.estado === "aceptada" ? "verde" : i.estado === "vencida" ? "gris" : "")}>{i.estado}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="tarjeta">
            <h3>Historial</h3>
            <ol className="linea-tiempo">
              {[...nodo.historial].reverse().map((h, k) => (
                <li key={k}><strong>{h.evento}</strong><small>{fechaHora(h.fecha)}</small></li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}

/** Vista 15: check cumplido y liberación del pago, con la red de referidos que crece. */
function NodoCumplido({ datos }: { datos: DetalleNodo }) {
  const { nodo, cajita, dueno, liberacion } = datos;
  const navegar = useNavigate();
  const cajitaDet = useApi<DetalleCajita>(`/cajitas/${cajita.id}`);
  const b = nodo.beneficiario!;
  const liberadoEn = [...nodo.historial].reverse().find((h) => /liber/i.test(h.evento))?.fecha;
  const siguiente = cajitaDet.datos?.nodos.find((n) => n.id !== nodo.id && ["por_vincular", "propuesta_enviada", "invitacion_enviada", "vinculado", "fondeado", "entregado", "pendiente"].includes(n.estado));
  const nuevo = nodo.origenVinculo === "whatsapp";
  return (
    <section className="tarjeta resaltada">
      <span className="etiqueta">Check cumplido · liberación</span>
      <h2>Nodo cumplido: Belo libera el pago</h2>
      <div className="dos-tarjetas">
        <div>
          <div className="cumplido-hero">
            <small>Pago liberado a {b.nombre.split(" ")[0]} · {nodo.titulo}</small>
            <strong>{usd(liberacion.recibeUsd || nodo.montoUsd)}</strong>
            <small>{liberadoEn ? `Liberado el ${fecha(liberadoEn)}` : "Liberado desde la cajita"} · comisión de Belo {usd(liberacion.comisionUsd || 0, true)}</small>
          </div>
          <div className="tarjeta-icono"><span className="emoji">✅</span><div><strong>Check de entrega aprobado</strong><small>{nodo.condicion} · aprobado por {dueno.nombre.split(" ")[0]}</small></div></div>
          <div className="tarjeta-icono"><span className="emoji">🔓</span><div><strong>Liberación desde la cajita</strong><small>Ahorro depositado en el plazo → pago directo a la cuenta Belo de {b.nombre.split(" ")[0]}</small></div></div>
        </div>
        <div>
          <span className="opcion-numero">Tu red de referidos crece</span>
          <div className="tarjeta-icono" style={{ marginTop: 8 }}>
            <span className="burbujas-red">
              <span style={{ background: dueno.color }}>{dueno.nombre[0]}</span>
              <span style={{ background: b.color }}>{b.nombre[0]}</span>
              <span style={{ background: "#0f9f74" }}>+</span>
            </span>
            <div style={{ marginLeft: 12 }}>
              <strong>{dueno.nombre.split(" ")[0]} → {b.nombre.split(" ")[0]}{nuevo ? " · cuenta nueva" : ""}</strong>
              <small>{nuevo ? `${b.nombre.split(" ")[0]} llegó por tu invitación de WhatsApp y ya puede invitar a otros para sus propios nodos.` : `${b.nombre.split(" ")[0]} suma este pago a su historial de cumplimiento en Belo.`}</small>
            </div>
          </div>
          <div className="tarjeta-icono"><span className="emoji">🎁</span><div><strong>Recompensa por referidos</strong><small>{dueno.nombre.split(" ")[0]} y {b.nombre.split(" ")[0]} suman la recompensa de Belo por cada persona verificada que traen.</small></div></div>
          <button className="boton ancho" disabled={!siguiente} onClick={() => siguiente && navegar(`/nodos/${siguiente.id}`)}>
            {siguiente ? `Seguir con el siguiente nodo: ${siguiente.titulo}` : "Todos los nodos están en marcha"}
          </button>
        </div>
      </div>
    </section>
  );
}