import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, type DetalleCajita, type NodoConVinculo } from "../api";
import { Avatar, Aviso, Cargando, Estado, Progreso, Stat } from "../componentes/Basicos";
import { AporteFormulario } from "../componentes/Formularios";
import { Icono } from "../componentes/Icono";
import { NodoFormulario } from "../componentes/NodoFormulario";
import { RedNodos } from "../componentes/RedNodos";
import { Recorrido } from "../componentes/Recorrido";
import { useSesion } from "../sesion";
import { CATEGORIA, ESTADO, NOMBRE_HABILIDAD, PLAZO, TIPO_NODO, aporteMensualTexto, fecha, requiereBeneficiario, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

export function Cajita() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { usuario, refrescar } = useSesion();
  const { datos, error, recargar, setDatos } = useApi<DetalleCajita>(`/cajitas/${id}`);
  const [sel, setSel] = useState<string | null>(null);
  const [vista, setVista] = useState<"red" | "lista">("red");
  const [form, setForm] = useState<{ nodo?: NodoConVinculo } | null>(null);
  const [aportar, setAportar] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const navegar = useNavigate();

  useEffect(() => {
    if (params.get("nuevo") === "1") {
      setForm({});
      params.delete("nuevo");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { resumen, nodos, dueno } = datos;
  const c = resumen.cajita;
  const esDueno = usuario?.id === c.duenoId;
  const nodoSel = nodos.find((n) => n.id === sel) ?? null;
  const visibles = nodos.filter((n) => n.estado !== "cancelado");

  async function programado() {
    try {
      const d = await api.post<DetalleCajita>(`/cajitas/${c.id}/aporte-programado`);
      setDatos(d);
      setAviso({ tipo: "ok", texto: `Se ejecutó tu aporte programado de ${usd(c.aporte.montoUsd)}.` });
      refrescar();
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "Error" });
    }
  }

  return (
    <>
      <Recorrido paso={3} cajitaId={c.id} nodoId={nodos.find((n) => ["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(n.estado))?.id} />
      <div className="migas"><Link to="/cajitas">Mis cajitas</Link> / {c.titulo}</div>
      <div className="cabecera-pagina fila-entre">
        <div>
          <span className="etiqueta">Mapa de entregas · {CATEGORIA[c.categoria]} · {PLAZO[resumen.plazo]}</span>
          <h1>{c.titulo}<BotonAyuda /></h1>
          <p className="muted">{c.descripcion || "Cada nodo es un paso para lograr este propósito."}</p>
        </div>
        {esDueno && (
          <div className="botones">
            <button className="boton secundario" onClick={() => setAportar(true)} disabled={c.estado === "cumplida"}>Aportar</button>
            <button className="boton" onClick={() => setForm({})} disabled={c.estado === "cumplida"}>+ Nuevo nodo</button>
          </div>
        )}
      </div>

      {!esDueno && <Aviso>Estás viendo la cajita de {dueno.nombre}. Solo su dueña o dueño puede editarla.</Aviso>}
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <div className="stats-grid cuatro">
        <Stat destacado etiqueta="Juntado" valor={usd(resumen.depositadoUsd)} sub={`${resumen.avancePct}% de ${usd(Math.max(c.metaUsd, resumen.totalNodosUsd))}`} />
        <Stat etiqueta="Disponible para reservar" valor={usd(resumen.disponibleUsd)} color="var(--menta)" />
        <Stat etiqueta="Reservado en nodos" valor={usd(resumen.reservadoUsd)} />
        <Stat etiqueta="Ya pagado" valor={usd(resumen.pagadoUsd)} />
      </div>

      <div className="cajita-grid">
        <section className="tarjeta">
          <div className="fila-entre">
            <h3>Red de nodos</h3>
            <div className="segmentado">
              <button className={vista === "red" ? "activo" : ""} onClick={() => setVista("red")}>Red</button>
              <button className={vista === "lista" ? "activo" : ""} onClick={() => setVista("lista")}>Lista</button>
            </div>
          </div>
          {vista === "red" ? (
            <>
              <RedNodos resumen={resumen} nodos={nodos} seleccionado={sel} onSeleccionar={setSel} onNuevo={esDueno && c.estado !== "cumplida" ? () => setForm({}) : undefined} />
              <div className="leyenda">
                {(["liberado", "fondeado", "entregado", "vinculado", "por_vincular", "pendiente"] as const).map((e) => (
                  <span key={e}><i style={{ background: ESTADO[e].color }} />{ESTADO[e].texto}</span>
                ))}
                <span><i className="flecha-leyenda" />Depende de</span>
              </div>
            </>
          ) : (
            <div className="tabla-envoltura">
              <table className="tabla">
                <thead>
                  <tr><th>Nodo</th><th>Tipo</th><th className="num">Monto</th><th>Fecha límite</th><th>Quién recibe</th><th>Estado</th></tr>
                </thead>
                <tbody>
                  {visibles.map((n) => (
                    <tr key={n.id} className={"clic" + (sel === n.id ? " sel" : "")} onClick={() => setSel(n.id)}>
                      <td data-l="Nodo"><strong>{n.titulo}</strong></td>
                      <td data-l="Tipo">{TIPO_NODO[n.tipo].texto}</td>
                      <td data-l="Monto" className="num">{n.montoUsd ? usd(n.montoUsd) : "—"}</td>
                      <td data-l="Fecha límite">{fecha(n.fechaLimite)}</td>
                      <td data-l="Quién recibe">{n.beneficiario?.nombre ?? (requiereBeneficiario(n.tipo) ? "Por definir" : "—")}</td>
                      <td data-l="Estado"><Estado estado={n.estado} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="columna">
          {nodoSel ? (
            <section className="tarjeta panel-nodo">
              <div className="fila-entre">
                <Estado estado={nodoSel.estado} />
                <button className="boton-icono" onClick={() => setSel(null)} aria-label="Cerrar"><Icono nombre="cerrar" /></button>
              </div>
              <h3>{nodoSel.titulo}</h3>
              <p className="muted chico">{TIPO_NODO[nodoSel.tipo].texto}{nodoSel.habilidad ? ` · ${NOMBRE_HABILIDAD[nodoSel.habilidad]}` : ""}</p>
              <ul className="lineas">
                {nodoSel.montoUsd > 0 && <li><span>Monto</span><strong>{usd(nodoSel.montoUsd, true)}</strong></li>}
                <li><span>Fecha límite</span><span>{fecha(nodoSel.fechaLimite)}</span></li>
                <li><span>Condición</span><span className="derecha">{nodoSel.condicion}</span></li>
                {nodoSel.checklist.length > 0 && <li><span>Lista</span><span>{nodoSel.checklist.filter((i) => i.hecho).length} de {nodoSel.checklist.length}</span></li>}
              </ul>
              {nodoSel.beneficiario ? (
                <div className="persona">
                  <Avatar usuario={nodoSel.beneficiario} />
                  <div><strong>{nodoSel.beneficiario.nombre}</strong><small>Recibe el pago · {nodoSel.beneficiario.ciudad}</small></div>
                </div>
              ) : requiereBeneficiario(nodoSel.tipo) ? (
                <Aviso tipo="alerta">Este nodo todavía no tiene quién reciba el pago.</Aviso>
              ) : null}
              <div className="botones columna-botones">
                {esDueno && ["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(nodoSel.estado) && (
                  <button className="boton" onClick={() => navegar(`/nodos/${nodoSel.id}/vincular`)}><Icono nombre="ia" tam={18} /> ¿Quién recibe este pago?</button>
                )}
                <button className={"boton" + (["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(nodoSel.estado) && esDueno ? " secundario" : "")} onClick={() => navegar(`/nodos/${nodoSel.id}`)}>
                  Ver detalle y liberación
                </button>
                {esDueno && !["liberado", "cumplido", "cancelado"].includes(nodoSel.estado) && (
                  <button className="boton secundario" onClick={() => setForm({ nodo: nodoSel })}><Icono nombre="editar" tam={18} /> Editar nodo</button>
                )}
              </div>
            </section>
          ) : (
            <section className="tarjeta">
              <h3>Elige un nodo</h3>
              <p className="muted">Toca un nodo de la red para ver quién recibe el pago, su estado y qué falta para liberarlo. Con el nodo «+» creas uno nuevo.</p>
            </section>
          )}

          <section className="tarjeta">
            <h3>Plan de ahorro</h3>
            <ul className="lineas">
              <li><span>Aporte programado</span><strong>{c.aporte.activo ? aporteMensualTexto(c.aporte.montoUsd, c.aporte.frecuencia) : "Sin aporte"}</strong></li>
              {c.aporte.activo && <li><span>Próximo aporte</span><span>{fecha(c.aporte.proximaFecha)}</span></li>}
              <li><span>Meta</span><span>{fecha(c.fechaObjetivo)} · {resumen.mesesRestantes} meses</span></li>
              <li>
                <span>Al ritmo actual</span>
                <span className={resumen.proyeccion.aTiempo ? "ok" : "alerta"}>
                  {resumen.proyeccion.fechaEstimada ? fecha(resumen.proyeccion.fechaEstimada) : "Sin proyección"}
                </span>
              </li>
              <li><span>Custodia</span><span className="derecha"><Icono nombre="candado" tam={14} /> {c.custodio}</span></li>
            </ul>
            <Progreso valor={resumen.avancePct} color={c.color} />
            {esDueno && c.aporte.activo && c.estado !== "cumplida" && (
              <button className="boton secundario ancho" onClick={programado}>Ejecutar aporte programado ahora</button>
            )}
          </section>
        </aside>
      </div>

      <NodoFormulario
        abierto={!!form}
        cajitaId={c.id}
        colorCajita={c.color}
        nodos={nodos}
        nodo={form?.nodo}
        onCerrar={() => setForm(null)}
        onGuardado={(d) => {
          setForm(null);
          setSel(d.nodo.id);
          setAviso({ tipo: "ok", texto: `Nodo «${d.nodo.titulo}» guardado.` });
          recargar();
        }}
      />
      {aportar && usuario && (
        <AporteFormulario
          abierto
          cajitas={[resumen]}
          cajitaInicial={c.id}
          saldoUsd={usuario.saldoUsd}
          onCerrar={() => setAportar(false)}
          onHecho={() => {
            setAportar(false);
            setAviso({ tipo: "ok", texto: "Aporte hecho." });
            recargar();
            refrescar();
          }}
        />
      )}
    </>
  );
}
