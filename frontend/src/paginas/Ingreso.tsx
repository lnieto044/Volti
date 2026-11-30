import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type Inicio, type ResumenCajita } from "../api";
import { Aviso, Cargando, Cifra, Progreso } from "../componentes/Basicos";
import { AporteFormulario } from "../componentes/Formularios";
import { Icono } from "../componentes/Icono";
import { Recorrido } from "../componentes/Recorrido";
import { useSesion } from "../sesion";
import { CATEGORIA, enMoneda, hace, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const EMOJI: Record<string, string> = { emprendimiento: "🚀", educacion: "🎓", vivienda: "🏠", salud: "💚", familia: "👪", viaje: "✈️" };

/** Aporte mensual equivalente de una cajita (para saber cuántos meses adelanta un aporte). */
const mensual = (c: ResumenCajita) => {
  const a = c.cajita.aporte;
  return a.frecuencia === "semanal" ? a.montoUsd * 4.33 : a.frecuencia === "quincenal" ? a.montoUsd * 2 : a.montoUsd;
};

/** Sugerencia de la IA de Belo: cuánto apartar del cobro y a qué cajita. La decisión es de la persona. */
function sugerencia(cobroUsd: number, saldoUsd: number, cajitas: ResumenCajita[], principalId?: string) {
  const activas = cajitas.filter((c) => c.cajita.estado === "activa" && c.depositadoUsd < c.cajita.metaUsd);
  if (!activas.length || cobroUsd <= 0) return null;
  // Primero la cajita principal (la que la persona tiene en el centro de su inicio); si no, la más próxima a cumplirse.
  const elegida = activas.find((c) => c.cajita.id === principalId) ?? [...activas].sort((a, b) => a.mesesRestantes - b.mesesRestantes || b.avancePct - a.avancePct)[0];
  const pct = saldoUsd > cobroUsd * 0.6 ? 30 : 20;
  const monto = Math.max(10, Math.min(elegida.cajita.metaUsd - elegida.depositadoUsd, Math.round((cobroUsd * pct) / 100 / 10) * 10));
  const meses = Math.max(1, Math.ceil(monto / Math.max(1, mensual(elegida))));
  return { cajita: elegida, pct, monto, meses };
}

export function Ingreso() {
  const { pais, refrescar } = useSesion();
  const { datos, error, recargar } = useApi<Inicio>("/inicio");
  const [dirigir, setDirigir] = useState<{ monto?: number; cajita?: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [registrando, setRegistrando] = useState(false);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const cobro = datos.ultimoIngreso;
  const s = cobro ? sugerencia(cobro.montoUsd, datos.usuario.saldoUsd, datos.cajitas, datos.principal?.resumen.cajita.id) : null;
  const [origen, detalle] = (cobro?.descripcion ?? "").split(" · ");

  async function registrarCobro() {
    setRegistrando(true);
    await api.post("/billetera/ingresos", { montoUsd: 1200, descripcion: "Cobro de Atlas Studio (España) · cuenta virtual USD" });
    await Promise.all([recargar(), refrescar()]);
    setRegistrando(false);
  }

  return (
    <>
      <Recorrido paso={1} cajitaId={s?.cajita.cajita.id} />
      <div className="cabecera-pagina">
        <span className="etiqueta">Cajitas con intención</span>
        <h1>Te llegó plata. ¿A dónde la diriges?<BotonAyuda /></h1>
      </div>
      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}

      <div className="ingreso-grid">
        <div>
          {cobro ? (
            <div className="cobro-hero">
              <small>Cobro recibido · {detalle ?? "cuenta virtual USD"}</small>
              <strong><Cifra valor={cobro.montoUsd} formato={(v) => usd(Math.round(v))} /></strong>
              <small>{origen.replace(/^Cobro de /, "de ")} · {hace(cobro.fecha)} · {enMoneda(cobro.montoUsd, pais)}</small>
            </div>
          ) : (
            <Aviso>Todavía no te llega un cobro este mes.</Aviso>
          )}

          <div className="opciones-ingreso">
            <Link to="/cajitas/nueva" className="opcion-ingreso">
              <span className="emoji">🎯</span>
              <div className="crece"><strong>Crear una cajita con intención</strong><small>Dale un propósito y arma tu red de nodos</small></div>
              <span className="pildora">Nuevo</span>
            </Link>
            {datos.cajitas.filter((c) => c.cajita.estado === "activa").map((c) => (
              <Link key={c.cajita.id} to={`/cajitas/${c.cajita.id}`} className="opcion-ingreso">
                <span className="emoji">{EMOJI[c.cajita.categoria] ?? "🐷"}</span>
                <div className="crece">
                  <strong>{c.cajita.titulo}</strong>
                  <small>{c.nodosCompletos} de {c.nodosTotal} nodos cumplidos · {usd(c.depositadoUsd)} de {usd(c.cajita.metaUsd)}</small>
                  <Progreso valor={c.avancePct} color={c.cajita.color} />
                </div>
              </Link>
            ))}
            {datos.grupos.filter((g) => g.grupo.estado === "activa").map((g) => (
              <Link key={g.grupo.id} to={`/mi-cajita/${g.grupo.id}`} className="opcion-ingreso">
                <span className="emoji">👥</span>
                <div className="crece"><strong>{g.grupo.nombre}</strong><small>Turno {g.grupo.turnoActual} de {g.grupo.personas} · cuota {usd(g.grupo.cuotaUsd)}</small></div>
                <span className={`pildora ${g.miEstado === "al_dia" ? "verde" : "ambar"}`}>{g.miEstado === "al_dia" ? "Al día" : g.miEstado === "atrasada" ? "Atrasada" : "Cuota pendiente"}</span>
              </Link>
            ))}
          </div>

          {s && (
            <div className="sugerencia-ia">
              <strong>✨ Sugerencia de Belo IA</strong>
              Apartar el {s.pct} % de este cobro ({usd(s.monto)}) a tu cajita «{s.cajita.cajita.titulo}» te deja {s.meses} {s.meses === 1 ? "mes" : "meses"} más cerca de tu meta.
              <div className="muted chico">La sugerencia es de la IA; la decisión es tuya.</div>
            </div>
          )}
          <div className="botones">
            <button className="boton" disabled={!datos.cajitas.length} onClick={() => setDirigir({ monto: s?.monto, cajita: s?.cajita.cajita.id })}>
              <Icono nombre="enviar" tam={18} /> Dirigir mi ingreso
            </button>
            <button className="boton secundario" onClick={registrarCobro} disabled={registrando}>{registrando ? "Registrando…" : "Registrar un cobro nuevo"}</button>
          </div>
        </div>

        <aside className="columna">
          <section className="tarjeta">
            <h3>Del ingreso al propósito</h3>
            <ol className="pasos-lista">
              <li><span className="num-circulo">1</span><div><strong>Recibes un cobro</strong><small>En tu cuenta virtual en USD de Belo.</small></div></li>
              <li><span className="num-circulo">2</span><div><strong>Decides a dónde va</strong><small>Una cajita con propósito, meta y plazo; la plata queda en Belo.</small></div></li>
              <li><span className="num-circulo">3</span><div><strong>Armas tu red de nodos</strong><small>Cada paso es un check con monto, responsable y plazo.</small></div></li>
              <li><span className="num-circulo">4</span><div><strong>Vinculas a quien recibe</strong><small>Con la IA de Belo o invitando por WhatsApp.</small></div></li>
              <li><span className="num-circulo">5</span><div><strong>Belo libera el pago</strong><small>Cuando se cumple el check y el tramo está fondeado.</small></div></li>
            </ol>
          </section>
          {datos.cajitas.length > 0 && (
            <section className="tarjeta">
              <h3>Tus propósitos</h3>
              <ul className="lista">
                {datos.cajitas.slice(0, 4).map((c) => (
                  <li key={c.cajita.id}>
                    <span className="punto-color" style={{ background: c.cajita.color }} />
                    <div className="lista-texto"><strong>{c.cajita.titulo}</strong><small>{CATEGORIA[c.cajita.categoria]} · {c.avancePct}%</small></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {dirigir && (
        <AporteFormulario
          abierto
          cajitas={datos.cajitas}
          cajitaInicial={dirigir.cajita}
          montoInicial={dirigir.monto}
          saldoUsd={datos.usuario.saldoUsd}
          onCerrar={() => setDirigir(null)}
          onHecho={async () => {
            setDirigir(null);
            setAviso("Listo: tu ingreso quedó en tu cajita, dentro de Belo.");
            await Promise.all([recargar(), refrescar()]);
          }}
        />
      )}
    </>
  );
}
