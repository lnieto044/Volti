import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type Inicio as DatosInicio, type ItemFeed } from "../api";
import { AporteFormulario, CajitaFormulario } from "../componentes/Formularios";
import { Avatar, Aviso, Bandera, Cargando, Cifra, Progreso, Stat } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { RedNodos } from "../componentes/RedNodos";
import { Globo, abrirVerificador } from "../componentes/Social";
import { useSesion } from "../sesion";
import { CATEGORIA, PAISES, PLAZO, enMoneda, fecha, usd, useApi } from "../util";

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
  const [cobrando, setCobrando] = useState(false);
  const navegar = useNavigate();

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { usuario, principal, cajitas, porRecibir, proximoAporte, social, feed } = datos;
  const enCajitas = cajitas.reduce((s, c) => s + c.depositadoUsd, 0);
  const pq = social?.proximaCuota;
  const g = social?.grupo;
  const moneda = PAISES[pais]?.moneda;

  async function recibirPago() {
    setCobrando(true);
    await api.post("/billetera/ingresos", { montoUsd: 1200, descripcion: "Cobro de Atlas Studio (España) · cuenta virtual USD" });
    await refrescar();
    navegar("/ingreso");
  }

  const actualizar = async () => {
    setAportar(null);
    setAviso("Aporte hecho. La plata quedó en tu cajita, dentro de Belo.");
    await Promise.all([recargar(), refrescar()]);
  };

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Dentro de tu cuenta Belo</span>
        <h1>Hola, {usuario.nombre.split(" ")[0]}</h1>
        <p className="muted">Juntos, más cerca y sin fronteras · tu belotag: <span className="saludo-tag">{usuario.belotag}</span></p>
      </div>

      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}

      {/* Vista 1: la cajita social con su red de personas y la actividad del grupo */}
      {social && g ? (
        <div className="inicio-social">
          <div className="columna">
            <section className="tarjeta globo-tarjeta">
              <Globo miembros={social.miembros} />
            </section>
            <section className="tarjeta cajita-social-tarjeta">
              <div className="cabeza">
                <span className="icono-caja"><Icono nombre="alcancia" tam={24} /></span>
                <div className="crece">
                  <strong>Cajita «{g.grupo.nombre}»</strong>
                  <small>Líder {g.lider.nombre} · {g.miembrosCount} {g.grupo.tipo === "familia" ? "personas" : "freelancers"} · {g.paises.length} países</small>
                </div>
                <Link to="/mi-cajita" className="boton secundario chico">Ver cajita</Link>
              </div>
              <div className="turno-titulo">
                <h2>
                  {social.recibeEsteMes ? "¡Este mes recibís vos!" : g.receptor ? `Este mes recibe ${g.receptor.nombre.split(" ")[0]}` : "Pozo del mes"}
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
            <section className="tarjeta">
              <div className="fila-entre">
                <h3>Actividad reciente</h3>
                <Link to="/movimientos" className="boton secundario chico">Ver todo</Link>
              </div>
              <ul className="lista">
                {feed.map((x) => <ItemActividad key={x.id} x={x} />)}
                {!feed.length && <li className="muted">Sin movimientos todavía.</li>}
              </ul>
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
      )}

      {/* Cajitas con intención: del ingreso al propósito, en red */}
      <div className="seccion-titulo">
        <div>
          <span className="etiqueta">Cajitas con intención</span>
          <h2>Del ingreso al propósito, en red</h2>
        </div>
        <div className="botones">
          <button className="boton secundario chico" onClick={recibirPago} disabled={cobrando}><Icono nombre="billete" tam={16} /> {cobrando ? "Registrando…" : "Recibir un cobro"}</button>
          <Link to="/cajitas/nueva" className="boton chico"><Icono nombre="mas" tam={16} /> Nueva cajita con intención</Link>
        </div>
      </div>

      <div className="inicio-grid">
        <section className="tarjeta red-tarjeta">
          {principal ? (
            <>
              <div className="fila-entre">
                <div>
                  <span className="etiqueta">Cajita con intención · {CATEGORIA[principal.resumen.cajita.categoria]}</span>
                  <h2>{principal.resumen.cajita.titulo}</h2>
                </div>
                <Link to={`/cajitas/${principal.resumen.cajita.id}`} className="boton secundario chico">Ver mapa</Link>
              </div>
              <RedNodos resumen={principal.resumen} nodos={principal.nodos} compacto onSeleccionar={(id) => navegar(`/nodos/${id}`)} />
              <div className="fila-entre">
                <span className="muted chico">{PLAZO[principal.resumen.plazo]} · meta {fecha(principal.resumen.cajita.fechaObjetivo)}</span>
                <span className="pildora">{principal.resumen.avancePct}% juntado</span>
              </div>
              <Progreso valor={principal.resumen.avancePct} color={principal.resumen.cajita.color} />
            </>
          ) : (
            <div className="vacio">
              <Icono nombre="objetivo" tam={40} />
              <h2>Dale un propósito a tu próximo ingreso</h2>
              <p className="muted">Crea una cajita con intención y divídela en nodos: cada paso con su monto, su plazo y quién lo cumple.</p>
              <Link to="/cajitas/nueva" className="boton">Crear mi cajita con intención</Link>
            </div>
          )}
        </section>

        <div className="columna">
          <div className="stats-grid">
            <Stat destacado etiqueta="En tus cajitas con intención" valor={<Cifra valor={enCajitas} formato={(v) => usd(Math.round(v))} />} sub={`${cajitas.length} ${cajitas.length === 1 ? "cajita" : "cajitas"} · dentro de Belo`} />
            <Stat etiqueta="Por recibir" valor={<Cifra valor={porRecibir.totalUsd} formato={(v) => usd(Math.round(v))} />} sub={porRecibir.cantidad ? `${porRecibir.cantidad} pagos · ${usd(porRecibir.aseguradoUsd)} reservados` : "Sin pagos pendientes"} />
            <Stat etiqueta="Referidos" valor={`${datos.referidos.aceptadas} de ${datos.referidos.enviadas}`} sub="invitaciones aceptadas" />
          </div>

          <div className="acciones-rapidas">
            <button className="accion" onClick={() => navegar("/ingreso")}><span><Icono nombre="billete" /></span>Te llegó plata</button>
            <button className="accion" onClick={() => principal && navegar(`/cajitas/${principal.resumen.cajita.id}?nuevo=1`)} disabled={!principal}><span><Icono nombre="red" /></span>Nuevo nodo</button>
            <button className="accion" onClick={() => setAportar({})} disabled={!cajitas.length}><span><Icono nombre="alcancia" /></span>Aportar</button>
            <button className="accion" onClick={() => setNuevaCajita(true)}><span><Icono nombre="objetivo" /></span>Cajita rápida</button>
          </div>

          {proximoAporte && (
            <div className="banner">
              <div>
                <strong>¡Vas muy bien!</strong>
                <span>Tu próximo aporte de {usd(proximoAporte.montoUsd)} a «{proximoAporte.titulo}» es el {fecha(proximoAporte.fecha, false)}.</span>
              </div>
              <button className="boton blanco chico" onClick={() => setAportar({ cajita: proximoAporte.cajitaId, monto: proximoAporte.montoUsd })}>Aportar ya</button>
            </div>
          )}

          {cajitas.length > 1 && (
            <section className="tarjeta">
              <div className="fila-entre">
                <h3>Tus cajitas con intención</h3>
                <Link to="/cajitas" className="enlace-chico">Ver todas</Link>
              </div>
              <div className="cajitas-mini" style={{ gridTemplateColumns: "1fr" }}>
                {cajitas.slice(0, 3).map((c) => (
                  <Link key={c.cajita.id} to={`/cajitas/${c.cajita.id}`} className="cajita-mini">
                    <span className="punto-color" style={{ background: c.cajita.color }} />
                    <div>
                      <strong>{c.cajita.titulo}</strong>
                      <small>{PLAZO[c.plazo]} · {c.nodosCompletos}/{c.nodosTotal} nodos</small>
                      <Progreso valor={c.avancePct} color={c.cajita.color} />
                    </div>
                    <span className="monto">{usd(c.depositadoUsd)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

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
