import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type AccionHito, type DetallePool, type HitoVista } from "../api";
import { Avatar, Aviso, Cargando, Stat } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { useSesion } from "../sesion";
import { ESTADO_HITO, cop, fecha, useApi } from "../util";
import { FlujoPool } from "./Proyectos";
import { BotonAyuda } from "../componentes/AyudaModulo";

const TONO: Record<string, string> = { ok: "verde", alerta: "ambar", info: "", error: "rojo" };
const COLORES = ["#5b3df5", "#0f9f74", "#e0679a", "#f08a24", "#0891b2", "#7c3aed", "#ca8a04", "#2f7bff"];
const TEXTO_ACCION: Record<AccionHito, string> = {
  fondear: "Fondear el hito con el aliado",
  entregar: "Marcar el hito como entregado",
  aprobar: "Aprobar y ordenar el pago",
  disputar: "Pedir ajustes (congela solo este hito)",
  resolver: "Ya está resuelto: volver a revisión",
};

function diasHasta(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}

export function Proyecto() {
  const { id } = useParams();
  const { usuario, cambiar, refrescar } = useSesion();
  const { datos, error, setDatos } = useApi<DetallePool>(`/pools/${id}`);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const p = datos.pool;
  const yo = datos.equipo.find((i) => i.usuarioId === usuario?.id);

  async function accion(h: HitoVista, a: AccionHito) {
    let motivo: string | undefined;
    if (a === "disputar") {
      motivo = window.prompt("¿Qué falta para aprobar el hito? El equipo lo verá.") ?? undefined;
      if (!motivo) return;
    }
    if (a === "aprobar" && !window.confirm(`¿Aprobar «${h.titulo}»? El aliado paga a cada integrante su parte y Belo cobra ${cop(Math.round((h.montoCop * p.comisionPct) / 100))} de comisión.`)) return;
    setTrabajando(true);
    try {
      setDatos(await api.post<DetallePool>(`/pools/${p.id}/hitos/${h.id}/${a}`, { motivo }));
      setAviso({ tipo: "ok", texto: a === "aprobar" ? "Hito aprobado: el aliado pagó a cada integrante su parte por Bre-B." : a === "fondear" ? "Hito fondeado con el aliado: el equipo ya sabe que la plata existe." : a === "entregar" ? "Hito entregado. El cliente tiene 5 días hábiles para aprobar; si no responde, se aprueba solo." : "Listo." });
      refrescar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "Error" });
    } finally {
      setTrabajando(false);
    }
  }

  async function aceptar() {
    setDatos(await api.post<DetallePool>(`/pools/${p.id}/aceptar`));
    setAviso({ tipo: "ok", texto: "Aceptaste tu parte del reparto." });
  }

  return (
    <>
      <div className="migas"><Link to="/proyectos">Project Pool</Link> / {p.nombre}</div>
      <div className="cabecera-pagina fila-entre">
        <div>
          <span className="etiqueta">Project Pool · {p.estado === "cerrado" ? "cerrado" : "activo"}</span>
          <h1>{p.nombre}<BotonAyuda /></h1>
          <p className="muted">{p.descripcion} Cliente: {datos.cliente.nombre} · líder: {datos.lider.nombre} · custodia: {p.aliado}.</p>
        </div>
        {datos.rol !== "ninguno" && <span className="pildora">{datos.rol === "cliente" ? "Eres el cliente" : datos.rol === "lider" ? "Eres el líder" : "Estás en el equipo"}</span>}
      </div>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {datos.pendientesAceptar > 0 && (
        <Aviso tipo="alerta">
          Falta que {datos.pendientesAceptar} {datos.pendientesAceptar === 1 ? "integrante acepte" : "integrantes acepten"} el reparto antes de empezar.
          {yo && !yo.aceptado && <div className="botones"><button className="boton chico" onClick={aceptar}>Aceptar mi parte ({yo.porcentaje} %)</button></div>}
        </Aviso>
      )}

      <div className="stats-cuatro">
        <Stat destacado etiqueta="Presupuesto del proyecto" valor={cop(p.presupuestoCop)} sub={`${datos.hitosTotal} hitos · ${p.duracionMeses} meses`} />
        <Stat etiqueta="Fondeado con el aliado" valor={cop(datos.fondeadoCop)} />
        <Stat etiqueta="Pagado al equipo" valor={cop(datos.pagadoCop)} color="var(--menta)" />
        <Stat etiqueta={`Comisión de Belo (${p.comisionPct.toLocaleString("es-CO")} %)`} valor={cop(datos.comisionCop)} sub="A cargo del cliente" />
      </div>

      <div className="dos-tarjetas">
        <section className="tarjeta">
          <h3>Equipo y reparto</h3>
          <div className="reparto-barra">
            {datos.equipo.map((i, k) => <span key={i.id} style={{ width: `${i.porcentaje}%`, background: COLORES[k % COLORES.length] }} title={`${i.usuario.nombre} ${i.porcentaje} %`} />)}
          </div>
          <ul className="lista">
            {datos.equipo.map((i, k) => (
              <li key={i.id}>
                <span className="punto-color" style={{ background: COLORES[k % COLORES.length] }} />
                <Avatar usuario={i.usuario} tam={32} />
                <div className="lista-texto">
                  <strong>{i.usuario.nombre} · {i.porcentaje} %</strong>
                  <small>{i.rol}{i.coordinacionPct ? ` (incluye ${i.coordinacionPct} % de coordinación)` : ""} · llave Bre-B {i.llaveBreB}</small>
                </div>
                <span className="monto" style={{ textAlign: "right" }}>{cop(i.cobradoCop)}<br /><small className="muted">de {cop(i.totalCop)}</small></span>
              </li>
            ))}
          </ul>
        </section>
        <section className="tarjeta">
          <h3>Quién hace qué</h3>
          <ul className="lineas">
            <li><span><strong>Cliente</strong> · fondea los hitos, aprueba entregables y paga la comisión</span><span className="muted">No paga a cada uno por separado</span></li>
            <li><span><strong>Líder</strong> · arma el equipo, propone el reparto y entrega</span><span className="muted">No recibe la plata de los demás</span></li>
            <li><span><strong>Integrantes</strong> · aceptan su parte, entregan y cobran directo</span><span className="muted">No dependen del líder</span></li>
            <li><span><strong>Belo</strong> · contrato, reparto, hitos, órdenes de pago y reportes</span><span className="muted">No custodia ni paga fondos</span></li>
            <li><span><strong>Aliado regulado</strong> · custodia, paga y aplica sus controles</span><span className="muted">No define el reparto</span></li>
          </ul>
        </section>
      </div>

      <div className="seccion-titulo"><h2>Hitos</h2></div>
      <div className="hitos">
        {datos.hitos.map((h) => {
          const e = ESTADO_HITO[h.estado];
          return (
            <article key={h.id} className={`hito ${h.estado}`}>
              <div className="hito-cabeza">
                <div>
                  <span className="opcion-numero">Hito {h.numero} · vence {fecha(h.fechaLimite)}</span>
                  <h3>{h.titulo} · {cop(h.montoCop)}</h3>
                  <small className="muted">Criterio de aceptación: {h.criterio}</small>
                </div>
                <span className={`pildora ${TONO[e.tono]}`}>{e.texto}</span>
              </div>
              {h.estado === "entregado" && h.venceAprobacion && (
                <p style={{ margin: "10px 0 0" }}><span className="cuenta-regresiva"><Icono nombre="reloj" tam={14} /> Se aprueba solo en {diasHasta(h.venceAprobacion)} días si el cliente no responde ({fecha(h.venceAprobacion)})</span></p>
              )}
              {h.estado === "en_disputa" && h.disputa && <Aviso tipo="alerta">Congelado solo este hito: {h.disputa}</Aviso>}
              {h.pagos.length > 0 && (
                <div className="pagos-hito">
                  {h.pagos.map((pg) => {
                    const i = datos.equipo.find((x) => x.usuarioId === pg.usuarioId);
                    return i ? <span key={pg.usuarioId} className="pago-chip"><Avatar usuario={i.usuario} tam={24} /> {i.usuario.nombre.split(" ")[0]} · {cop(pg.montoCop)}</span> : null;
                  })}
                  <span className="pago-chip"><Icono nombre="rayo" tam={16} /> Comisión Belo · {cop(h.comisionCop)}</span>
                  {h.pagadoEn && <small className="muted" style={{ alignSelf: "center" }}>Pagado el {fecha(h.pagadoEn)}{h.aprobadoAuto ? " · aprobado automáticamente" : ""}</small>}
                </div>
              )}
              {h.acciones.length > 0 && (
                <div className="botones" style={{ marginTop: 12 }}>
                  {h.acciones.map((a) => (
                    <button key={a} className={a === "disputar" || a === "resolver" ? "boton secundario" : "boton"} disabled={trabajando} onClick={() => accion(h, a)}>{TEXTO_ACCION[a]}</button>
                  ))}
                </div>
              )}
              {h.acciones.length === 0 && ["por_fondear", "entregado", "en_disputa"].includes(h.estado) && datos.rol !== "cliente" && (
                <p className="muted chico" style={{ marginTop: 10 }}>
                  Lo hace el cliente.{" "}
                  <button className="boton enlace chico" onClick={() => cambiar(datos.cliente.id)}>Cambiar al perfil de {datos.cliente.nombre}</button>
                </p>
              )}
              {h.acciones.length === 0 && h.estado === "fondeado" && datos.rol !== "lider" && (
                <p className="muted chico" style={{ marginTop: 10 }}>
                  Lo entrega el líder.{" "}
                  <button className="boton enlace chico" onClick={() => cambiar(datos.lider.id)}>Cambiar al perfil de {datos.lider.nombre}</button>
                </p>
              )}
            </article>
          );
        })}
      </div>

      <section className="tarjeta" style={{ marginTop: 18 }}>
        <h3>Flujo del dinero</h3>
        <FlujoPool />
      </section>
    </>
  );
}
