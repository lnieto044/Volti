import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type DetalleGrupo, type InvitacionGrupo, type Usuario } from "../api";
import { Aviso, Bandera, Cargando } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Logo } from "../componentes/Layout";
import { HuellaModal } from "../componentes/Social";
import { useSesion } from "../sesion";
import { PAISES, PAISES_BELO, enMoneda, usd, useApi } from "../util";

type Paso = 1 | 2 | 3 | 4 | 5;
const ENVIO_FAMILIAR = 60;

/** Vista 8: alguien que nunca tuvo banco se une desde un link y paga su primera cuota en minutos. */
export function UnirseCajita() {
  const { codigo } = useParams();
  const { cambiar } = useSesion();
  const navegar = useNavigate();
  const inv = useApi<InvitacionGrupo>(`/grupos/invitacion/${codigo}`);
  const [paso, setPaso] = useState<Paso>(1);
  const [nombre, setNombre] = useState("Rosa Mamani");
  const [pais, setPais] = useState("pe");
  const [documento, setDocumento] = useState("");
  const [capturas, setCapturas] = useState<Record<string, "no" | "cargando" | "lista">>({ dni: "no", selfie: "no", huella: "no" });
  const [cuenta, setCuenta] = useState<{ usuario: Usuario; grupo: DetalleGrupo } | null>(null);
  const [saldo, setSaldo] = useState(0);
  const [pagando, setPagando] = useState(false);
  const [pagado, setPagado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const inicio = useRef(Date.now());
  const [segundos, setSegundos] = useState(0);

  useEffect(() => {
    if (paso === 5) return;
    const t = setInterval(() => setSegundos(Math.round((Date.now() - inicio.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [paso]);

  // Paso 4: Lucía le manda US$ 60 desde su cuenta Belo para la primera cuota.
  useEffect(() => {
    if (paso !== 4 || !cuenta || saldo > 0) return;
    const liderId = inv.datos?.lider.id;
    if (!liderId) return;
    api
      .post("/billetera/transferencias", { aUsuarioId: cuenta.usuario.id, montoUsd: ENVIO_FAMILIAR, descripcion: `Para tu primera cuota en «${inv.datos?.grupo.nombre}»` }, liderId)
      .then(() => setSaldo(ENVIO_FAMILIAR))
      .catch((e) => setError(e instanceof Error ? e.message : "No llegó el envío."));
  }, [paso, cuenta, saldo, inv.datos]);

  if (inv.error) {
    return (
      <div className="alta-pagina">
        <div className="alta-cabecera"><Logo /></div>
        <div className="alta-tarjeta"><Aviso tipo="error">{inv.error}</Aviso></div>
      </div>
    );
  }
  if (!inv.datos) return <div className="alta-pagina"><Cargando /></div>;
  const v = inv.datos;
  const g = v.grupo;
  const lider = v.lider.nombre.split(" ")[0];
  const total = v.calculo.pagoPorTurnoUsd;
  const reloj = `${Math.floor(segundos / 60)} min ${String(segundos % 60).padStart(2, "0")} s`;

  function capturar(k: string) {
    if (capturas[k] !== "no") return;
    setCapturas((c) => ({ ...c, [k]: "cargando" }));
    setTimeout(() => setCapturas((c) => ({ ...c, [k]: "lista" })), 900);
  }

  async function crearCuenta() {
    setEnviando(true);
    setError(null);
    try {
      const r = await api.post<{ usuario: Usuario; grupo: DetalleGrupo }>(`/grupos/invitacion/${codigo}/unirse`, { nombre, documento, pais });
      setCuenta(r);
      setPaso(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setEnviando(false);
    }
  }

  const capturasListas = Object.values(capturas).every((x) => x === "lista");

  return (
    <div className="alta-pagina">
      <div className="alta-cabecera">
        <Logo />
        <span className="cronometro"><Icono nombre="reloj" tam={15} /> {reloj}</span>
      </div>
      <div className="alta-tarjeta" key={paso}>
        <div className="alta-pasos">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= paso ? "hecho" : ""} />)}</div>
        {error && <Aviso tipo="error">{error}</Aviso>}

        {paso === 1 && (
          <div className="form">
            <span className="etiqueta">1 · Invitación</span>
            <h1>{lider} te invitó a «{g.nombre}»</h1>
            <p className="muted">Una cajita de ahorro en familia: cada mes alguien recibe el pozo completo y una reserva cubre si alguien se atrasa. <strong>No necesitas banco.</strong></p>
            <ul className="lineas">
              <li><span>Cuota</span><strong>{usd(g.cuotaUsd)} + {usd(v.calculo.reservaPorTurnoUsd)} de reserva = {usd(total)}</strong></li>
              <li><span>En tu moneda</span><span>{enMoneda(total, pais)}</span></li>
              <li><span>Personas</span><span>{g.personas} · faltas {v.cupos === 1 ? "tú" : `tú y ${v.cupos - 1} más`}</span></li>
              <li><span>Cada turno recibe</span><strong>{usd(v.calculo.pozoUsd)}</strong></li>
              <li><span>Líder</span><span>{v.lider.nombre} · {v.puntaje.cerradas.total ? `puntaje ${v.puntaje.total} (${v.puntaje.etiqueta.toLowerCase()})` : "primera cajita como líder · identidad verificada"}</span></li>
            </ul>
            <div className="persona" style={{ flexWrap: "wrap" }}>
              {v.miembros.map((m) => (
                <span key={m.nombre} className="pildora gris" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Bandera pais={m.pais} tam={14} /> {m.nombre.split(" ")[0]}</span>
              ))}
            </div>
            <button className="boton ancho" onClick={() => setPaso(2)} disabled={v.cupos === 0 || g.estado !== "invitando"}>Quiero unirme</button>
            {g.estado !== "invitando" && <Aviso tipo="alerta">Esta cajita ya completó su grupo.</Aviso>}
          </div>
        )}

        {paso === 2 && (
          <div className="form">
            <span className="etiqueta">2 · Tu cuenta Belo</span>
            <h2>Crea tu cuenta con tu documento, una selfie y tu huella</h2>
            <p className="muted chico">Sin contraseñas: entras con tu huella. Belo verifica tu identidad antes de tu primera cuota.</p>
            <label className="campo"><span>Tu nombre</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} /></label>
            <div className="campos-dos">
              <label className="campo">
                <span>País</span>
                <select value={pais} onChange={(e) => setPais(e.target.value)}>
                  {PAISES_BELO.map((p) => <option key={p} value={p}>{PAISES[p].nombre}</option>)}
                </select>
              </label>
              <label className="campo"><span>Número de documento</span><input value={documento} onChange={(e) => setDocumento(e.target.value)} inputMode="numeric" placeholder="DNI" maxLength={20} /></label>
            </div>
            <div className="capturas">
              {([["dni", "Foto del DNI", "documentoId"], ["selfie", "Selfie", "camaraFoto"], ["huella", "Huella", "huella"]] as const).map(([k, t, ic]) => (
                <button key={k} type="button" className={"captura" + (capturas[k] === "lista" ? " lista" : "")} onClick={() => capturar(k)}>
                  <span className={capturas[k] === "cargando" ? "cargando-captura" : ""}><Icono nombre={capturas[k] === "lista" ? "check" : capturas[k] === "cargando" ? "reloj" : ic} tam={26} /></span>
                  {t}
                </button>
              ))}
            </div>
            <button className="boton ancho" disabled={!capturasListas || nombre.trim().length < 2 || documento.replace(/\D/g, "").length < 6 || enviando} onClick={crearCuenta}>
              {enviando ? "Verificando…" : "Crear mi cuenta"}
            </button>
          </div>
        )}

        {paso === 3 && (
          <div className="form">
            <span className="etiqueta">3 · Dólar digital</span>
            <h2>Tu plata en dólares digitales</h2>
            <ul className="pasos-lista">
              <li><span className="num-circulo">1</span><div><strong>Vale lo mismo que un dólar</strong><small>Cada dólar digital equivale a un dólar de Estados Unidos.</small></div></li>
              <li><span className="num-circulo">2</span><div><strong>Cuida tus ahorros</strong><small>No pierde valor si tu moneda baja; por eso la cuota de la cajita está en dólares.</small></div></li>
              <li><span className="num-circulo">3</span><div><strong>Lo cambias cuando quieras</strong><small>Belo lo convierte a {PAISES[pais]?.moneda === "PEN" ? "soles" : "tu moneda"} y lo usas con QR o tarjeta.</small></div></li>
            </ul>
            <button className="boton ancho" onClick={() => setPaso(4)}>Entendido</button>
          </div>
        )}

        {paso === 4 && cuenta && (
          <div className="form">
            <span className="etiqueta">4 · Primera cuota</span>
            <h2>{saldo ? `Te llegaron ${usd(saldo)} de ${lider}` : `Esperando el envío de ${lider}…`}</h2>
            <div className="cobro-hero">
              <small>Saldo en tu cuenta Belo</small>
              <strong>{usd(pagado ? saldo - total : saldo, true)}</strong>
              <small>{enMoneda(pagado ? saldo - total : saldo, pais)}</small>
            </div>
            <ul className="lineas">
              <li><span>Tu cuota de «{g.nombre}»</span><strong>{usd(total)}</strong></li>
              <li><span>Va a</span><span>El pozo del grupo, dentro de Belo</span></li>
              <li><span>Comisión</span><span>Sin comisión</span></li>
            </ul>
            {!pagado ? (
              <button className="boton ancho" disabled={!saldo} onClick={() => setPagando(true)}><Icono nombre="huella" tam={18} /> Pagar mi cuota de {usd(total)}</button>
            ) : (
              <button className="boton ancho" onClick={() => setPaso(5)}>Continuar</button>
            )}
          </div>
        )}

        {paso === 5 && cuenta && (
          <div className="exito-grande">
            <span className="sello"><Icono nombre="check" tam={40} /></span>
            <h1>¡Listo, {cuenta.usuario.nombre.split(" ")[0]}!</h1>
            <p>En <strong>{reloj}</strong> ya sos parte de «{g.nombre}» y empezaste tu historial de cuotas puntuales.</p>
            <div className="botones" style={{ justifyContent: "center" }}>
              <button className="boton" onClick={() => { cambiar(cuenta.usuario.id); navegar("/mi-cajita"); }}>Entrar como {cuenta.usuario.nombre.split(" ")[0]}</button>
              <Link className="boton secundario" to="/familia">Volver a la vista de {lider}</Link>
            </div>
          </div>
        )}
      </div>

      {pagando && cuenta && (
        <HuellaModal
          titulo="Tu primera cuota"
          detalle={<p className="muted" style={{ margin: 0 }}>{usd(total)} al pozo de «{g.nombre}»</p>}
          onCerrar={() => setPagando(false)}
          onConfirmar={async () => {
            await api.post(`/grupos/${g.id}/cuotas/pagar`, { confirmacion: "huella" }, cuenta.usuario.id);
            setPagado(true);
          }}
        />
      )}
    </div>
  );
}
