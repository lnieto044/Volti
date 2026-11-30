import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, type DetalleNodo, type Habilidad, type Invitacion, type Propuesta, type Recomendacion, type Tono } from "../api";
import { Avatar, Aviso, Cargando, Modal } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { RedCandidatos } from "../componentes/RedCandidatos";
import { Recorrido } from "../componentes/Recorrido";
import { NOMBRE_HABILIDAD, fecha, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

/** Respuesta lista para la duda más común de quien recibe la invitación (vista 14). */
const RESPUESTA_PAGO =
  "Porque la plata ya está apartada en la cajita, bloqueada en Belo y a tu nombre. Se libera cuando marcamos el check. Y si invitas a otra persona, ganas recompensa por referido. 🙌";

type EstadoWhatsapp ={ modo: "enlace" | "meta"; plantilla?: string; idioma?: string };
type InvitacionCreada = Invitacion & { enlace: string; enlaceWhatsapp: string };

const ETIQUETA_DESGLOSE: Record<keyof Recomendacion["desglose"], [string, number]> = {
  habilidad: ["Habilidad", 40],
  red: ["Tu red", 25],
  reputacion: ["Reputación", 20],
  presupuesto: ["Tarifa", 10],
  disponibilidad: ["Disponibilidad", 5],
};

const relacion = (r: Recomendacion) =>
  r.relacion === "directo" ? "En tu red" : r.relacion === "segundo_grado" ? `Lo conoce ${r.conector}` : "Fuera de tu red";

const ESTADO_ENVIO: Record<string, string> = {
  accepted: "Enviado a WhatsApp",
  sent: "Enviado",
  delivered: "Entregado",
  read: "Leído",
  failed: "No se pudo entregar",
};

export function Vincular() {
  const { id } = useParams();
  const det = useApi<DetalleNodo>(`/nodos/${id}`);
  const recs = useApi<Recomendacion[]>(`/nodos/${id}/recomendaciones`);
  const wa = useApi<EstadoWhatsapp>("/integraciones/whatsapp");
  const [params] = useSearchParams();
  const [pestana, setPestana] = useState<"ia" | "whatsapp">(params.get("via") === "whatsapp" ? "whatsapp" : "ia");
  const [elegido, setElegido] = useState<string | null>(null);
  const [proponerA, setProponerA] = useState<Recomendacion | null>(null);
  const [enviada, setEnviada] = useState<{ propuesta: Propuesta; rec: Recomendacion } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const detalle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (params.get("via") === "whatsapp") setTimeout(() => detalle.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }, [params]);

  if (det.error) return <Aviso tipo="error">{det.error}</Aviso>;
  if (!det.datos) return <Cargando />;
  const { nodo, cajita, resumen } = det.datos;
  const yaVinculado = !["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(nodo.estado);
  const candidatos = recs.datos ?? [];
  const actual = candidatos.find((r) => r.usuario.id === elegido) ?? candidatos[0];

  const irA = (p: "ia" | "whatsapp") => {
    setPestana(p);
    setTimeout(() => detalle.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  async function responder(aceptar: boolean) {
    if (!enviada) return;
    try {
      await api.post(`/propuestas/${enviada.propuesta.id}/${aceptar ? "aceptar" : "rechazar"}`, {}, enviada.rec.usuario.id);
      setAviso({ tipo: "ok", texto: aceptar ? `${enviada.rec.usuario.nombre} aceptó. Ya puedes reservar el pago.` : `${enviada.rec.usuario.nombre} rechazó la propuesta.` });
      setEnviada(null);
      await Promise.all([det.recargar(), recs.recargar()]);
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "Error" });
    }
  }

  return (
    <>
      <Recorrido paso={4} cajitaId={cajita.id} nodoId={nodo.id} />
      <div className="migas">
        <Link to={`/cajitas/${cajita.id}`}>{cajita.titulo}</Link> / <Link to={`/nodos/${nodo.id}`}>{nodo.titulo}</Link> / Vincular
      </div>
      <div className="cabecera-pagina">
        <span className="etiqueta">Vincular nodo</span>
        <h1>¿Quién recibe este pago?<BotonAyuda /></h1>
        <p className="muted">
          «{nodo.titulo}» · <strong>{usd(nodo.montoUsd, true)}</strong> · entrega hasta el {fecha(nodo.fechaLimite)}
          {nodo.habilidad ? ` · necesitas: ${NOMBRE_HABILIDAD[nodo.habilidad].toLowerCase()}` : ""}
        </p>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {yaVinculado && (
        <Aviso tipo="ok">
          Este nodo ya tiene quién reciba el pago: {nodo.beneficiario?.nombre}. <Link to={`/nodos/${nodo.id}`}>Ir a la liberación del pago →</Link>
        </Aviso>
      )}

      {enviada && (
        <section className="tarjeta resaltada">
          <span className="etiqueta">Propuesta enviada</span>
          <h3>Le enviaste la propuesta a {enviada.rec.usuario.nombre}</h3>
          <p className="muted">Le llega en su app Belo. Respuesta de {enviada.rec.usuario.nombre.split(" ")[0]}:</p>
          <div className="botones">
            <button className="boton" onClick={() => responder(true)}>{enviada.rec.usuario.nombre.split(" ")[0]} acepta</button>
            <button className="boton secundario" onClick={() => responder(false)}>{enviada.rec.usuario.nombre.split(" ")[0]} rechaza</button>
          </div>
        </section>
      )}

      {!yaVinculado && (
        <>
          <div className="vincular-grid">
            <section className="tarjeta red-tarjeta">
              <div className="fila-entre">
                <div>
                  <span className="etiqueta">IA de Belo · tu red de contactos</span>
                  <h2>Personas para este nodo</h2>
                </div>
                <span className="pildora">{candidatos.length} recomendadas</span>
              </div>
              {recs.error && <Aviso tipo="error">{recs.error}</Aviso>}
              {!recs.datos ? (
                <Cargando texto="La IA de Belo está buscando en tu red…" />
              ) : (
                <RedCandidatos nodo={nodo} candidatos={candidatos} elegido={actual?.usuario.id} onElegir={setElegido} onInvitar={() => irA("whatsapp")} />
              )}
              <div className="leyenda">
                <span><i style={{ background: "var(--menta)" }} />En tu red</span>
                <span><i style={{ background: "var(--violeta)" }} />Segundo grado</span>
                <span><i style={{ background: "var(--gris-claro)" }} />Fuera de tu red</span>
                <span>El número es la afinidad (0 a 100)</span>
              </div>
            </section>

            <div className="columna opciones-vinculo">
              <section className="tarjeta opcion-vinculo">
                <span className="opcion-numero">Opción 1 · IA de Belo</span>
                <h3>Recomendado de tu red</h3>
                {actual ? (
                  <>
                    <div className="persona grande">
                      <Avatar usuario={actual.usuario} tam={50} />
                      <div className="crece">
                        <strong>{actual.usuario.nombre}</strong>
                        <small>{actual.usuario.ciudad} · {actual.usuario.habilidades.map((h) => NOMBRE_HABILIDAD[h]).join(", ")}</small>
                        <small>{relacion(actual)}{actual.usuario.calificacion ? ` · ★ ${actual.usuario.calificacion.toFixed(1)}` : ""}</small>
                      </div>
                      <div className="puntaje" title="Afinidad de 0 a 100"><strong>{actual.puntaje}</strong><small>/100</small></div>
                    </div>
                    <ul className="razones">
                      {actual.razones.slice(0, 3).map((x) => <li key={x}><Icono nombre="check" tam={14} /> {x}</li>)}
                    </ul>
                    <div className="botones">
                      <button className="boton" onClick={() => setProponerA(actual)}><Icono nombre="enviar" tam={18} /> Enviar propuesta</button>
                      <button className="boton secundario" onClick={() => irA("ia")}>Ver análisis</button>
                    </div>
                  </>
                ) : recs.datos ? (
                  <p className="muted">No encontramos a nadie con esa habilidad en tu red. Invita a alguien por WhatsApp.</p>
                ) : (
                  <Cargando />
                )}
              </section>

              <section className="tarjeta opcion-vinculo wa">
                <span className="opcion-numero">Opción 2 · Invitar por WhatsApp</span>
                <h3>¿Conoces a alguien que aún no está en Belo?</h3>
                <p className="muted chico">
                  Le llega un mensaje personalizado con el propósito, cuánto recibe y cuándo. Al aceptar abre su cuenta Belo y queda vinculado a este nodo.
                </p>
                <div className="botones">
                  <button className="boton menta" onClick={() => irA("whatsapp")}><Icono nombre="chat" tam={18} /> Invitar por WhatsApp</button>
                  {wa.datos?.modo === "meta" && <span className="pildora verde">WhatsApp Business conectado</span>}
                </div>
              </section>

              <div className="nota-custodia">
                <Icono nombre="candado" tam={16} />
                <span>El pago se reserva en tu cajita antes de que empiece y se libera solo cuando se cumple el nodo. Disponible hoy: <b>{usd(resumen.disponibleUsd, true)}</b></span>
              </div>
            </div>
          </div>

          <div ref={detalle} className="ancla">
            <div className="segmentado grande">
              <button className={pestana === "ia" ? "activo" : ""} onClick={() => setPestana("ia")}><Icono nombre="ia" tam={18} /> Análisis de la IA de Belo</button>
              <button className={pestana === "whatsapp" ? "activo" : ""} onClick={() => setPestana("whatsapp")}><Icono nombre="chat" tam={18} /> Invitar por WhatsApp</button>
            </div>
          </div>

          {pestana === "ia" ? (
            <section>
              <Aviso>
                La IA de Belo busca en tu red de contactos personas con la habilidad que necesitas y les da un puntaje explicable: habilidad, cercanía en tu red, reputación,
                tarifa y disponibilidad. Tú decides a quién enviarle la propuesta.
              </Aviso>
              {!recs.datos ? (
                <Cargando texto="Buscando en tu red…" />
              ) : candidatos.length === 0 ? (
                <Aviso tipo="alerta">No encontramos a nadie con esa habilidad en Belo. Invita a alguien por WhatsApp.</Aviso>
              ) : (
                <div className="recomendaciones">
                  {candidatos.map((r, i) => (
                    <article
                      key={r.usuario.id}
                      className={"tarjeta recomendacion" + (r.usuario.id === actual?.usuario.id ? " elegida" : "")}
                      onClick={() => setElegido(r.usuario.id)}
                    >
                      {i === 0 && <span className="cinta">Mejor coincidencia</span>}
                      <div className="rec-cabecera">
                        <Avatar usuario={r.usuario} tam={52} />
                        <div>
                          <h3>{r.usuario.nombre}</h3>
                          <small className="muted">{r.usuario.ciudad} · {r.usuario.habilidades.map((h) => NOMBRE_HABILIDAD[h]).join(", ")}</small>
                          <span className={"pildora " + (r.relacion === "directo" ? "verde" : r.relacion === "segundo_grado" ? "" : "gris")}>{relacion(r)}</span>
                        </div>
                        <div className="puntaje" title="Afinidad de 0 a 100">
                          <strong>{r.puntaje}</strong>
                          <small>/100</small>
                        </div>
                      </div>
                      <ul className="razones">
                        {r.razones.map((x) => <li key={x}><Icono nombre="check" tam={14} /> {x}</li>)}
                      </ul>
                      <div className="desglose">
                        {(Object.keys(ETIQUETA_DESGLOSE) as (keyof Recomendacion["desglose"])[]).map((k) => (
                          <div key={k} className="barra-desglose">
                            <span>{ETIQUETA_DESGLOSE[k][0]}</span>
                            <div><i style={{ width: `${(r.desglose[k] / ETIQUETA_DESGLOSE[k][1]) * 100}%` }} /></div>
                            <b>{r.desglose[k]}</b>
                          </div>
                        ))}
                      </div>
                      <button className="boton ancho" onClick={(e) => { e.stopPropagation(); setProponerA(r); }}><Icono nombre="enviar" tam={18} /> Enviar propuesta</button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <InvitarWhatsapp
              nodoId={nodo.id}
              habilidad={nodo.habilidad}
              montoUsd={nodo.montoUsd}
              nodoTitulo={nodo.titulo}
              disponibleUsd={resumen.disponibleUsd}
              meta={wa.datos?.modo === "meta"}
              onInvitado={() => det.recargar()}
            />
          )}
        </>
      )}

      {proponerA && (
        <PropuestaModal
          rec={proponerA}
          nodo={det.datos}
          onCerrar={() => setProponerA(null)}
          onEnviada={async (p) => {
            setEnviada({ propuesta: p, rec: proponerA });
            setProponerA(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
            await Promise.all([det.recargar(), recs.recargar()]);
          }}
        />
      )}
    </>
  );
}

function PropuestaModal({ rec, nodo, onCerrar, onEnviada }: { rec: Recomendacion; nodo: DetalleNodo; onCerrar: () => void; onEnviada: (p: Propuesta) => void }) {
  const n = nodo.nodo;
  const [mensaje, setMensaje] = useState(
    `Hola, ${rec.usuario.nombre.split(" ")[0]}. Soy ${nodo.dueno.nombre.split(" ")[0]} y estoy armando «${nodo.cajita.titulo}». ` +
      `Te propongo «${n.titulo}» por ${usd(n.montoUsd)}, con entrega hasta el ${fecha(n.fechaLimite)}. ` +
      `El pago se reserva en mi cajita antes de que empieces y se libera cuando se cumpla: ${n.condicion.toLowerCase()}.`,
  );
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setEnviando(true);
    setError(null);
    try {
      onEnviada(await api.post<Propuesta>(`/nodos/${n.id}/propuestas`, { freelancerId: rec.usuario.id, mensaje }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={`Propuesta para ${rec.usuario.nombre}`} abierto onCerrar={onCerrar}>
      <div className="form">
        <div className="persona">
          <Avatar usuario={rec.usuario} />
          <div><strong>{rec.usuario.nombre}</strong><small>Afinidad {rec.puntaje}/100 · {rec.usuario.tarifaHoraUsd ? `US$ ${rec.usuario.tarifaHoraUsd}/h` : "sin tarifa"}</small></div>
        </div>
        <label className="campo">
          <span>Mensaje</span>
          <textarea rows={5} value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={500} />
        </label>
        {nodo.resumen.disponibleUsd < n.montoUsd && (
          <Aviso tipo="alerta">Hoy tienes {usd(nodo.resumen.disponibleUsd)} disponibles. Para reservar el pago cuando acepte necesitas {usd(n.montoUsd)}.</Aviso>
        )}
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="acciones-form">
          <button className="boton secundario" onClick={onCerrar}>Cancelar</button>
          <button className="boton" onClick={enviar} disabled={enviando}>{enviando ? "Enviando…" : "Enviar propuesta"}</button>
        </div>
      </div>
    </Modal>
  );
}

interface PropsInvitar {
  nodoId: string;
  nodoTitulo: string;
  montoUsd: number;
  habilidad?: Habilidad;
  disponibleUsd: number;
  meta: boolean;
  onInvitado: () => void;
}

function InvitarWhatsapp({ nodoId, nodoTitulo, montoUsd, habilidad, disponibleUsd, meta, onInvitado }: PropsInvitar) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [oficio, setOficio] = useState<Habilidad>(habilidad ?? "desarrollo_app");
  const [tono, setTono] = useState<Tono>("cercano");
  const [vista, setVista] = useState("");
  const [creada, setCreada] = useState<InvitacionCreada | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const r = await api.post<{ mensaje: string }>("/invitaciones/vista-previa", { nodoId, nombre: nombre.trim().length >= 2 ? nombre : "amigo", oficio, tono });
        setVista(r.mensaje);
      } catch {
        /* la vista previa es opcional */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [nodoId, nombre, oficio, tono]);

  const telefonoValido = telefono.replace(/\D/g, "").length >= 10;

  async function registrar(): Promise<InvitacionCreada | null> {
    setError(null);
    try {
      const inv = creada ?? (await api.post<InvitacionCreada>(`/nodos/${nodoId}/invitaciones`, { nombre, telefono, oficio, tono }));
      setCreada(inv);
      onInvitado();
      return inv;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      return null;
    }
  }

  async function abrirWhatsapp() {
    // La ventana se abre antes de esperar a la API para que el navegador no la bloquee.
    const ventana = window.open("", "_blank");
    if (ventana) ventana.opener = null;
    const inv = await registrar();
    if (inv && ventana) ventana.location.href = inv.enlaceWhatsapp;
    else ventana?.close();
  }

  async function enviarPorMeta() {
    setEnviando(true);
    const inv = await registrar();
    if (inv) {
      try {
        const r = await api.post<Invitacion>(`/invitaciones/${inv.id}/enviar`);
        setCreada({ ...inv, ...r });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error");
      }
    }
    setEnviando(false);
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      setError("No se pudo copiar. Selecciona el texto y cópialo a mano.");
    }
  }

  const mensaje = creada?.mensaje ?? vista;
  // El dominio de la vista previa es el del link que de verdad se envía (viene en el mensaje).
  const enlace = creada?.enlace ?? mensaje.match(/https?:\/\/\S+/)?.[0] ?? `${window.location.origin}/unirse/…`;
  const dominio = enlace.replace(/^https?:\/\//, "").split("/")[0];

  return (
    <div className="whatsapp-grid">
      <section className="tarjeta form">
        <span className="opcion-numero">Opción 2 · Invitación personalizada</span>
        <h3>Invita a alguien que todavía no está en Belo</h3>
        <p className="muted chico">El mensaje le explica el propósito, cuánto recibe, cuándo y que el pago se reserva antes de que empiece.</p>
        <div className="campos-dos">
          <label className="campo">
            <span>Nombre</span>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Valeria Patiño" maxLength={60} disabled={!!creada} />
          </label>
          <label className="campo">
            <span>Celular {meta ? "(con indicativo del país)" : "(opcional)"}</span>
            <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="+57 300 000 0000" maxLength={20} inputMode="tel" disabled={!!creada} />
          </label>
        </div>
        <label className="campo">
          <span>¿Qué hace?</span>
          <select value={oficio} onChange={(e) => setOficio(e.target.value as Habilidad)} disabled={!!creada}>
            {(Object.keys(NOMBRE_HABILIDAD) as Habilidad[]).map((h) => <option key={h} value={h}>{NOMBRE_HABILIDAD[h]}</option>)}
          </select>
        </label>
        <div className="campo">
          <span>Tono del mensaje</span>
          <div className="segmentado">
            <button type="button" className={tono === "cercano" ? "activo" : ""} onClick={() => setTono("cercano")} disabled={!!creada}>Cercano</button>
            <button type="button" className={tono === "profesional" ? "activo" : ""} onClick={() => setTono("profesional")} disabled={!!creada}>Profesional</button>
          </div>
        </div>
        {disponibleUsd <= 0 && <Aviso tipo="alerta">Tu cajita no tiene saldo disponible: aporta antes de reservar el pago.</Aviso>}
        {error && <Aviso tipo="error">{error}</Aviso>}

        {!creada?.envio && (
          <div className="botones">
            {meta && (
              <button className="boton menta" disabled={nombre.trim().length < 2 || !telefonoValido || enviando} onClick={enviarPorMeta}>
                <Icono nombre="enviar" tam={18} /> {enviando ? "Enviando…" : "Enviar por WhatsApp Business"}
              </button>
            )}
            <button className={meta ? "boton secundario" : "boton menta"} disabled={nombre.trim().length < 2} onClick={abrirWhatsapp}>
              <Icono nombre="chat" tam={18} /> {creada ? "Abrir WhatsApp otra vez" : "Abrir WhatsApp y elegir contacto"}
            </button>
            {!creada && <button className="boton secundario" disabled={nombre.trim().length < 2} onClick={registrar}>Solo registrar</button>}
          </div>
        )}
        {meta && !telefonoValido && !creada && <p className="muted chico">Para el envío automático escribe el celular completo, con indicativo (ej. +57).</p>}

        {creada && (
          <Aviso tipo="ok">
            Invitación registrada con el código <strong>{creada.codigo}</strong>.
            {creada.envio?.canal === "meta"
              ? ` Estado en WhatsApp: ${ESTADO_ENVIO[creada.envio.estado ?? ""] ?? creada.envio.estado}.`
              : " WhatsApp se abre sin número: eliges el contacto tú."}
            <div className="botones">
              <Link className="boton secundario chico" to={`/unirse/${creada.codigo}`}>Ver lo que recibe la persona invitada</Link>
            </div>
          </Aviso>
        )}
      </section>

      <section className="telefono-chat" aria-label="Vista previa del mensaje">
        <div className="chat-cabecera">
          <span className="avatar" style={{ background: "#25a884", width: 36, height: 36 }}>{(nombre.trim()[0] ?? "?").toUpperCase()}</span>
          <div><strong>{nombre || "Contacto"}</strong><small>{telefono || "Vista previa del mensaje"}</small></div>
        </div>
        <div className="chat-cuerpo">
          <div className="burbuja" key={tono}>
            <div className="vista-enlace">
              <div className="vista-enlace-img">
                <span><small>Recibes al cumplir</small><strong>{usd(montoUsd)}</strong></span>
                <img src="/logo.svg" alt="" width={34} height={34} />
              </div>
              <div className="vista-enlace-texto">
                <b>Te invitan a «{nodoTitulo}»</b>
                <small>Acepta, abre tu cuenta Belo y recibe el pago al cumplir · {dominio}</small>
              </div>
            </div>
            {mensaje.split("\n").map((l, i) => <p key={i}>{l}</p>)}
            <span className="hora">ahora ✓✓</span>
          </div>
          <div className="burbuja entrante" style={{ marginTop: 8 }}>
            <p>¿Y cómo sé que me pagan? 🤔</p>
            <span className="hora" style={{ color: "#8696a0" }}>ahora</span>
          </div>
          <div className="burbuja" style={{ marginTop: 8 }}>
            <p>{RESPUESTA_PAGO}</p>
            <span className="hora">ahora ✓✓</span>
          </div>
        </div>
        <div className="chat-pie">
          <div className="botones">
            <button className="boton secundario" onClick={() => copiar(mensaje)}>{copiado ? "¡Copiado!" : "Copiar mensaje"}</button>
            <button className="boton secundario" onClick={() => copiar(RESPUESTA_PAGO)}>Copiar respuesta a «¿cómo sé que me pagan?»</button>
          </div>
        </div>
      </section>
    </div>
  );
}
