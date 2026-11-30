import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ResumenCajita } from "../api";
import { Aviso, Cargando, Progreso } from "../componentes/Basicos";
import { CajitaFormulario } from "../componentes/Formularios";
import { CATEGORIA, PLAZO, fecha, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

export function Cajitas() {
  const { datos, error } = useApi<ResumenCajita[]>("/cajitas");
  const [nueva, setNueva] = useState(false);
  const navegar = useNavigate();

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;

  return (
    <>
      <div className="cabecera-pagina fila-entre">
        <div>
          <span className="etiqueta">Cajitas con intención</span>
          <h1>Mis cajitas<BotonAyuda /></h1>
          <p className="muted">Cada cajita tiene un propósito, una meta y un plazo. Sus nodos son los pasos para lograrlo.</p>
        </div>
        <button className="boton" onClick={() => setNueva(true)}>+ Nueva cajita</button>
      </div>

      {!datos.length && <Aviso>Todavía no tienes cajitas. Crea la primera con el botón «Nueva cajita».</Aviso>}

      <div className="grilla-cajitas">
        {datos.map((r) => (
          <Link key={r.cajita.id} to={`/cajitas/${r.cajita.id}`} className="tarjeta cajita-tarjeta" style={{ borderTopColor: r.cajita.color }}>
            <div className="fila-entre">
              <span className="etiqueta">{CATEGORIA[r.cajita.categoria]}</span>
              <span className={"pildora " + (r.cajita.estado === "cumplida" ? "verde" : r.cajita.estado === "pausada" ? "gris" : "")}>
                {r.cajita.estado === "cumplida" ? "Cumplida" : r.cajita.estado === "pausada" ? "Pausada" : PLAZO[r.plazo]}
              </span>
            </div>
            <h3>{r.cajita.titulo}</h3>
            <div className="cajita-montos">
              <strong>{usd(r.depositadoUsd)}</strong>
              <span className="muted">de {usd(Math.max(r.cajita.metaUsd, r.totalNodosUsd))}</span>
            </div>
            <Progreso valor={r.avancePct} color={r.cajita.color} />
            <div className="cajita-datos">
              <span><b>{r.nodosCompletos}/{r.nodosTotal}</b> nodos</span>
              <span><b>{usd(r.disponibleUsd)}</b> disponible</span>
              <span>Meta: <b>{fecha(r.cajita.fechaObjetivo)}</b></span>
            </div>
            {r.cajita.estado === "activa" && (
              <small className={r.proyeccion.aTiempo ? "ok" : "alerta"}>
                {r.proyeccion.fechaEstimada
                  ? r.proyeccion.aTiempo
                    ? `Al ritmo actual llegas el ${fecha(r.proyeccion.fechaEstimada)}`
                    : `Al ritmo actual llegas el ${fecha(r.proyeccion.fechaEstimada)}: sube tu aporte`
                  : "Activa un aporte programado para llegar a la meta"}
              </small>
            )}
          </Link>
        ))}
      </div>

      <CajitaFormulario abierto={nueva} onCerrar={() => setNueva(false)} onCreada={(d) => navegar(`/cajitas/${d.resumen.cajita.id}?nuevo=1`)} />
    </>
  );
}
