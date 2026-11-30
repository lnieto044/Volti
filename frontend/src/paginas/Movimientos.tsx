import { useState } from "react";
import type { Movimiento, Pagina, TipoMovimiento } from "../api";
import { Aviso, Cargando } from "../componentes/Basicos";
import { MOVIMIENTO, fecha, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const TIPOS: (TipoMovimiento | "")[] = ["", "ingreso", "aporte", "liberacion", "recibido", "comision"];

export function Movimientos() {
  const [tipo, setTipo] = useState<TipoMovimiento | "">("");
  const [pagina, setPagina] = useState(1);
  const [todos, setTodos] = useState(false);
  const { datos, error } = useApi<Pagina<Movimiento>>(`/movimientos?pagina=${pagina}&tam=15${tipo ? `&tipo=${tipo}` : ""}${todos ? "&todos=1" : ""}`);
  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.tam)) : 1;

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Historial</span>
        <h1>Movimientos<BotonAyuda /></h1>
        <p className="muted">Ingresos en dólares, aportes a cajitas, pagos liberados, comisiones y pagos recibidos.</p>
      </div>
      <div className="filtros">
        <div className="chips">
          {TIPOS.map((t) => (
            <button key={t || "todos"} className={"chip" + (tipo === t ? " activa" : "")} onClick={() => { setTipo(t); setPagina(1); }}>
              {t ? MOVIMIENTO[t] : "Todos"}
            </button>
          ))}
        </div>
        <label className="interruptor">
          <input type="checkbox" checked={todos} onChange={(e) => { setTodos(e.target.checked); setPagina(1); }} />
          Ver los de toda la red
        </label>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {!datos ? (
        <Cargando />
      ) : (
        <section className="tarjeta">
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Descripción</th><th>Tipo</th><th className="num">Monto</th></tr></thead>
              <tbody>
                {datos.items.map((m) => (
                  <tr key={m.id}>
                    <td data-l="Fecha">{fecha(m.fecha)}</td>
                    <td data-l="Descripción"><strong>{m.descripcion}</strong>{todos && <small className="muted"> · {m.usuarioId}</small>}</td>
                    <td data-l="Tipo"><span className="pildora gris">{MOVIMIENTO[m.tipo]}</span></td>
                    <td data-l="Monto" className={"num " + (m.montoUsd >= 0 ? "ok" : "")}>{m.montoUsd >= 0 ? "+" : "−"} {usd(Math.abs(m.montoUsd), true)}</td>
                  </tr>
                ))}
                {!datos.items.length && <tr><td colSpan={4} className="muted">Sin movimientos con este filtro.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="paginacion">
            <span className="muted chico">{datos.total} movimientos</span>
            <div className="botones">
              <button className="boton secundario chico" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
              <span className="chico">{pagina} de {paginas}</span>
              <button className="boton secundario chico" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
