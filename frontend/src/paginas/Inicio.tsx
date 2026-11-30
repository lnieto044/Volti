import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { type Inicio as DatosInicio, type ItemFeed } from "../api";
import { AporteFormulario, CajitaFormulario } from "../componentes/Formularios";
import { Avatar, Aviso, Bandera, Cargando, Cifra, Progreso, Stat } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Recorrido } from "../componentes/Recorrido";
import { RedNodos } from "../componentes/RedNodos";
import { Globo, abrirVerificador } from "../componentes/Social";
import { useSesion } from "../sesion";
import { CATEGORIA, PAISES, PLAZO, enMoneda, fecha, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";
import { PendienteHoy } from "../componentes/Avisos";

const TONO: Record<string, string> = { ok: "verde", alerta: "ambar", info: "", error: "rojo" };

function ItemActividad({ x }: { x: ItemFeed }) {
  return (
    <li className="feed-item">
      {x.tipo === "alerta" ? (
        <span className="alerta-icono">!</span>
      ) : x.usuario ? (
        <Avatar usuario={x.usuario} tam={40} />
      ) : (
        <span className="avatar-texto">{x.iniciales || "$"}</span>
      )}
      <div className="lista-texto">
        <strong>{x.titulo}</strong>
        <small>{x.detalle}</small>
      </div>
      {x.etiqueta ? (
        <span className={`pildora ${TONO[x.etiqueta.tono]}`}>{x.etiqueta.texto}</span>
      ) : x.montoUsd !== undefined ? (
        <span className={x.montoUsd >= 0 && x.tipo !== "cuota" ? "monto entra" : "monto"} style={x.tipo === "cuota" ? { color: "var(--menta)" } : undefined}>
          {x.tipo === "cuota" ? "" : x.montoUsd >= 0 ? "+ " : "− "}{usd(Math.abs(x.montoUsd))}
        </span>
      ) : null}
    </li>
  );
}

export function Inicio() {
  const { refrescar, pais } = useSesion();
  const { datos, error, recargar } = useApi<DatosInicio>("/inicio");
  const [aportar, setAportar] = useState<{ monto?: number; cajita?: string } | null>(null);
  const [nuevaCajita, setNuevaCajita] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const navegar = useNavigate();

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { usuario, principal, cajitas, social, feed, ultimoIngreso } = datos;
  const intencionPrimero = cajitas.length > 0;
  const g = social?.grupo;
  const pq = social?.proximaCuota;
  const moneda = PAISES[pais]?.moneda;

  const actualizar = async () => {
    setAportar(null);
    setAviso("Aporte hecho. La plata quedó en tu cajita, dentro de Belo.");
    await Promise.all([recargar(), refrescar()]);
  };

  // ---------- Cajitas con intención (diseño de Ana) ----------
  const r = principal?.resumen;
  const nodoPendiente = principal?.nodos.find((n) => ["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(n.estado));
  const pagados = principal?.nodos.filter((n) => n.estado === "liberado" || n.estado === "cumplido").length ?? 0;
  const meses = r ? Math.max(1, Math.round((new Date(r.cajita.fechaObjetivo).getTime() - new Date(r.cajita.fechaInicio).getTime()) / (30.4 * 86400000))) : 0;
  const aporteMes = r ? (r.cajita.aporte.frecuencia === "quincenal" ? r.cajita.aporte.montoUsd * 2 : r.cajita.aporte.frecuencia === "semanal" ? Math.round(r.cajita.aporte.montoUsd * 4.33) : r.cajita.aporte.montoUsd) : 0;

  const bloqueIntencion = principal && r ? (
    <>
      <div className="stats-cuatro">
        <Stat destacado etiqueta="Saldo en tu cuenta Belo" valor={<Cifra valor={usuario.saldoUsd} />} />
        <Stat etiqueta="Cobro recibido" valor={ultimoIngreso ? usd(ultimoIngreso.montoUsd) : "—"} sub={ultimoIngreso ? ultimoIngreso.descripcion.split(" · ")[0].replace(/^Cobro de /, "de ") : undefined} />
        <Stat etiqueta="Próximo aporte" valor={usd(r.cajita.aporte.montoUsd)} sub={`el ${fecha(r.cajita.aporte.proximaFecha, false)}`} />
        <Stat etiqueta="Pagados" valor={`${pagados} de ${principal.nodos.length}`} sub="nodos con el check cumplido" />
      </div>
      <div className="acciones-intencion">
        <button className="accion" onClick={() => navegar("/ingreso")}><span><Icono nombre="objetivo" /></span>Intención</button>
        <button className="accion" onClick={() => navegar(`/cajitas/${r.cajita.id}`)}><span><Icono nombre="red" /></span>Red</button>
        <button className="accion" onClick={() => navegar(nodoPendiente ? `/nodos/${nodoPendiente.id}/vincular?via=whatsapp` : "/referidos")}><span><Icono nombre="chat" /></span>Invitar</button>
        <button className="accion" onClick={abrirVerificador}><span><Icono nombre="escudo" /></span>Verificar</button>
      </div>
      <div className="inicio-grid">
        <section className="tarjeta red-tarjeta">
          <div className="fila-entre">
            <div>
              <span className="etiqueta">Mapa de entregas · {CATEGORIA[r.cajita.categoria]}</span>
              <h2>{r.cajita.titulo}</h2>
            </div>
            <Link to={`/cajitas/${r.cajita.id}`} className="boton secundario chico">Ver mapa</Link>
          </div>
          <RedNodos resumen={r} nodos={principal.nodos} compacto onSeleccionar={(id) => navegar(`/nodos/${id}`)} />
          <div className="fila-entre">
            <span className="muted chico">{PLAZO[r.plazo]} · meta {fecha(r.cajita.fechaObjetivo)}</span>
            <span className="pildora">{r.avancePct}% juntado</span>
          </div>
        </section>
        <div className="columna">
          <section className="tarjeta">
            <div className="fila-entre">
              <h3>Actividad reciente</h3>
              <Link to="/movimientos" className="boton secundario chico">Ver todo</Link>
            </div>
            <ul className="lista">
              {feed.slice(0, 4).map((x) => <ItemActividad key={x.id} x={x} />)}
              {!feed.length && <li className="muted">Sin movimientos todavía.</li>}
            </ul>
          </section>
          <section className="tarjeta aporta-mes">
            <div className="fila-entre">
              <h3>¡Este mes aportas {usd(aporteMes)}!</h3>
              <span className="pildora">{PLAZO[r.plazo]} · {meses} meses</span>
            </div>
            <Progreso valor={r.avancePct} color={r.cajita.color} />
            <p className="muted chico">{usd(r.depositadoUsd)} de {usd(r.cajita.metaUsd)} · la plata queda bloqueada en la cajita, dentro de Belo, y se libera a cada nodo al cumplir su check.</p>
            <div className="botones">
              <button className="boton" onClick={() => setAportar({ cajita: r.cajita.id, monto: r.cajita.aporte.montoUsd })}>Aportar este mes</button>
              {nodoPendiente && <Link className="boton secundario" to={`/nodos/${nodoPendiente.id}/vincular`}>Vincular «{nodoPendiente.titulo}»</Link>}
            </div>
          </section>
          {cajitas.length > 1 && (
            <section className="tarjeta">
              <div className="fila-entre"><h3>Tus otras cajitas</h3><Link to="/cajitas" className="enlace-chico">Ver todas</Link></div>
              <div className="cajitas-mini" style={{ gridTemplateColumns: "1fr" }}>
                {cajitas.filter((c) => c.cajita.id !== r.cajita.id).slice(0, 2).map((c) => (
                  <Link key={c.cajita.id} to={`/cajitas/${c.cajita.id}`} className="cajita-mini">
                    <span className="punto-color" style={{ background: c.cajita.color }} />
                    <div><strong>{c.cajita.titulo}</strong><small>{PLAZO[c.plazo]} · {c.nodosCompletos}/{c.nodosTotal} nodos</small><Progreso valor={c.avancePct} color={c.cajita.color} /></div>
                    <span className="monto">{usd(c.depositadoUsd)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  ) : (
    <section className="tarjeta vacio">
      <Icono nombre="objetivo" tam={40} />
      <h2>Dale un propósito a tu próximo ingreso</h2>
      <p className="muted">Crea una cajita con intención y divídela en nodos: cada paso con su monto, su plazo y quién lo cumple.</p>
      <div className="botones" style={{ justifyContent: "center" }}>
        <Link to="/cajitas/nueva" className="boton">Crear mi cajita con intención</Link>
        <button className="boton secundario" onClick={() => setNuevaCajita(true)}>Cajita rápida</button>
      </div>
    </section>
  );

  // ---------- Cajita social con líder (vista 1) ----------
  const bloqueSocial = social && g ? (
    <div className="inicio-social">
      <div className="columna">
        <section className="tarjeta globo-tarjeta" data-guia="globo">
          <Globo miembros={social.miembros} grupoId={social.grupo.grupo.id} />
        </section>
        <section className="tarjeta cajita-social-tarjeta">
          <div className="cabeza">
            <span className="icono-caja"><Icono nombre="alcancia" tam={24} /></span>
            <div className="crece">
              <strong>Cajita «{g.grupo.nombre}»</strong>
              <small>Líder {g.lider.nombre} · {g.miembrosCount} {g.grupo.tipo === "familia" ? "personas" : "freelancers"} · {g.paises.length} países</small>
            </div>
            <Link to={`/mi-cajita/${g.grupo.id}`} className="boton secundario chico">Ver cajita</Link>
          </div>
          <div className="turno-titulo">
            <h2>
              {social.recibeEsteMes ? "¡Este mes recibes tú!" : g.receptor ? `Este mes recibe ${g.receptor.nombre.split(" ")[0]}` : "Pozo del mes"}
              <small>{usd(g.grupo.cuotaUsd * g.grupo.personas)}</small>
            </h2>
            <span className="pildora verde">Turno {g.grupo.turnoActual} de {g.grupo.personas}</span>
          </div>
          <Progreso valor={(g.grupo.turnoActual / g.grupo.personas) * 100} />
          <div className="banderas-fila">
            <span className="banderas">{g.paises.map((p) => <Bandera key={p} pais={p} tam={20} />)}</span>
            <span className="muted chico">{g.pagadas} de {g.total} pagaron · reserva {usd(g.reserva.disponibleUsd)}</span>
          </div>
        </section>
      </div>
      <div className="columna">
        {!intencionPrimero && (
          <>
            <div className="stats-tres">
              <Stat destacado etiqueta="Saldo en tu cuenta Belo" valor={<Cifra valor={usuario.saldoUsd} />} />
              <Stat etiqueta={moneda === "PEN" ? "En soles" : moneda === "USD" ? "En dólares" : `En ${moneda ?? "tu moneda"}`} valor={enMoneda(usuario.saldoUsd, pais)} />
              <Stat etiqueta="Próxima cuota" valor={pq ? usd(pq.cuotaUsd, true) : "Al día"} sub={pq ? `vence ${fecha(pq.vence, false)}` : undefined} />
            </div>
            <div className="acciones-cuatro">
              <button className="accion" onClick={() => navegar("/mi-cajita")}><span><Icono nombre="alcancia" /></span>Cajita</button>
              <button className="accion" onClick={() => navegar("/garantia")}><span><Icono nombre="escudo" /></span>Garantía</button>
              <button className="accion" onClick={() => navegar("/lider")}><span><Icono nombre="lider" /></span>Crear</button>
              <button className="accion" onClick={abrirVerificador}><span><Icono nombre="verificar" /></span>Verificar</button>
            </div>
          </>
        )}
        <section className="tarjeta">
          <div className="fila-entre">
            <h3>{intencionPrimero ? `Tu cajita social · turno ${g.grupo.turnoActual} de ${g.grupo.personas}` : "Actividad reciente"}</h3>
            <Link to={intencionPrimero ? `/mi-cajita/${g.grupo.id}` : "/movimientos"} className="boton secundario chico">{intencionPrimero ? "Ver cajita" : "Ver todo"}</Link>
          </div>
          {intencionPrimero ? (
            <ul className="lineas">
              <li><span>Próxima cuota</span><strong>{pq ? `${usd(pq.totalUsd)} · ${fecha(pq.vence, false)}` : "Al día"}</strong></li>
              <li><span>Pozo de este mes</span><span>{usd(g.grupo.cuotaUsd * g.grupo.personas)}{g.receptor ? ` para ${g.receptor.nombre.split(" ")[0]}` : ""}</span></li>
              <li><span>Reserva solidaria</span><span>{usd(g.reserva.disponibleUsd)}</span></li>
              <li><span>Tu turno</span><span>{g.miTurno ?? "por sortear"}</span></li>
            </ul>
          ) : (
            <ul className="lista">
              {feed.map((x) => <ItemActividad key={x.id} x={x} />)}
              {!feed.length && <li className="muted">Sin movimientos todavía.</li>}
            </ul>
          )}
        </section>
      </div>
    </div>
  ) : (
    <section className="tarjeta resaltada">
      <div className="fila-entre">
        <div>
          <span className="etiqueta">Cajitas sociales con líder</span>
          <h2>Ahorra en grupo con turnos, reserva solidaria y líder</h2>
          <p className="muted" style={{ margin: 0 }}>De 5 a 12 personas, cuota fija en dólares digitales y cada turno recibe el pozo completo. Sin intereses.</p>
        </div>
        <div className="botones">
          <Link to="/lider" className="boton">Armar una cajita</Link>
          <button className="boton secundario" onClick={abrirVerificador}>Verificar una invitación</button>
        </div>
      </div>
    </section>
  );

  return (
    <>
      {intencionPrimero && <Recorrido paso={1} cajitaId={r?.cajita.id} nodoId={nodoPendiente?.id} />}
      <div className="cabecera-pagina">
        <span className="etiqueta">Dentro de tu cuenta Belo</span>
        <h1>Hola, {usuario.nombre.split(" ")[0]}<BotonAyuda /></h1>
        <p className="muted">
          {intencionPrimero ? "Te llegó un cobro. Dirígelo a tu propósito" : "Juntos, más cerca y sin fronteras"} · tu belotag: <span className="saludo-tag">{usuario.belotag}</span>
        </p>
      </div>

      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
      <PendienteHoy />

      {intencionPrimero ? (
        <>
          {bloqueIntencion}
          <div className="seccion-titulo">
            <div><span className="etiqueta">Cajitas sociales con líder</span><h2>Ahorro en grupo</h2></div>
          </div>
          {bloqueSocial}
        </>
      ) : (
        <>
          {bloqueSocial}
          <div className="seccion-titulo">
            <div><span className="etiqueta">Cajitas con intención</span><h2>Del ingreso al propósito, en red</h2></div>
            <Link to="/ingreso" className="boton secundario chico"><Icono nombre="billete" tam={16} /> Te llegó plata</Link>
          </div>
          {bloqueIntencion}
        </>
      )}

      <CajitaFormulario abierto={nuevaCajita} onCerrar={() => setNuevaCajita(false)} onCreada={(d) => navegar(`/cajitas/${d.resumen.cajita.id}?nuevo=1`)} />
      {aportar && (
        <AporteFormulario
          abierto
          cajitas={cajitas}
          cajitaInicial={aportar.cajita}
          montoInicial={aportar.monto}
          saldoUsd={usuario.saldoUsd}
          onCerrar={() => setAportar(null)}
          onHecho={actualizar}
        />
      )}
    </>
  );
}
