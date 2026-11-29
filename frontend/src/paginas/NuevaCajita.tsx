import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type DetalleCajita, type Plazo } from "../api";
import { Aviso } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Recorrido } from "../componentes/Recorrido";
import { NOMBRE_HABILIDAD, PLANTILLAS_INTENCION, PLAZOS_INTENCION, usd } from "../util";

interface NodoBorrador {
  incluir: boolean;
  titulo: string;
  montoUsd: number;
  mes: number;
}

const sumarMeses = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d.toISOString();
};

/** Vista 11: crear una cajita con intención en 3 pasos (propósito, red de nodos, confirmar). */
export function NuevaCajita() {
  const navegar = useNavigate();
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [plantillaId, setPlantillaId] = useState<(typeof PLANTILLAS_INTENCION)[number]["id"]>("emprender");
  const plantilla = PLANTILLAS_INTENCION.find((p) => p.id === plantillaId)!;
  const [proposito, setProposito] = useState(plantilla.ejemplo);
  const [meta, setMeta] = useState("3000");
  const [plazo, setPlazo] = useState<Plazo>("mediano");
  const meses = PLAZOS_INTENCION[plazo].meses;
  const metaNum = Number(meta) || 0;
  const aporte = Math.max(10, Math.round(metaNum / meses / 10) * 10);
  const [nodos, setNodos] = useState<NodoBorrador[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);

  const armarNodos = () =>
    setNodos(
      plantilla.nodos.map((n) => ({
        incluir: true,
        titulo: n.titulo,
        montoUsd: Math.round((metaNum * n.parte) / 10) * 10,
        mes: Math.max(1, Math.min(meses, Math.round((n.mes / Math.max(...plantilla.nodos.map((x) => x.mes))) * meses))),
      })),
    );

  const total = useMemo(() => nodos.filter((n) => n.incluir).reduce((s, n) => s + n.montoUsd, 0), [nodos]);

  function elegirPlantilla(id: typeof plantillaId) {
    setPlantillaId(id);
    const p = PLANTILLAS_INTENCION.find((x) => x.id === id)!;
    if (PLANTILLAS_INTENCION.some((x) => x.ejemplo === proposito) || !proposito.trim()) setProposito(p.ejemplo);
  }

  async function crear() {
    setCreando(true);
    setError(null);
    try {
      const d = await api.post<DetalleCajita>("/cajitas", {
        titulo: proposito.trim(),
        categoria: plantilla.categoria,
        descripcion: `Cajita con intención: ${proposito.trim()}. Plazo ${PLAZOS_INTENCION[plazo].texto.toLowerCase()}.`,
        metaUsd: metaNum,
        fechaObjetivo: sumarMeses(meses),
        aporte: { montoUsd: aporte, frecuencia: "mensual" },
      });
      const id = d.resumen.cajita.id;
      for (const [i, n] of nodos.entries()) {
        if (!n.incluir) continue;
        const base = plantilla.nodos[i];
        await api.post(`/cajitas/${id}/nodos`, {
          titulo: n.titulo,
          tipo: base.tipo,
          habilidad: base.habilidad,
          montoUsd: n.montoUsd,
          fechaLimite: sumarMeses(n.mes),
          condicion: base.condicion,
          checklist: base.checklist,
          color: base.color,
          icono: base.icono,
          dependeDe: [],
        });
      }
      navegar(`/cajitas/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setCreando(false);
    }
  }

  return (
    <div className="asistente">
      <Recorrido paso={2} />
      <div className="cabecera-pagina">
        <span className="etiqueta">Paso {paso} de 3 · {paso === 1 ? "El propósito" : paso === 2 ? "Tu red de nodos" : "Confirmar"}</span>
        <h1>{paso === 1 ? "Crea tu cajita con intención" : paso === 2 ? "Arma tu red de nodos" : "Revisa y crea tu cajita"}</h1>
        <p className="muted">
          {paso === 1 ? "Lo que quieres lograr y en cuánto tiempo. Cada paso será un nodo con su propio check." : paso === 2 ? "Cada nodo es un paso con su monto y su plazo. Después vinculas a quien recibe cada pago." : "Puedes editar los nodos y crear nodos personalizados después."}
        </p>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}

      {paso === 1 && (
        <section className="tarjeta form">
          <label className="campo"><span>Mi propósito</span><input value={proposito} onChange={(e) => setProposito(e.target.value)} maxLength={80} /></label>
          <label className="campo"><span>Meta total (US$)</span><input type="number" min={50} value={meta} onChange={(e) => setMeta(e.target.value)} /></label>
          <div className="campo">
            <span>Plazo del ahorro programado</span>
            <div className="segmentado grande" style={{ marginBottom: 0 }}>
              {(Object.keys(PLAZOS_INTENCION) as Plazo[]).map((p) => (
                <button key={p} className={plazo === p ? "activo" : ""} onClick={() => setPlazo(p)}>{PLAZOS_INTENCION[p].texto}</button>
              ))}
            </div>
          </div>
          <div className="aporte-programado">
            <span className="icono-caja"><Icono nombre="reloj" /></span>
            <div><strong>Aporte programado: {usd(aporte)} al mes</strong><div className="muted chico">Sale de tus cobros en USD. Tú confirmas cada aporte con tu huella.</div></div>
          </div>
          <div className="protege"><strong>🔒 Cómo se protege tu plata:</strong> queda bloqueada en la cajita, dentro de Belo, y solo se libera a cada nodo cuando cumples el check y el plazo que tú definiste. Sin intereses.</div>
          <div className="campo">
            <span>Plantilla de nodos</span>
            <div className="plantillas">
              {PLANTILLAS_INTENCION.map((p) => (
                <button key={p.id} className={plantillaId === p.id ? "activo" : ""} onClick={() => elegirPlantilla(p.id)}>{p.emoji} {p.nombre}</button>
              ))}
            </div>
          </div>
          <button className="boton ancho" disabled={proposito.trim().length < 3 || metaNum < 50} onClick={() => { armarNodos(); setPaso(2); }}>Continuar: armar mi red</button>
        </section>
      )}

      {paso === 2 && (
        <section className="tarjeta">
          {nodos.map((n, i) => {
            const base = plantilla.nodos[i];
            return (
              <div key={i} className="nodo-plantilla" style={{ opacity: n.incluir ? 1 : 0.5 }}>
                <input type="checkbox" checked={n.incluir} onChange={(e) => setNodos((xs) => xs.map((x, k) => (k === i ? { ...x, incluir: e.target.checked } : x)))} aria-label={`Incluir ${n.titulo}`} />
                <div>
                  <input type="text" value={n.titulo} onChange={(e) => setNodos((xs) => xs.map((x, k) => (k === i ? { ...x, titulo: e.target.value } : x)))} />
                  <small className="muted">{base.tipo === "ahorro" ? "Ahorro" : base.habilidad ? NOMBRE_HABILIDAD[base.habilidad] : "Hito"} · {base.condicion}</small>
                </div>
                <input type="number" min={0} value={n.montoUsd} onChange={(e) => setNodos((xs) => xs.map((x, k) => (k === i ? { ...x, montoUsd: Number(e.target.value) } : x)))} aria-label="Monto en US$" />
                <select value={n.mes} onChange={(e) => setNodos((xs) => xs.map((x, k) => (k === i ? { ...x, mes: Number(e.target.value) } : x)))} aria-label="Plazo del nodo">
                  {Array.from({ length: meses }, (_, k) => k + 1).map((m) => <option key={m} value={m}>Mes {m}</option>)}
                </select>
              </div>
            );
          })}
          <div className="fila-entre" style={{ marginTop: 10 }}>
            <span className="muted">Suma de los nodos: <strong className={total > metaNum ? "alerta" : "ok"}>{usd(total)}</strong> de {usd(metaNum)}</span>
            <div className="botones">
              <button className="boton secundario" onClick={() => setPaso(1)}>Atrás</button>
              <button className="boton" disabled={!nodos.some((n) => n.incluir && n.titulo.trim().length >= 3 && n.montoUsd > 0)} onClick={() => setPaso(3)}>Continuar</button>
            </div>
          </div>
        </section>
      )}

      {paso === 3 && (
        <section className="tarjeta form">
          <ul className="lineas">
            <li><span>Propósito</span><strong>{proposito}</strong></li>
            <li><span>Meta</span><span>{usd(metaNum)} en {meses} meses</span></li>
            <li><span>Aporte programado</span><span>{usd(aporte)} al mes</span></li>
            <li><span>Nodos</span><span>{nodos.filter((n) => n.incluir).length} · {usd(total)}</span></li>
            <li><span>Custodia</span><span>Dentro de Belo, con su aliado regulado</span></li>
          </ul>
          <div className="botones">
            <button className="boton secundario" onClick={() => setPaso(2)}>Atrás</button>
            <button className="boton" disabled={creando} onClick={crear}>{creando ? "Creando…" : "Crear mi cajita"}</button>
          </div>
        </section>
      )}
    </div>
  );
}
