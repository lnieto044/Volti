import { useState, type FormEvent } from "react";
import { api, type Categoria, type DetalleCajita, type Frecuencia, type ResumenCajita } from "../api";
import { CATEGORIA, aporteMensualTexto, enDias, usd } from "../util";
import { Aviso, Modal } from "./Basicos";

/** Crear una cajita con intención: propósito, meta, plazo y aporte programado. */
export function CajitaFormulario({ abierto, onCerrar, onCreada }: { abierto: boolean; onCerrar: () => void; onCreada: (d: DetalleCajita) => void }) {
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState<Categoria>("emprendimiento");
  const [descripcion, setDescripcion] = useState("");
  const [meta, setMeta] = useState("1500");
  const [fechaObjetivo, setFechaObjetivo] = useState(enDias(270));
  const [aporte, setAporte] = useState("100");
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("quincenal");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const meses = Math.max(0, Math.round((new Date(fechaObjetivo).getTime() - Date.now()) / (30.4 * 86400000)));
  const plazo = meses <= 6 ? "corto" : meses <= 24 ? "mediano" : "largo";

  async function crear(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const d = await api.post<DetalleCajita>("/cajitas", {
        titulo,
        categoria,
        descripcion,
        metaUsd: Number(meta),
        fechaObjetivo,
        aporte: { montoUsd: Number(aporte || 0), frecuencia },
      });
      onCreada(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal titulo="Nueva cajita con intención" abierto={abierto} onCerrar={onCerrar} ancho={600}>
      <form onSubmit={crear} className="form" noValidate>
        <label className="campo">
          <span>¿Para qué quieres juntar plata?</span>
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej: Lanzar mi tienda online" maxLength={80} autoFocus />
        </label>
        <label className="campo">
          <span>Categoría</span>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
            {(Object.keys(CATEGORIA) as Categoria[]).map((c) => (
              <option key={c} value={c}>{CATEGORIA[c]}</option>
            ))}
          </select>
        </label>
        <div className="fila-2">
          <label className="campo">
            <span>Meta (US$)</span>
            <input type="number" min={1} value={meta} onChange={(e) => setMeta(e.target.value)} />
          </label>
          <label className="campo">
            <span>Fecha objetivo</span>
            <input type="date" value={fechaObjetivo} onChange={(e) => setFechaObjetivo(e.target.value)} />
            <small className="ayuda">{meses} meses · {plazo === "corto" ? "corto" : plazo === "mediano" ? "mediano" : "largo"} plazo</small>
          </label>
        </div>
        <div className="fila-2">
          <label className="campo">
            <span>Aporte programado (US$)</span>
            <input type="number" min={0} value={aporte} onChange={(e) => setAporte(e.target.value)} />
          </label>
          <label className="campo">
            <span>Frecuencia</span>
            <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as Frecuencia)}>
              <option value="semanal">Semanal</option>
              <option value="quincenal">Quincenal</option>
              <option value="mensual">Mensual</option>
            </select>
          </label>
        </div>
        <Aviso>
          Con {aporteMensualTexto(Number(aporte || 0), frecuencia)} juntas {usd(Number(meta || 0))} en unos{" "}
          {Number(aporte) > 0 ? Math.ceil(Number(meta || 0) / (Number(aporte) * (frecuencia === "semanal" ? 52 / 12 : frecuencia === "quincenal" ? 2 : 1))) : "—"} meses.
          Después divides la meta en nodos: cada nodo es un paso o un pago.
        </Aviso>
        <label className="campo">
          <span>Descripción (opcional)</span>
          <textarea rows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={300} />
        </label>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="acciones-form">
          <button type="button" className="boton secundario" onClick={onCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? "Creando…" : "Crear cajita"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Mover plata del saldo Belo a una cajita. */
export function AporteFormulario({
  abierto,
  cajitas,
  cajitaInicial,
  saldoUsd,
  montoInicial,
  onCerrar,
  onHecho,
}: {
  abierto: boolean;
  cajitas: ResumenCajita[];
  cajitaInicial?: string;
  saldoUsd: number;
  montoInicial?: number;
  onCerrar: () => void;
  onHecho: () => void;
}) {
  const activas = cajitas.filter((c) => c.cajita.estado !== "cumplida");
  const [cajitaId, setCajitaId] = useState(cajitaInicial ?? activas[0]?.cajita.id ?? "");
  const [monto, setMonto] = useState(String(montoInicial ?? activas.find((c) => c.cajita.id === cajitaInicial)?.cajita.aporte.montoUsd ?? 100));
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aportar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await api.post(`/cajitas/${cajitaId}/aportes`, { montoUsd: Number(monto) });
      onHecho();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo aportar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo="¿Hacia dónde diriges tu plata?" abierto={abierto} onCerrar={onCerrar} ancho={520}>
      <form onSubmit={aportar} className="form" noValidate>
        <p className="muted">Tienes {usd(saldoUsd, true)} en tu cuenta Belo. Elige la cajita y cuánto mover.</p>
        <div className="lista-radio">
          {activas.map((c) => (
            <label key={c.cajita.id} className={"opcion-radio" + (cajitaId === c.cajita.id ? " activa" : "")}>
              <input type="radio" name="cajita" checked={cajitaId === c.cajita.id} onChange={() => setCajitaId(c.cajita.id)} />
              <span className="punto-color" style={{ background: c.cajita.color }} />
              <span>
                <strong>{c.cajita.titulo}</strong>
                <small>{usd(c.depositadoUsd)} de {usd(Math.max(c.cajita.metaUsd, c.totalNodosUsd))} · {c.avancePct}%</small>
              </span>
            </label>
          ))}
        </div>
        <label className="campo">
          <span>Monto (US$)</span>
          <input type="number" min={1} value={monto} onChange={(e) => setMonto(e.target.value)} />
        </label>
        <Aviso>La plata de las cajitas la custodia un aliado regulado; Belo la organiza y la libera nodo a nodo.</Aviso>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="acciones-form">
          <button type="button" className="boton secundario" onClick={onCerrar}>Cancelar</button>
          <button className="boton" disabled={enviando || !cajitaId}>{enviando ? "Aportando…" : `Aportar ${usd(Number(monto || 0))}`}</button>
        </div>
      </form>
    </Modal>
  );
}
