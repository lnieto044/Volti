import { useState, type FormEvent } from "react";
import { api, ErrorApi, type DetalleNodo, type Habilidad, type IconoNodo, type Nodo, type TipoNodo } from "../api";
import { NOMBRE_HABILIDAD, TIPO_NODO, enDias, paraInput, requiereBeneficiario, usd } from "../util";
import { Aviso, Modal } from "./Basicos";
import { Icono } from "./Icono";

const ICONOS: IconoNodo[] = ["codigo", "diseno", "camara", "documento", "carrito", "alcancia", "megafono", "casa", "libro", "avion", "corazon", "check"];
const COLORES = ["#5B3DF5", "#0F9F74", "#E0679A", "#2F7BFF", "#F08A24", "#0891B2", "#C2410C", "#7C3AED"];
const ICONO_SUGERIDO: Partial<Record<Habilidad, IconoNodo>> = {
  desarrollo_app: "codigo", desarrollo_web: "codigo", diseno_marca: "diseno", fotografia: "camara", video: "camara",
  marketing_digital: "megafono", contabilidad: "documento", legal: "documento", traduccion: "libro", tutoria: "libro",
  construccion: "casa", logistica: "carrito",
};

interface Props {
  abierto: boolean;
  cajitaId: string;
  colorCajita: string;
  nodos: Nodo[];
  nodo?: Nodo; // si viene, se edita
  onCerrar: () => void;
  onGuardado: (d: DetalleNodo) => void;
}

export function NodoFormulario(props: Props) {
  if (!props.abierto) return null;
  return <Formulario {...props} key={props.nodo?.id ?? "nuevo"} />;
}

function Formulario({ cajitaId, colorCajita, nodos, nodo, onCerrar, onGuardado }: Props) {
  const editando = !!nodo;
  const [titulo, setTitulo] = useState(nodo?.titulo ?? "");
  const [tipo, setTipo] = useState<TipoNodo>(nodo?.tipo ?? "servicio");
  const [habilidad, setHabilidad] = useState<Habilidad>(nodo?.habilidad ?? "desarrollo_app");
  const [monto, setMonto] = useState(nodo ? String(nodo.montoUsd) : "");
  const [fechaLimite, setFechaLimite] = useState(nodo ? paraInput(nodo.fechaLimite) : enDias(45));
  const [dependeDe, setDependeDe] = useState<string[]>(nodo?.dependeDe ?? []);
  const [condicion, setCondicion] = useState(nodo?.condicion ?? "");
  const [descripcion, setDescripcion] = useState(nodo?.descripcion ?? "");
  const [checklist, setChecklist] = useState<string[]>(nodo?.checklist.map((c) => c.texto) ?? ["", ""]);
  const [icono, setIcono] = useState<IconoNodo | null>(nodo?.icono ?? null);
  const [color, setColor] = useState(nodo?.color ?? colorCajita);
  const [error, setError] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [guardando, setGuardando] = useState(false);

  const conPago = requiereBeneficiario(tipo);
  const iconoFinal: IconoNodo = icono ?? (conPago ? ICONO_SUGERIDO[habilidad] ?? "check" : tipo === "ahorro" ? "alcancia" : "check");
  const otros = nodos.filter((n) => n.id !== nodo?.id && n.estado !== "cancelado");
  const bloqueado = !!nodo && ["fondeado", "entregado"].includes(nodo.estado);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    setErrores({});
    const cuerpo = {
      titulo,
      tipo,
      habilidad: conPago ? habilidad : undefined,
      montoUsd: tipo === "hito" ? 0 : Number(monto || 0),
      fechaLimite,
      dependeDe,
      condicion,
      descripcion,
      checklist: checklist.map((c) => c.trim()).filter(Boolean),
      icono: iconoFinal,
      color,
    };
    try {
      const r = editando
        ? await api.patch<DetalleNodo>(`/nodos/${nodo!.id}`, cuerpo)
        : await api.post<DetalleNodo>(`/cajitas/${cajitaId}/nodos`, cuerpo);
      onGuardado(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
      if (err instanceof ErrorApi && err.detalles && typeof err.detalles === "object") setErrores(err.detalles as Record<string, string[]>);
    } finally {
      setGuardando(false);
    }
  }

  const errorDe = (campo: string) => errores[campo]?.[0];

  return (
    <Modal titulo={editando ? "Editar nodo" : "Nuevo nodo personalizado"} abierto onCerrar={onCerrar} ancho={720}>
      <form className="form-nodo" onSubmit={guardar} noValidate>
        <div className="form-nodo-grid">
          <div className="campos">
            <label className="campo">
              <span>Nombre del nodo</span>
              <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej: Desarrollo de la app" maxLength={80} autoFocus />
              {errorDe("titulo") && <small className="error">{errorDe("titulo")}</small>}
            </label>

            <fieldset className="campo">
              <legend>¿Qué tipo de paso es?</legend>
              <div className="opciones-tipo">
                {(Object.keys(TIPO_NODO) as TipoNodo[]).map((t) => (
                  <button type="button" key={t} className={"opcion" + (tipo === t ? " activa" : "")} onClick={() => setTipo(t)} disabled={editando && nodo!.estado !== "por_vincular" && nodo!.estado !== "pendiente"}>
                    <strong>{TIPO_NODO[t].texto}</strong>
                    <small>{TIPO_NODO[t].ayuda}</small>
                  </button>
                ))}
              </div>
            </fieldset>

            {conPago && (
              <label className="campo">
                <span>¿A quién necesitas?</span>
                <select value={habilidad} onChange={(e) => setHabilidad(e.target.value as Habilidad)}>
                  {(Object.keys(NOMBRE_HABILIDAD) as Habilidad[]).map((h) => (
                    <option key={h} value={h}>{NOMBRE_HABILIDAD[h]}</option>
                  ))}
                </select>
                <small className="ayuda">La IA de Belo usará esto para recomendarte personas de tu red.</small>
              </label>
            )}

            <div className="fila-2">
              {tipo !== "hito" && (
                <label className="campo">
                  <span>Monto (US$)</span>
                  <input type="number" min={1} step="1" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} disabled={bloqueado} placeholder="0" />
                  {errorDe("montoUsd") && <small className="error">{errorDe("montoUsd")}</small>}
                  {bloqueado && <small className="ayuda">El monto ya está reservado.</small>}
                </label>
              )}
              <label className="campo">
                <span>Fecha límite</span>
                <input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />
              </label>
            </div>

            <label className="campo">
              <span>{conPago ? "Condición para liberar el pago" : "Condición para darlo por cumplido"}</span>
              <input value={condicion} onChange={(e) => setCondicion(e.target.value)} placeholder={conPago ? "Ej: App publicada con pagos de prueba funcionando" : "Ej: Monto reservado en la cajita"} maxLength={200} />
              {errorDe("condicion") && <small className="error">{errorDe("condicion")}</small>}
            </label>

            {tipo !== "ahorro" && (
              <div className="campo">
                <span>Lista de verificación</span>
                {checklist.map((c, i) => (
                  <div className="fila-check" key={i}>
                    <input value={c} onChange={(e) => setChecklist(checklist.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Punto ${i + 1}`} maxLength={120} />
                    <button type="button" className="boton-icono" onClick={() => setChecklist(checklist.filter((_, j) => j !== i))} aria-label="Quitar punto">
                      <Icono nombre="borrar" tam={18} />
                    </button>
                  </div>
                ))}
                {checklist.length < 10 && (
                  <button type="button" className="boton enlace" onClick={() => setChecklist([...checklist, ""])}>
                    + Agregar punto
                  </button>
                )}
              </div>
            )}

            {otros.length > 0 && (
              <fieldset className="campo">
                <legend>Depende de (opcional)</legend>
                <div className="chips">
                  {otros.map((n) => (
                    <button type="button" key={n.id} className={"chip" + (dependeDe.includes(n.id) ? " activa" : "")} onClick={() => setDependeDe(dependeDe.includes(n.id) ? dependeDe.filter((d) => d !== n.id) : [...dependeDe, n.id])}>
                      {n.titulo}
                    </button>
                  ))}
                </div>
                {errorDe("dependeDe") && <small className="error">{errorDe("dependeDe")}</small>}
              </fieldset>
            )}

            <label className="campo">
              <span>Descripción (opcional)</span>
              <textarea rows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={400} />
            </label>
          </div>

          <aside className="vista-nodo">
            <div className="vista-nodo-burbuja" style={{ borderColor: color }}>
              <span style={{ color }}>
                <Icono nombre={iconoFinal} tam={34} />
              </span>
            </div>
            <strong>{titulo || "Nombre del nodo"}</strong>
            <small>{tipo !== "hito" && monto ? usd(Number(monto)) + " · " : ""}{TIPO_NODO[tipo].texto}</small>

            <div className="campo">
              <span>Ícono</span>
              <div className="grilla-iconos">
                {ICONOS.map((i) => (
                  <button type="button" key={i} className={"icono-op" + (iconoFinal === i ? " activa" : "")} onClick={() => setIcono(i)} aria-label={i}>
                    <Icono nombre={i} tam={18} />
                  </button>
                ))}
              </div>
            </div>
            <div className="campo">
              <span>Color</span>
              <div className="colores">
                {COLORES.map((c) => (
                  <button type="button" key={c} className={"color-op" + (color === c ? " activa" : "")} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Color ${c}`} />
                ))}
              </div>
            </div>
          </aside>
        </div>

        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="acciones-form">
          <button type="button" className="boton secundario" onClick={onCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear nodo"}</button>
        </div>
      </form>
    </Modal>
  );
}
