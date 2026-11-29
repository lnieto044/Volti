import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type Inicio as DatosInicio } from "../api";
import { AporteFormulario, CajitaFormulario } from "../componentes/Formularios";
import { Aviso, Cargando, Cifra, Progreso, Stat } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { RedNodos } from "../componentes/RedNodos";
import { useSesion } from "../sesion";
import { CATEGORIA, MOVIMIENTO, PLAZO, fecha, usd, useApi } from "../util";

export function Inicio() {
  const { refrescar } = useSesion();
  const { datos, error, recargar } = useApi<DatosInicio>("/inicio");
  const [aportar, setAportar] = useState<{ monto?: number; cajita?: string } | null>(null);
  const [nuevaCajita, setNuevaCajita] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const navegar = useNavigate();

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { usuario, principal, cajitas, actividad, porRecibir, proximoAporte } = datos;
  const enCajitas = cajitas.reduce((s, c) => s + c.depositadoUsd, 0);

  async function recibirPago() {
    await api.post("/billetera/ingresos", { montoUsd: 500, descripcion: "Pago de cliente del exterior" });
    await Promise.all([recargar(), refrescar()]);
    setAviso("Te llegaron US$ 500 a tu cuenta Belo. ¿Hacia dónde los diriges?");
    setAportar({ monto: 300 });
  }

  const actualizar = async () => {
    setAportar(null);
    setAviso("Aporte hecho. La plata quedó en tu cajita.");
    await Promise.all([recargar(), refrescar()]);
  };

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Dentro de tu cuenta Belo</span>
        <h1>Hola, {usuario.nombre.split(" ")[0]}</h1>
        <p className="muted">Decide hacia dónde van tus ingresos y conecta a las personas que te ayudan a lograr cada propósito.</p>
      </div>

      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}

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
              <Icono nombre="cajitas" tam={40} />
              <h2>Todavía no tienes cajitas</h2>
              <p className="muted">Crea una cajita con un propósito y divídela en nodos.</p>
              <button className="boton" onClick={() => setNuevaCajita(true)}>Crear mi primera cajita</button>
            </div>
          )}
        </section>

        <div className="columna">
          <div className="stats-grid">
            <Stat destacado etiqueta="Saldo en tu cuenta Belo" valor={<Cifra valor={usuario.saldoUsd} />} sub="Disponible para usar o aportar" />
            <Stat etiqueta="En tus cajitas" valor={<Cifra valor={enCajitas} formato={(v) => usd(Math.round(v))} />} sub={`${cajitas.length} cajitas con intención`} />
            <Stat etiqueta="Por recibir" valor={<Cifra valor={porRecibir.totalUsd} formato={(v) => usd(Math.round(v))} />} sub={porRecibir.cantidad ? `${porRecibir.cantidad} pagos · ${usd(porRecibir.aseguradoUsd)} reservados` : "Sin pagos pendientes"} />
          </div>

          <div className="acciones-rapidas">
            <button className="accion" onClick={() => setNuevaCajita(true)}><span><Icono nombre="cajitas" /></span>Nueva cajita</button>
            <button className="accion" onClick={() => principal && navegar(`/cajitas/${principal.resumen.cajita.id}?nuevo=1`)} disabled={!principal}><span><Icono nombre="red" /></span>Nuevo nodo</button>
            <button className="accion" onClick={() => setAportar({})} disabled={!cajitas.length}><span><Icono nombre="alcancia" /></span>Aportar</button>
            <button className="accion" onClick={recibirPago}><span><Icono nombre="billete" /></span>Recibir pago</button>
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

          <section className="tarjeta">
            <div className="fila-entre">
              <h3>Actividad reciente</h3>
              <Link to="/movimientos" className="enlace-chico">Ver todo</Link>
            </div>
            <ul className="lista">
              {actividad.map((m) => (
                <li key={m.id}>
                  <span className={"icono-mov " + (m.montoUsd >= 0 ? "entra" : "sale")}>
                    <Icono nombre={m.montoUsd >= 0 ? "recibir" : m.tipo === "aporte" ? "alcancia" : "enviar"} tam={18} />
                  </span>
                  <div className="lista-texto">
                    <strong>{m.descripcion}</strong>
                    <small>{MOVIMIENTO[m.tipo]} · {fecha(m.fecha)}</small>
                  </div>
                  <span className={m.montoUsd >= 0 ? "monto entra" : "monto"}>{m.montoUsd >= 0 ? "+" : "−"} {usd(Math.abs(m.montoUsd), true)}</span>
                </li>
              ))}
              {!actividad.length && <li className="muted">Sin movimientos todavía.</li>}
            </ul>
          </section>
        </div>
      </div>

      {cajitas.length > 1 && (
        <section className="tarjeta">
          <div className="fila-entre">
            <h3>Tus cajitas</h3>
            <Link to="/cajitas" className="enlace-chico">Ver todas</Link>
          </div>
          <div className="cajitas-mini">
            {cajitas.map((c) => (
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
