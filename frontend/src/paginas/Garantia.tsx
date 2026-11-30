import { useEffect, useRef, useState } from "react";
import { api, type UsuarioPublico } from "../api";
import { Aviso, Cargando, Cifra, Stat } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { SelectorGrupo, SinCajita, useGrupo } from "./MiCajita";
import { PASOS_CASCADA, usd } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

interface Escenario {
  usuario: UsuarioPublico;
  turno: number;
  resultado: {
    pasos: { paso: string; titulo: string; aplica: boolean; detalle: string }[];
    cubiertoReservaUsd: number;
    cubiertoGrupoUsd: number;
    porPersonaGrupoUsd: number;
    descuentoTurnoUsd: number;
    recibeTurnoUsd: number;
    reservaRestanteUsd: number;
    bloqueado: boolean;
  };
}

export function Garantia() {
  const { lista, det } = useGrupo();
  const [elegido, setElegido] = useState<string>("");
  const [escenario, setEscenario] = useState<Escenario | null>(null);
  const [actual, setActual] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const resultado = useRef<HTMLDivElement>(null);

  // Recorre la cascada paso a paso cuando se prueba un atraso.
  useEffect(() => {
    if (!escenario) return;
    setActual(0);
    const t = setInterval(() => setActual((x) => (x >= 5 ? (clearInterval(t), 5) : x + 1)), 900);
    return () => clearInterval(t);
  }, [escenario]);

  if (lista.error) return <Aviso tipo="error">{lista.error}</Aviso>;
  if (!lista.datos) return <Cargando />;
  if (!lista.datos.length) return <SinCajita />;
  if (det.error) return <Aviso tipo="error">{det.error}</Aviso>;
  if (!det.datos) return <Cargando />;
  const d = det.datos;
  const g = d.grupo;
  const caso = d.caso;
  const candidatos = d.miembros.filter((m) => !m.esReceptor);
  // Primero quienes todavía no cobraron (el caso que más se entiende), después el resto.
  const yaAtrasado = (m: (typeof candidatos)[number]) => m.usuario.id === caso?.usuario.id;
  const enOrden = [
    ...candidatos.filter((m) => !m.recibio && !yaAtrasado(m)),
    ...candidatos.filter((m) => m.recibio && !yaAtrasado(m)),
    ...candidatos.filter(yaAtrasado),
  ];

  /** Simula que esa persona no paga este mes. Sin elegir a nadie, prueba con la siguiente de la lista. */
  async function probar(id?: string) {
    const siguiente = enOrden[escenario ? (enOrden.findIndex((m) => m.usuario.id === escenario.usuario.id) + 1) % enOrden.length : 0];
    const quien = id || siguiente?.usuario.id;
    if (!quien) return;
    setElegido(quien);
    setError(null);
    try {
      setEscenario(await api.get<Escenario>(`/grupos/${g.id}/escenario/${quien}`));
      // El resultado queda a la vista, resaltado, aunque el botón esté más arriba o abajo.
      setTimeout(() => resultado.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    }
  }

  const aplicaReal = (paso: string) => {
    if (!caso) return paso === "recordatorio";
    if (paso === "grupo") return caso.cubiertoGrupoUsd > 0;
    if (paso === "descuento") return !caso.yaCobro;
    if (paso === "reputacion") return true;
    return true;
  };
  const pasos = escenario
    ? escenario.resultado.pasos
    : PASOS_CASCADA.map((p) => ({ paso: p.paso, titulo: p.titulo, aplica: ["recordatorio", "gracia", "reserva"].includes(p.paso) && aplicaReal(p.paso), detalle: "" }));
  const texto = (paso: string) => PASOS_CASCADA.find((p) => p.paso === paso)?.texto ?? "";

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">VOLTI · Garantía solidaria</span>
        <h1>Si alguien falla, el grupo no pierde<BotonAyuda /></h1>
        <p className="muted">Cada persona deja el {g.reservaPct} % de su cuota en una reserva bloqueada. Es una alcancía de Belo, pero del grupo. Así el atraso de uno no perjudica al resto.</p>
      </div>
      <SelectorGrupo lista={lista.datos} activo={g.id} base="/garantia" />

      <div className="stats-cuatro">
        <Stat destacado etiqueta="Reserva disponible" valor={<Cifra valor={d.reserva.disponibleUsd} formato={(v) => usd(Math.round(v))} />} />
        <Stat etiqueta={`Juntado en ${d.reserva.meses} ${d.reserva.meses === 1 ? "mes" : "meses"}`} valor={usd(d.reserva.juntadoUsd)} />
        <Stat etiqueta="Usado para cubrir" valor={usd(d.reserva.usadoUsd)} color="#a16207" />
        <Stat etiqueta="Por persona al mes" valor={usd(d.calculo.reservaPorTurnoUsd)} />
      </div>

      <section className="tarjeta">
        <div className="fila-entre">
          <h3>Qué pasa si alguien no paga</h3>
          <div className="escenario-barra">
            <select
              value={elegido}
              onChange={(e) => (e.target.value ? probar(e.target.value) : setElegido(""))}
              aria-label="Persona que se atrasa"
            >
              <option value="">¿Quién se atrasa?</option>
              {candidatos.map((m) => (
                <option key={m.usuario.id} value={m.usuario.id}>{m.usuario.nombre} · turno {m.miembro.turno || "?"}{m.recibio ? " (ya cobró)" : ""}</option>
              ))}
            </select>
            <button className="boton chico boton-simular" onClick={() => probar()}>
              <Icono nombre="rayo" tam={16} /> {escenario ? "Simular otro atraso" : "Simular un atraso"}
            </button>
            {escenario && <button className="boton enlace chico" onClick={() => { setEscenario(null); setActual(-1); setElegido(""); }}>Ver el caso real</button>}
          </div>
        </div>
        {!escenario && (
          <p className="muted">
            {caso
              ? `Este mes ${caso.usuario.nombre.split(" ")[0]} se atrasó: la reserva cubrió sus ${usd(caso.cubiertoReservaUsd)}${caso.receptor ? ` y ${caso.receptor.nombre.split(" ")[0]} cobró el pozo completo` : ""}. Toca «Simular un atraso» para ver qué pasaría con otra persona.`
              : "Nadie se ha atrasado en esta cajita. Toca «Simular un atraso» para ver cómo se resolvería:"}
          </p>
        )}
        {error && <Aviso tipo="error">{error}</Aviso>}
        {escenario && (
          <div className="simulacion" ref={resultado} key={escenario.usuario.id} aria-live="polite">
            <div className="simulacion-cabecera">
              <h3>Simulación: {escenario.usuario.nombre.split(" ")[0]} no paga este mes</h3>
              <span className="pildora">Es solo una prueba · no mueve plata</span>
            </div>
            <div className="simulacion-cifras">
              <div className="ok"><span>Cubre la reserva</span><strong>{usd(escenario.resultado.cubiertoReservaUsd)}</strong></div>
              <div><span>Pone el grupo</span><strong>{usd(escenario.resultado.cubiertoGrupoUsd)}</strong></div>
              <div className="ok"><span>Quien tiene el turno cobra</span><strong>{usd(escenario.resultado.recibeTurnoUsd)}</strong></div>
              <div><span>Se descuenta de su turno</span><strong>{usd(escenario.resultado.descuentoTurnoUsd)}</strong></div>
            </div>
            <p>
              {escenario.resultado.cubiertoGrupoUsd
                ? `La reserva no alcanza sola: cada persona pone ${usd(escenario.resultado.porPersonaGrupoUsd, true)} y se le devuelve al cerrar. `
                : `A la reserva le quedan ${usd(escenario.resultado.reservaRestanteUsd)} para otros atrasos. `}
              {escenario.resultado.bloqueado
                ? "Con este atraso suma dos: no podrá entrar a otra cajita por 3 meses."
                : `Si ${escenario.usuario.nombre.split(" ")[0]} se pone al día, recibe su pozo entero, sin intereses.`}{" "}
              Abajo ves los 6 pasos en orden.
            </p>
          </div>
        )}
        <div className="cascada">
          {pasos.map((p, i) => (
            <div key={p.paso} className={"paso-cascada" + (p.aplica && (!escenario || i <= actual) ? " aplica" : "") + (escenario && i === actual ? " actual" : "")}>
              <span className="num-circulo">{i + 1}</span>
              <div>
                <h3>{p.titulo}</h3>
                <p>{texto(p.paso)}</p>
                {escenario && i <= actual && p.detalle && <p className="detalle-paso">{p.detalle}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="dos-tarjetas">
        <section className="tarjeta">
          {caso ? (
            <>
              <h3>Caso de este mes: {caso.usuario.nombre.split(" ")[0]}</h3>
              <ul className="lineas">
                <li><span>Cuota que no llegó</span><strong>{usd(caso.cuotaUsd)}</strong></li>
                <li><span>Cubierto por la reserva</span><strong className="ok">{usd(caso.cubiertoReservaUsd)}</strong></li>
                <li><span>Cubierto por el grupo</span><span>{usd(caso.cubiertoGrupoUsd)}</span></li>
                <li><span>{caso.receptor ? `${caso.receptor.nombre.split(" ")[0]} recibió` : "Quien tenía el turno recibió"}</span><strong>{usd(caso.recibioUsd)} completos</strong></li>
                <li>
                  <span>{caso.usuario.nombre.split(" ")[0]} cobra en su turno (mes {caso.turno})</span>
                  <span>{caso.regularizada ? `${usd(g.cuotaUsd * g.personas)}: ya se puso al día` : caso.yaCobro ? "Ya cobró: baja su reputación" : `${usd(caso.cobraEnSuTurnoUsd)} si no se pone al día`}</span>
                </li>
              </ul>
              <div className="caso-nota">Lo descontado a {caso.usuario.nombre.split(" ")[0]} vuelve a la reserva. Nadie cobra intereses: si se pone al día, recibe su pozo entero.</div>
            </>
          ) : (
            <>
              <h3>Sin atrasos</h3>
              <p className="muted">Todas las cuotas de esta cajita llegaron. Si alguien se atrasa, aquí verás cuánto cubrió la reserva y cuánto se descuenta de su turno.</p>
            </>
          )}
        </section>

        <section className="tarjeta">
          <h3>Por qué funciona</h3>
          <ul className="lista-puntos">
            <li><strong>La líder recibe al final.</strong> Así es la primera interesada en que el grupo cumpla.</li>
            <li><strong>Turnos y pagos a la vista.</strong> Todo el grupo ve quién pagó, sin cuadernos ni capturas.</li>
            <li><strong>Reserva bloqueada.</strong> Nadie la puede retirar hasta que cierre la cajita; si nadie falla, vuelve a cada persona.</li>
            <li><strong>Reputación que pesa.</strong> Pagar a tiempo suma a tu historial; con 2 atrasos no puedes entrar a otra cajita por 3 meses.</li>
          </ul>
          <div className="rentabilidad">
            <span className="opcion-numero" style={{ color: "var(--violeta)" }}>Rentabilidad de la reserva (si aplica)</span>
            <ul className="lineas">
              <li><span>Reserva promedio guardada</span><span>{usd(d.rendimiento.reservaPromedioUsd)}</span></li>
              <li><span>Rendimiento supuesto en alcancía Belo</span><span>{d.rendimiento.pct} % anual</span></li>
              <li><span>Ganancia estimada al cerrar</span><strong>{usd(d.rendimiento.gananciaUsd, true)}</strong></li>
            </ul>
            <p className="muted chico" style={{ margin: 0 }}>Se reparte entre el grupo al cerrar. Supuesto ilustrativo: depende de lo que Belo ofrezca en cada país.</p>
          </div>
        </section>
      </div>
    </>
  );
}
