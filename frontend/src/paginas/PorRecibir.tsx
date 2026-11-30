import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type Nodo, type PorRecibir as DatosPorRecibir, type Propuesta, type UsuarioPublico } from "../api";
import { Avatar, Aviso, Cargando, Estado, Stat } from "../componentes/Basicos";
import { useSesion } from "../sesion";
import { fecha, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

interface Recibida {
  propuesta: Propuesta;
  nodo: Nodo;
  cajita: { id: string; titulo: string };
  dueno: UsuarioPublico;
}

export function PorRecibir() {
  const { usuario, cambiar, refrescar } = useSesion();
  const { datos, error, recargar } = useApi<DatosPorRecibir>("/por-recibir");
  const props = useApi<Recibida[]>("/propuestas/recibidas");
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos || !usuario) return <Cargando />;
  const sinPagos = !datos.pendientes.length && !datos.recibidos.length && !props.datos?.length;

  async function responder(p: Recibida, aceptar: boolean) {
    try {
      await api.post(`/propuestas/${p.propuesta.id}/${aceptar ? "aceptar" : "rechazar"}`);
      setAviso({ tipo: "ok", texto: aceptar ? `Aceptaste «${p.nodo.titulo}». ${p.dueno.nombre.split(" ")[0]} ya puede reservar el pago.` : "Rechazaste la propuesta." });
      await Promise.all([recargar(), props.recargar()]);
      refrescar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "Error" });
    }
  }

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Pagos comprometidos</span>
        <h1>Por recibir<BotonAyuda /></h1>
        <p className="muted">Los pagos que te deben por los nodos donde trabajas. Cuando el monto está reservado, sabes que la plata existe antes de empezar.</p>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {sinPagos ? (
        <section className="tarjeta vacio-explica">
          <h3>{usuario.nombre.split(" ")[0]}, todavía no te deben pagos por trabajos</h3>
          <p className="muted">Aquí ves la plata que te van a pagar por un trabajo y si ya está apartada antes de que empieces. Así no trabajas sin saber si te van a pagar.</p>
          <ol className="pasos-lista">
            <li><span className="num-circulo">1</span><div><strong>Te proponen un trabajo</strong><small>Alguien con una cajita con intención te ofrece una tarea con monto y fecha. La aceptas o la rechazas.</small></div></li>
            <li><span className="num-circulo">2</span><div><strong>La plata queda apartada</strong><small>Antes de que empieces, quien te contrata reserva el pago en Belo. Aquí lo ves como «asegurado».</small></div></li>
            <li><span className="num-circulo">3</span><div><strong>Entregas y cobras</strong><small>Cuando aprueba tu entrega, la plata pasa a tu cuenta y la ves en «Recibido».</small></div></li>
          </ol>
          {datos.ejemplos.length > 0 && (
            <div className="vacio-ejemplo">
              <span>Míralo con un ejemplo real:</span>
              <div className="botones">
                {datos.ejemplos.map((f, i) => (
                  <button key={f.id} className={`boton${i ? " secundario" : ""}`} onClick={() => cambiar(f.id)}>Ver como {f.nombre}</button>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="stats-grid cuatro">
          <Stat destacado etiqueta="Te deben por tu trabajo" valor={usd(datos.totalComprometidoUsd)} sub={`${datos.pendientes.length} ${datos.pendientes.length === 1 ? "pago pendiente" : "pagos pendientes"}`} />
          <Stat etiqueta="Ya apartado (asegurado)" valor={usd(datos.totalAseguradoUsd)} color="var(--menta)" sub="La plata ya existe" />
          <Stat etiqueta="Falta apartar" valor={usd(datos.totalComprometidoUsd - datos.totalAseguradoUsd)} sub={datos.totalComprometidoUsd - datos.totalAseguradoUsd > 0 ? "No empieces hasta que esté apartado" : undefined} />
          <Stat etiqueta="Ya recibido" valor={usd(datos.totalRecibidoUsd)} />
        </div>
      )}

      {!!props.datos?.length && (
        <section className="tarjeta">
          <h3>Propuestas que te llegaron</h3>
          <ul className="lista">
            {props.datos.map((p) => (
              <li key={p.propuesta.id} className="lista-propuesta">
                <Avatar usuario={p.dueno} tam={38} />
                <div className="lista-texto">
                  <strong>{p.nodo.titulo} · {usd(p.propuesta.montoUsd)}</strong>
                  <small>{p.dueno.nombre} · «{p.cajita.titulo}» · entrega {fecha(p.nodo.fechaLimite)}</small>
                  <small className="cita">{p.propuesta.mensaje}</small>
                </div>
                <div className="botones">
                  <button className="boton chico" onClick={() => responder(p, true)}>Aceptar</button>
                  <button className="boton secundario chico" onClick={() => responder(p, false)}>Rechazar</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {datos.pendientes.length > 0 && (
        <section className="tarjeta">
          <h3>Pagos pendientes</h3>
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead><tr><th>Nodo</th><th>Quién paga</th><th className="num">Monto</th><th>Entrega</th><th>Estado</th><th /></tr></thead>
              <tbody>
                {datos.pendientes.map((p) => (
                  <tr key={p.nodo.id}>
                    <td data-l="Nodo"><strong>{p.nodo.titulo}</strong><br /><small className="muted">{p.cajita.titulo}</small></td>
                    <td data-l="Quién paga">{p.dueno.nombre}</td>
                    <td data-l="Monto" className="num">{usd(p.nodo.montoUsd, true)}</td>
                    <td data-l="Entrega">{fecha(p.nodo.fechaLimite)}</td>
                    <td data-l="Estado"><Estado estado={p.nodo.estado} />{p.asegurado && <small className="ok"> · asegurado</small>}</td>
                    <td data-l=""><Link to={`/nodos/${p.nodo.id}`} className="enlace-chico">Abrir</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {datos.totalAseguradoUsd > 0 && (
      <section className="tarjeta resaltada">
        <span className="etiqueta">Constancia</span>
        <h3>Tus pagos comprometidos te respaldan</h3>
        <p className="muted">
          Con los pagos reservados puedes mostrar ingresos futuros verificables (por ejemplo, a un aliado financiero) sin esperar a cobrar. VOLTI no presta plata:
          solo te da el registro, y tú decides con quién compartirlo.
        </p>
        <button className="boton secundario" onClick={() => window.print()}>Imprimir constancia</button>
      </section>
      )}

      {datos.recibidos.length > 0 && (
        <section className="tarjeta">
          <h3>Pagos recibidos</h3>
          <ul className="lista">
            {datos.recibidos.slice(0, 12).map((p) => (
              <li key={p.nodo.id}>
                <Avatar usuario={p.dueno} tam={32} />
                <div className="lista-texto"><strong>{p.nodo.titulo}</strong><small>{p.dueno.nombre} · {p.cajita.titulo}</small></div>
                <span className="monto entra">+ {usd(p.nodo.montoUsd, true)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {usuario.habilidades.length > 0 && (
        <label className="proteccion tarjeta" style={{ padding: "14px 16px" }}>
          <div>
            <strong>Disponible para proyectos</strong>
            <small>Solo apareces en las recomendaciones de la IA de Belo si lo activas. Nadie aparece sin haberlo aceptado.</small>
          </div>
          <span className="interruptor-v">
            <input
              type="checkbox"
              checked={usuario.disponibleProyectos !== false}
              onChange={async (e) => {
                await api.patch("/perfil", { disponibleProyectos: e.target.checked });
                refrescar();
              }}
            />
            <span />
          </span>
        </label>
      )}

    </>
  );
}
