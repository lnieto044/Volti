import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Categoria, type DetalleCajita, type Habilidad, type IconoNodo, type Plazo, type TipoNodo } from "../api";
import { Aviso } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Recorrido } from "../componentes/Recorrido";
import { CATEGORIA, NOMBRE_HABILIDAD, PLANTILLAS_INTENCION, PLAZOS_INTENCION, usd } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

type Frecuencia = "mensual" | "quincenal" | "semanal";
type PlantillaId = (typeof PLANTILLAS_INTENCION)[number]["id"] | "blanco";

interface NodoBorrador {
  incluir: boolean;
  titulo: string;
  montoUsd: number;
  mes: number;
  tipo: TipoNodo;
  habilidad?: Habilidad;
  condicion: string;
  checklist: string[];
  icono: IconoNodo;
  color: string;
  propio: boolean; // lo agregó la persona (no viene de la plantilla)
}

/** Cuántos aportes hay en un mes según la frecuencia. */
const POR_MES: Record<Frecuencia, number> = { mensual: 1, quincenal: 2, semanal: 52 / 12 };
const TEXTO_FRECUENCIA: Record<Frecuencia, string> = { mensual: "al mes", quincenal: "cada quincena", semanal: "cada semana" };
const COLORES = ["#5B3DF5", "#0F9F74", "#E0679A", "#2F7BFF", "#F08A24", "#7C3AED", "#0891B2"];

const sumarMeses = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d.toISOString();
};
const mesYAnio = (n: number) => new Date(sumarMeses(n)).toLocaleDateString("es-CO", { month: "long", year: "numeric" });

/** Aporte que alcanza la meta en ese plazo (redondeado hacia arriba a múltiplos de 5). */
const aporteSugerido = (meta: number, meses: number, f: Frecuencia) => Math.max(5, Math.ceil(meta / Math.max(1, meses) / POR_MES[f] / 5) * 5);
/** Meses que toma llegar a la meta con ese aporte. */
const mesesPara = (meta: number, aporte: number, f: Frecuencia) => Math.min(120, Math.max(1, Math.ceil(meta / Math.max(1, aporte * POR_MES[f]))));

/** Vista 11: crear una cajita con intención en 3 pasos. La persona decide su plan: aporte, frecuencia y plazo son libres. */
export function NuevaCajita() {
  const navegar = useNavigate();
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [plantillaId, setPlantillaId] = useState<PlantillaId>("emprender");
  const plantilla = PLANTILLAS_INTENCION.find((p) => p.id === plantillaId);
  const [proposito, setProposito] = useState(PLANTILLAS_INTENCION[0].ejemplo);
  const [categoria, setCategoria] = useState<Categoria>(PLANTILLAS_INTENCION[0].categoria);
  const [meta, setMeta] = useState("3000");
  const metaNum = Number(meta) || 0;

  // Plan de ahorro: la persona puede partir del plazo o del aporte que le cabe en sus finanzas.
  const [plazo, setPlazo] = useState<Plazo | "personalizado">("mediano");
  const [meses, setMeses] = useState(9);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("mensual");
  const [aporte, setAporte] = useState(String(aporteSugerido(3000, 9, "mensual")));
  const [guia, setGuia] = useState<"plazo" | "aporte">("plazo");
  const aporteNum = Number(aporte) || 0;

  const [nodos, setNodos] = useState<NodoBorrador[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);

  const presetDe = (m: number) => (Object.keys(PLAZOS_INTENCION) as Plazo[]).find((p) => PLAZOS_INTENCION[p].meses === m) ?? "personalizado";

  function elegirPlazo(p: Plazo | "personalizado") {
    setPlazo(p);
    setGuia("plazo");
    if (p === "personalizado") return;
    const m = PLAZOS_INTENCION[p].meses;
    setMeses(m);
    setAporte(String(aporteSugerido(metaNum, m, frecuencia)));
  }
  function cambiarMeses(valor: string) {
    const m = Math.min(120, Math.max(1, Math.round(Number(valor) || 1)));
    setMeses(m);
    setGuia("plazo");
    setPlazo(presetDe(m) === "personalizado" ? "personalizado" : presetDe(m));
    setAporte(String(aporteSugerido(metaNum, m, frecuencia)));
  }
  function cambiarAporte(valor: string) {
    setAporte(valor);
    setGuia("aporte");
    const a = Number(valor) || 0;
    if (a > 0 && metaNum > 0) {
      const m = mesesPara(metaNum, a, frecuencia);
      setMeses(m);
      setPlazo(presetDe(m));
    }
  }
  function cambiarFrecuencia(f: Frecuencia) {
    setFrecuencia(f);
    if (guia === "aporte" && aporteNum > 0) {
      const m = mesesPara(metaNum, aporteNum, f);
      setMeses(m);
      setPlazo(presetDe(m));
    } else setAporte(String(aporteSugerido(metaNum, meses, f)));
  }
  function cambiarMeta(valor: string) {
    setMeta(valor);
    const n = Number(valor) || 0;
    if (n <= 0) return;
    if (guia === "aporte" && aporteNum > 0) {
      const m = mesesPara(n, aporteNum, frecuencia);
      setMeses(m);
      setPlazo(presetDe(m));
    } else setAporte(String(aporteSugerido(n, meses, frecuencia)));
  }

  const alcanza = aporteNum > 0 ? Math.round(aporteNum * POR_MES[frecuencia] * meses) : 0;
  const sugerido = aporteSugerido(metaNum, meses, frecuencia);

  const armarNodos = () => {
    if (!plantilla) {
      setNodos((xs) => (xs.length ? xs : []));
      return;
    }
    const maxMes = Math.max(...plantilla.nodos.map((x) => x.mes));
    setNodos(
      plantilla.nodos.map((n) => ({
        incluir: true,
        titulo: n.titulo,
        montoUsd: Math.round((metaNum * n.parte) / 10) * 10,
        mes: Math.max(1, Math.min(meses, Math.round((n.mes / maxMes) * meses))),
        tipo: n.tipo,
        habilidad: n.habilidad,
        condicion: n.condicion,
        checklist: n.checklist,
        icono: n.icono,
        color: n.color,
        propio: false,
      })),
    );
  };

  const agregarNodo = () =>
    setNodos((xs) => {
      const usado = xs.filter((n) => n.incluir).reduce((s, n) => s + n.montoUsd, 0);
      return [
        ...xs,
        { incluir: true, titulo: "", montoUsd: Math.max(10, metaNum - usado), mes: meses, tipo: "ahorro", condicion: "Monto ahorrado en la cajita", checklist: [], icono: "alcancia", color: COLORES[xs.length % COLORES.length], propio: true },
      ];
    });

  const cambiarNodo = (i: number, cambio: Partial<NodoBorrador>) => setNodos((xs) => xs.map((x, k) => (k === i ? { ...x, ...cambio } : x)));

  /** Tipo de un nodo propio: ahorro, o un pago a una persona según lo que hace. */
  const tipoDeNodo = (valor: string): Partial<NodoBorrador> =>
    valor === "ahorro"
      ? { tipo: "ahorro", habilidad: undefined, condicion: "Monto ahorrado en la cajita", icono: "alcancia" }
      : { tipo: "servicio", habilidad: valor as Habilidad, condicion: "Entregable aprobado por mí", icono: "check" };

  const total = useMemo(() => nodos.filter((n) => n.incluir).reduce((s, n) => s + n.montoUsd, 0), [nodos]);
  const nodosValidos = nodos.filter((n) => n.incluir);
  const puedeSeguir = nodosValidos.length > 0 && nodosValidos.every((n) => n.titulo.trim().length >= 3 && n.montoUsd > 0);

  function elegirPlantilla(id: PlantillaId) {
    setPlantillaId(id);
    const p = PLANTILLAS_INTENCION.find((x) => x.id === id);
    const esEjemplo = PLANTILLAS_INTENCION.some((x) => x.ejemplo === proposito) || !proposito.trim();
    if (p) {
      setCategoria(p.categoria);
      if (esEjemplo) setProposito(p.ejemplo);
    } else if (esEjemplo) setProposito("");
  }

  async function crear() {
    setCreando(true);
    setError(null);
    try {
      const d = await api.post<DetalleCajita>("/cajitas", {
        titulo: proposito.trim(),
        categoria,
        descripcion: `Cajita con intención: ${proposito.trim()}. Plan propio: ${usd(aporteNum)} ${TEXTO_FRECUENCIA[frecuencia]} durante ${meses} ${meses === 1 ? "mes" : "meses"}.`,
        metaUsd: metaNum,
        fechaObjetivo: sumarMeses(meses),
        aporte: { montoUsd: aporteNum, frecuencia },
      });
      const id = d.resumen.cajita.id;
      for (const n of nodos) {
        if (!n.incluir) continue;
        await api.post(`/cajitas/${id}/nodos`, {
          titulo: n.titulo.trim(),
          tipo: n.tipo,
          habilidad: n.habilidad,
          montoUsd: n.montoUsd,
          fechaLimite: sumarMeses(n.mes),
          condicion: n.condicion,
          checklist: n.checklist,
          color: n.color,
          icono: n.icono,
          dependeDe: [],
        });
      }
      navegar(`/cajitas/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setCreando(false);
    }
  }

  const planValido = proposito.trim().length >= 3 && metaNum >= 50 && aporteNum > 0 && meses >= 1;

  return (
    <div className="asistente">
      <Recorrido paso={2} />
      <div className="cabecera-pagina">
        <span className="etiqueta">Paso {paso} de 3 · {paso === 1 ? "Tu propósito y tu plan" : paso === 2 ? "Tu red de nodos" : "Confirmar"}</span>
        <h1>{paso === 1 ? "Crea tu cajita con intención" : paso === 2 ? "Arma tu red de nodos" : "Revisa y crea tu cajita"}<BotonAyuda /></h1>
        <p className="muted">
          {paso === 1
            ? "Tú decides el plan: cuánto aportar, cada cuánto y en qué plazo. Las sugerencias son solo un punto de partida."
            : paso === 2
              ? "Cada nodo es un paso con su monto y su plazo. Edítalos, quítalos o agrega los tuyos."
              : "Puedes editar los nodos y crear nodos personalizados después."}
        </p>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}

      {paso === 1 && (
        <section className="tarjeta form">
          <div className="campo">
            <span>¿Cómo quieres empezar?</span>
            <div className="plantillas">
              <button className={plantillaId === "blanco" ? "activo" : ""} onClick={() => elegirPlantilla("blanco")}>✏️ En blanco</button>
              {PLANTILLAS_INTENCION.map((p) => (
                <button key={p.id} className={plantillaId === p.id ? "activo" : ""} onClick={() => elegirPlantilla(p.id)}>{p.emoji} {p.nombre}</button>
              ))}
            </div>
            <small className="muted">{plantillaId === "blanco" ? "Sin nodos sugeridos: armas tu red desde cero." : "La plantilla sugiere nodos que puedes editar, quitar o completar con los tuyos."}</small>
          </div>
          <label className="campo"><span>Mi propósito</span><input value={proposito} onChange={(e) => setProposito(e.target.value)} maxLength={80} placeholder="Ej: Lanzar mi tienda online" /></label>
          <div className="campos-dos">
            <label className="campo"><span>Meta total (US$)</span><input type="number" min={50} value={meta} onChange={(e) => cambiarMeta(e.target.value)} /></label>
            <label className="campo">
              <span>Categoría</span>
              <select value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
                {(Object.keys(CATEGORIA) as Categoria[]).map((c) => <option key={c} value={c}>{CATEGORIA[c]}</option>)}
              </select>
            </label>
          </div>

          <div className="plan-ahorro">
            <div className="plan-titulo">
              <strong>Tu plan de ahorro</strong>
              <small className="muted">Empieza por lo que te cabe en tus finanzas o por el plazo: lo otro se calcula solo.</small>
            </div>
            <div className="campos-dos">
              <label className="campo">
                <span>Aporte programado (US$)</span>
                <input type="number" min={1} value={aporte} onChange={(e) => cambiarAporte(e.target.value)} aria-describedby="sugerencia-aporte" />
              </label>
              <label className="campo">
                <span>Frecuencia</span>
                <select value={frecuencia} onChange={(e) => cambiarFrecuencia(e.target.value as Frecuencia)}>
                  <option value="mensual">Mensual</option>
                  <option value="quincenal">Quincenal</option>
                  <option value="semanal">Semanal</option>
                </select>
              </label>
            </div>
            <div className="campo">
              <span>Plazo</span>
              <div className="chips-plazo">
                {(Object.keys(PLAZOS_INTENCION) as Plazo[]).map((p) => (
                  <button key={p} className={plazo === p ? "activo" : ""} onClick={() => elegirPlazo(p)}>{PLAZOS_INTENCION[p].texto}<small>sugerido</small></button>
                ))}
                <button className={plazo === "personalizado" ? "activo" : ""} onClick={() => elegirPlazo("personalizado")}>Personalizado<small>{plazo === "personalizado" ? `${meses} m` : "tú eliges"}</small></button>
              </div>
            </div>
            {plazo === "personalizado" && (
              <label className="campo meses-propios">
                <span>¿En cuántos meses?</span>
                <div className="paso-numero">
                  <button type="button" onClick={() => cambiarMeses(String(meses - 1))} aria-label="Un mes menos">−</button>
                  <input type="number" min={1} max={120} value={meses} onChange={(e) => cambiarMeses(e.target.value)} />
                  <button type="button" onClick={() => cambiarMeses(String(meses + 1))} aria-label="Un mes más">+</button>
                  <small className="muted">hasta {mesYAnio(meses)}</small>
                </div>
              </label>
            )}
            <div className="aporte-programado" id="sugerencia-aporte">
              <span className="icono-caja"><Icono nombre="reloj" /></span>
              <div>
                <strong>{usd(aporteNum)} {TEXTO_FRECUENCIA[frecuencia]} · meta en {meses} {meses === 1 ? "mes" : "meses"} ({mesYAnio(meses)})</strong>
                <div className="muted chico">
                  {alcanza >= metaNum
                    ? `Con este plan juntas ${usd(alcanza)} de ${usd(metaNum)}.`
                    : `Con este plan juntas ${usd(alcanza)}: te faltan ${usd(metaNum - alcanza)}. Para llegar en ${meses} meses, aporta ${usd(sugerido)} ${TEXTO_FRECUENCIA[frecuencia]}.`}{" "}
                  Sale de tus cobros en USD y cada aporte lo confirmas con tu huella. Puedes cambiarlo cuando quieras.
                </div>
              </div>
            </div>
          </div>

          <div className="protege"><strong>🔒 Cómo se protege tu plata:</strong> queda bloqueada en la cajita, dentro de Belo, y solo se libera a cada nodo cuando cumples el check y el plazo que tú definiste. Sin intereses.</div>
          <button className="boton ancho" disabled={!planValido} onClick={() => { armarNodos(); setPaso(2); }}>Continuar: armar mi red</button>
        </section>
      )}

      {paso === 2 && (
        <section className="tarjeta">
          {nodos.length === 0 && (
            <div className="vacio">
              <Icono nombre="red" tam={30} />
              <strong>Empiezas en blanco</strong>
              <span>Agrega los pasos de tu propósito: cada nodo es un ahorro o un pago a quien lo cumpla.</span>
            </div>
          )}
          {nodos.map((n, i) => (
            <div key={i} className="nodo-plantilla" style={{ opacity: n.incluir ? 1 : 0.5 }}>
              <input type="checkbox" checked={n.incluir} onChange={(e) => cambiarNodo(i, { incluir: e.target.checked })} aria-label={`Incluir ${n.titulo || "nodo"}`} />
              <div>
                <input type="text" value={n.titulo} placeholder="Nombre del nodo (ej: Diseño del logo)" onChange={(e) => cambiarNodo(i, { titulo: e.target.value })} />
                {n.propio ? (
                  <select className="tipo-nodo" value={n.tipo === "ahorro" ? "ahorro" : n.habilidad} onChange={(e) => cambiarNodo(i, tipoDeNodo(e.target.value))} aria-label="Tipo de nodo">
                    <option value="ahorro">Ahorro dentro de la cajita</option>
                    {(Object.keys(NOMBRE_HABILIDAD) as Habilidad[]).map((h) => <option key={h} value={h}>Pago a alguien · {NOMBRE_HABILIDAD[h]}</option>)}
                  </select>
                ) : (
                  <small className="muted">{n.tipo === "ahorro" ? "Ahorro" : n.habilidad ? NOMBRE_HABILIDAD[n.habilidad] : "Hito"} · {n.condicion}</small>
                )}
              </div>
              <input type="number" min={0} value={n.montoUsd} onChange={(e) => cambiarNodo(i, { montoUsd: Number(e.target.value) })} aria-label="Monto en US$" />
              <select value={n.mes} onChange={(e) => cambiarNodo(i, { mes: Number(e.target.value) })} aria-label="Plazo del nodo">
                {Array.from({ length: meses }, (_, k) => k + 1).map((m) => <option key={m} value={m}>Mes {m}</option>)}
              </select>
              {n.propio && (
                <button type="button" className="boton-icono quitar-nodo" onClick={() => setNodos((xs) => xs.filter((_, k) => k !== i))} aria-label="Quitar nodo"><Icono nombre="cerrar" tam={16} /></button>
              )}
            </div>
          ))}
          <button type="button" className="boton secundario agregar-nodo" onClick={agregarNodo}><Icono nombre="mas" tam={18} /> Agregar nodo</button>
          <div className="fila-entre" style={{ marginTop: 10 }}>
            <span className="muted">Suma de los nodos: <strong className={total > metaNum ? "alerta" : "ok"}>{usd(total)}</strong> de {usd(metaNum)}</span>
            <div className="botones">
              <button className="boton secundario" onClick={() => setPaso(1)}>Atrás</button>
              <button className="boton" disabled={!puedeSeguir} onClick={() => setPaso(3)}>Continuar</button>
            </div>
          </div>
        </section>
      )}

      {paso === 3 && (
        <section className="tarjeta form">
          <ul className="lineas">
            <li><span>Propósito</span><strong>{proposito}</strong></li>
            <li><span>Meta</span><span>{usd(metaNum)} · {CATEGORIA[categoria]}</span></li>
            <li><span>Aporte programado</span><span>{usd(aporteNum)} {TEXTO_FRECUENCIA[frecuencia]}</span></li>
            <li><span>Plazo</span><span>{meses} {meses === 1 ? "mes" : "meses"} · hasta {mesYAnio(meses)}</span></li>
            <li><span>Nodos</span><span>{nodosValidos.length} · {usd(total)}</span></li>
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
