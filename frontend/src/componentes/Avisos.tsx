// Campana de avisos: recordatorios de cuotas, aportes, pagos por liberar, propuestas e hitos.
// Desde aquí la persona activa las notificaciones del dispositivo (Web Push): le llegan aunque la app esté cerrada.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, type Avisos, type Recordatorio, type TipoRecordatorio } from "../api";
import { useSesion } from "../sesion";
import { useApi } from "../util";
import { Icono, type NombreIcono } from "./Icono";

const ICONO: Record<TipoRecordatorio, NombreIcono> = {
  cuota: "reloj",
  cuota_atrasada: "alerta",
  pozo: "alcancia",
  entregar_pozo: "enviar",
  aporte: "objetivo",
  fondear: "candado",
  liberar: "check",
  propuesta: "chat",
  hito: "proyecto",
};

/** Qué dice el botón de cada pendiente en el Inicio. */
const VERBO: Record<TipoRecordatorio, string> = {
  cuota: "Pagar",
  cuota_atrasada: "Ponerme al día",
  pozo: "Ver",
  entregar_pozo: "Entregar",
  aporte: "Aportar",
  fondear: "Apartar",
  liberar: "Revisar",
  propuesta: "Responder",
  hito: "Ver",
};

type EstadoPush = "cargando" | "sin_soporte" | "iphone" | "sin_claves" | "bloqueado" | "apagado" | "activo";

const soportaPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const esIPhone = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function claveBytes(base64: string) {
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4);
  const b = atob((base64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/** «Hoy», «mañana», «en 3 días», «hace 2 días»… contado por días del calendario. */
function cuando(iso: string) {
  const a = new Date(iso);
  const b = new Date();
  const dias = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / 86400000);
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  if (dias === -1) return "Ayer";
  if (dias > 1 && dias <= 14) return `En ${dias} días`;
  if (dias < -1 && dias >= -14) return `Hace ${-dias} días`;
  return a.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

async function suscripcionActual() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/** Datos de la campana: se cargan una sola vez para toda la app y se refrescan al navegar y cada minuto. */
export function useAvisos() {
  const { usuario, version } = useSesion();
  const ruta = useLocation().pathname;
  const [datos, setDatos] = useState<Avisos | null>(null);
  const [push, setPush] = useState<EstadoPush>("cargando");
  const vinculado = useRef<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setDatos(await api.get<Avisos>("/avisos"));
    } catch {
      /* sin conexión: la campana queda como estaba */
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar, ruta, version]);

  useEffect(() => {
    const t = setInterval(recargar, 60000);
    const alVolver = () => document.visibilityState === "visible" && recargar();
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("volti:avisos", recargar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("volti:avisos", recargar);
    };
  }, [recargar]);

  // Estado de las notificaciones en este dispositivo. Si ya estaban activas, el dispositivo queda con la cuenta actual.
  useEffect(() => {
    if (!datos || !usuario) return;
    if (!soportaPush()) return setPush(esIPhone() ? "iphone" : "sin_soporte");
    if (!datos.push.disponible) return setPush("sin_claves");
    if (Notification.permission === "denied") return setPush("bloqueado");
    let vivo = true;
    // Si el navegador tarda en responder, se ofrece activar; si después confirma que ya estaba activo, se corrige.
    const tope = setTimeout(() => vivo && setPush((x) => (x === "cargando" ? "apagado" : x)), 6000);
    suscripcionActual()
      .then(async (s) => {
        if (!vivo) return;
        if (!s || Notification.permission !== "granted") return setPush("apagado");
        setPush("activo");
        if (vinculado.current !== usuario.id) {
          vinculado.current = usuario.id;
          const j = s.toJSON();
          const r = await api.post<Avisos>("/avisos/suscripcion", { endpoint: j.endpoint, keys: j.keys });
          if (vivo) setDatos(r);
        }
      })
      .catch(() => vivo && setPush("apagado"));
    return () => {
      vivo = false;
      clearTimeout(tope);
    };
  }, [datos?.push.disponible, usuario?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Pide permiso, suscribe el dispositivo y lo guarda. Devuelve false si la persona no dio permiso. */
  const activar = useCallback(async () => {
    if (!datos?.push.clavePublica) return false;
    const permiso = await Notification.requestPermission();
    if (permiso !== "granted") {
      setPush(permiso === "denied" ? "bloqueado" : "apagado");
      return false;
    }
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const opciones = { userVisibleOnly: true, applicationServerKey: claveBytes(datos.push.clavePublica) };
    const conTope = <T,>(promesa: Promise<T>) =>
      Promise.race([promesa, new Promise<never>((_, no) => setTimeout(() => no(new Error("El navegador no respondió.")), 90000))]);
    let s = await conTope(reg.pushManager.getSubscription());
    try {
      s = s ?? (await conTope(reg.pushManager.subscribe(opciones)));
    } catch {
      // Si el dispositivo estaba suscrito con otras claves, se vuelve a suscribir.
      await s?.unsubscribe();
      s = await conTope(reg.pushManager.subscribe(opciones));
    }
    const j = s.toJSON();
    setDatos(await api.post<Avisos>("/avisos/suscripcion", { endpoint: j.endpoint, keys: j.keys }));
    vinculado.current = usuario?.id ?? null;
    setPush("activo");
    return true;
  }, [datos?.push.clavePublica, usuario?.id]);

  const desactivar = useCallback(async () => {
    const s = await suscripcionActual();
    if (s) {
      await api.post<Avisos>("/avisos/suscripcion/quitar", { endpoint: s.endpoint }).then(setDatos, () => undefined);
      await s.unsubscribe();
    }
    setPush("apagado");
  }, []);

  const leer = useCallback(async (ids: string[] | "todos") => {
    setDatos(await api.post<Avisos>("/avisos/leidos", ids === "todos" ? { todos: true } : { ids }));
  }, []);

  return { datos, push, activar, desactivar, leer, recargar };
}

export type DatosCampana = ReturnType<typeof useAvisos>;

/** Activar, probar o explicar por qué no se pueden recibir notificaciones en este dispositivo. */
function PanelPush({ c }: { c: DatosCampana }) {
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const horario = c.datos?.push.horario ?? "";
  const hacer = async (fn: () => Promise<string | void>) => {
    setOcupado(true);
    setMensaje(null);
    try {
      const t = await fn();
      if (t) setMensaje({ tono: "ok", texto: t });
    } catch (e) {
      setMensaje({ tono: "error", texto: e instanceof Error ? e.message : "No se pudo completar." });
    } finally {
      setOcupado(false);
    }
  };

  let contenido;
  switch (c.push) {
    case "activo":
      contenido = (
        <>
          <p className="avisos-push-estado ok"><Icono nombre="check" tam={16} /> Notificaciones activas en este dispositivo</p>
          <p className="avisos-push-ayuda">{horario}: te llega lo que vence pronto, también con la app cerrada.</p>
          <div className="avisos-push-botones">
            <button
              type="button"
              className="boton chico"
              disabled={ocupado}
              onClick={() =>
                hacer(async () => {
                  const r = await api.post<{ enviados: number; titulo: string }>("/avisos/prueba");
                  return r.enviados ? `Listo: revisa tus notificaciones («${r.titulo}»).` : "No se pudo entregar. Desactiva y vuelve a activar los avisos.";
                })
              }
            >
              <Icono nombre="campana" tam={16} /> Enviarme un aviso ahora
            </button>
            <button type="button" className="boton enlace chico" disabled={ocupado} onClick={() => hacer(async () => { await c.desactivar(); })}>
              Desactivar
            </button>
          </div>
        </>
      );
      break;
    case "apagado":
      contenido = (
        <>
          <p className="avisos-push-ayuda"><strong>Recíbelos en tu celular o computador.</strong> {horario}, también con la app cerrada.</p>
          <button
            type="button"
            className="boton chico ancho"
            disabled={ocupado}
            onClick={() =>
              hacer(async () => {
                try {
                  if (!(await c.activar())) return;
                } catch {
                  throw new Error("Este navegador no dejó activar los avisos. Prueba en Chrome, Edge, Firefox o Safari, fuera del modo incógnito.");
                }
                return "Listo: este dispositivo recibirá tus avisos.";
              })
            }
          >
            <Icono nombre="campana" tam={16} /> Activar avisos en este dispositivo
          </button>
        </>
      );
      break;
    case "bloqueado":
      contenido = <p className="avisos-push-ayuda">Bloqueaste las notificaciones de este sitio. Para activarlas, toca el candado junto a la dirección y permite las notificaciones.</p>;
      break;
    case "iphone":
      contenido = <p className="avisos-push-ayuda">En iPhone, toca <strong>Compartir → Agregar a inicio</strong> y abre VOLTI desde ese ícono para recibir los avisos como notificación.</p>;
      break;
    case "sin_soporte":
      contenido = <p className="avisos-push-ayuda">Este navegador no recibe notificaciones. Los avisos quedan aquí, en la campana.</p>;
      break;
    case "sin_claves":
      contenido = <p className="avisos-push-ayuda">Las notificaciones al dispositivo se encienden cuando el servidor tiene sus claves (VAPID). Mientras tanto, los avisos quedan aquí.</p>;
      break;
    default:
      contenido = <p className="avisos-push-ayuda">Revisando las notificaciones de este dispositivo…</p>;
  }
  return (
    <div className="avisos-push">
      {contenido}
      {mensaje && <p className={"avisos-push-mensaje " + mensaje.tono}>{mensaje.texto}</p>}
    </div>
  );
}

/** Botón de campana con el número de avisos sin leer y su panel. */
export function Campana({ c, variante }: { c: DatosCampana; variante: "barra" | "lateral" }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navegar = useNavigate();
  const { search } = useLocation();

  // ?avisos=1 (lo usa la notificación de resumen) abre el panel.
  useEffect(() => {
    if (new URLSearchParams(search).get("avisos") === "1") setAbierto(true);
  }, [search]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAbierto(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);

  const d = c.datos;
  const n = d?.noLeidos ?? 0;
  const abrir = (r: Recordatorio) => {
    setAbierto(false);
    if (!r.leido) c.leer([r.id]).catch(() => undefined);
    navegar(r.enlace);
  };

  return (
    <div className={`avisos avisos-${variante}`} ref={ref}>
      <button
        type="button"
        className={"campana" + (n ? " con-avisos" : "")}
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        aria-label={n ? `Avisos: ${n} sin leer` : "Avisos"}
        data-guia="avisos"
      >
        <Icono nombre="campana" tam={variante === "lateral" ? 20 : 21} />
        {variante === "lateral" && <span className="campana-texto">Avisos</span>}
        {n > 0 && <span className="campana-numero">{n > 9 ? "9+" : n}</span>}
      </button>
      {abierto && (
        <div className="avisos-panel" role="dialog" aria-label="Avisos y recordatorios">
          <div className="avisos-cabecera">
            <div>
              <strong>Avisos</strong>
              <small>{n ? `${n} sin leer` : "Todo leído"}</small>
            </div>
            {n > 0 && (
              <button type="button" className="boton enlace chico" onClick={() => c.leer("todos").catch(() => undefined)}>
                Marcar todo como leído
              </button>
            )}
          </div>
          {!d ? (
            <p className="avisos-vacio">Cargando…</p>
          ) : d.recordatorios.length ? (
            <ul className="avisos-lista">
              {d.recordatorios.map((r) => (
                <li key={r.id}>
                  <button type="button" className={`aviso-item urgencia-${r.urgencia}` + (r.leido ? " leido" : "")} onClick={() => abrir(r)}>
                    <span className="aviso-icono"><Icono nombre={ICONO[r.tipo]} tam={18} /></span>
                    <span className="aviso-texto">
                      <strong>{r.titulo}</strong>
                      <small>{r.detalle}</small>
                      <em>{cuando(r.fecha)}</em>
                    </span>
                    {!r.leido && <i className="aviso-punto" aria-label="Sin leer" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="avisos-vacio"><Icono nombre="check" tam={18} /> Estás al día. Te avisamos 3 días antes de tu próxima cuota.</p>
          )}
          <PanelPush c={c} />
        </div>
      )}
    </div>
  );
}

/** En el Inicio: lo que la persona tiene que hacer ahora (los mismos recordatorios de la campana), con un botón para hacerlo. */
export function PendienteHoy() {
  const { datos } = useApi<Avisos>("/avisos");
  const navegar = useNavigate();
  if (!datos) return null;
  const urgentes = datos.recordatorios.filter((r) => r.urgencia !== "info");
  const proximo = datos.recordatorios.find((r) => r.urgencia === "info");
  const lista = urgentes.slice(0, 3);
  // Lo que no cabe aquí (más pendientes, o avisos informativos cuando hay pendientes) queda en la campana.
  const ocultos = datos.recordatorios.length - lista.length - (!lista.length && proximo ? 1 : 0);
  return (
    <section className={`tarjeta pendiente-hoy${lista.length ? "" : " al-dia"}`} aria-label="Lo que tienes pendiente">
      <div className="fila-entre">
        <h3>{lista.length ? (urgentes.length === 1 ? "Tienes 1 cosa pendiente" : `Tienes ${urgentes.length} cosas pendientes`) : "Estás al día"}</h3>
        {ocultos > 0 && (
          <button type="button" className="enlace-chico boton-texto" onClick={() => navegar({ search: "?avisos=1" })}>Ver todos los avisos</button>
        )}
      </div>
      {lista.length ? (
        <ul className="pendientes">
          {lista.map((r) => (
            <li key={r.id} className={`urgencia-${r.urgencia}`}>
              <span className="aviso-icono"><Icono nombre={ICONO[r.tipo]} tam={18} /></span>
              <div className="aviso-texto"><strong>{r.titulo}</strong><small>{cuando(r.fecha)} · {r.detalle}</small></div>
              <button type="button" className="boton chico" onClick={() => navegar(r.enlace)}>{VERBO[r.tipo]}</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pendiente-ok">
          <Icono nombre="check" tam={18} />
          <span>No tienes nada urgente.{proximo ? <> {proximo.titulo}. <button type="button" className="boton-texto" onClick={() => navegar(proximo.enlace)}>Ver</button></> : null}</span>
        </p>
      )}
    </section>
  );
}
