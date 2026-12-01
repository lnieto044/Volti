// Recordatorios: lo que cada persona tiene que hacer pronto (cuotas, aportes, pagos por liberar, propuestas e hitos).
// Se ven en la campana de la app y, si la persona los activa, llegan como notificación al celular o al computador,
// también con la app cerrada (Web Push estándar). Un envío diario (cron de Vercel) manda los que todavía no se avisaron.
import webpush from "web-push";
import { accionesHito, venceAprobacion } from "../domain/pool";
import type { Avisos, EstadoAvisos, Recordatorio, SuscripcionPush, Usuario } from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import type { ServicioGrupos } from "./grupos";
import { conflicto, invalido, noEncontrado } from "./errores";

const DIA = 86400000;
const ZONA = "America/Bogota";
const DESFASE = 5 * 3600000; // Colombia es UTC-5 (sin horario de verano): «hoy» se cuenta en hora local
export const AVISAR_ANTES = 3; // días antes del vencimiento
const MAX_GUARDADOS = 300;
const MAX_DISPOSITIVOS = 8;
const ESPERA_PRUEBA_MS = 20000;
export const HORARIO_ENVIO = "Todos los días a las 8:00 a. m. (hora de Colombia)";

/** Servicios de push de los navegadores: Chrome, Edge y Android; Firefox; Windows; Safari en iPhone y Mac. */
const HOSTS_PUSH = /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;

export interface ConfigPush {
  clavePublica?: string;
  clavePrivada?: string;
  sujeto?: string;
}
/** Manda un aviso a un dispositivo. Si el dispositivo ya no existe, lanza un error con statusCode 404 o 410. */
export type EnviarPush = (s: SuscripcionPush, cuerpo: string, urgente: boolean) => Promise<void>;

/** Días entre hoy y la fecha, contados en hora de Colombia (0 = hoy, 1 = mañana, -1 = ayer). */
export function diasHasta(iso: string, ahora = new Date()) {
  const a = new Date(new Date(iso).getTime() - DESFASE);
  const b = new Date(ahora.getTime() - DESFASE);
  return Math.round((Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()) - Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate())) / DIA);
}
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", timeZone: ZONA });
const usd = (n: number) => `US$ ${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;
const cop = (n: number) => `$ ${n.toLocaleString("es-CO")} COP`;
const nombreCorto = (u?: Usuario) => (u ? u.nombre.split(" ")[0] : "La otra persona");
const ORDEN = { alta: 0, media: 1, info: 2 } as const;

/** Envío real con Web Push (VAPID). */
function enviarConWebPush(c: Required<ConfigPush>): EnviarPush {
  return async (s, cuerpo, urgente) => {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, cuerpo, {
      vapidDetails: { subject: c.sujeto, publicKey: c.clavePublica, privateKey: c.clavePrivada },
      TTL: 24 * 3600,
      urgency: urgente ? "high" : "normal",
      timeout: 8000,
    });
  };
}

export function crearServicioRecordatorios(repos: Repos, grupos: ServicioGrupos, config: ConfigPush = {}, enviarPrueba?: EnviarPush) {
  const disponible = !!(config.clavePublica && config.clavePrivada);
  const enviar: EnviarPush | null =
    enviarPrueba ?? (disponible ? enviarConWebPush({ clavePublica: config.clavePublica!, clavePrivada: config.clavePrivada!, sujeto: config.sujeto || "https://github.com/lnieto044/Volti" }) : null);

  const usuario = (id: string) => {
    const u = repos.usuarios.buscar(id);
    if (!u) throw noEncontrado("La persona");
    return u;
  };
  const estado = (u: Usuario): EstadoAvisos => u.avisos ?? {};
  const guardar = (u: Usuario, cambios: Partial<EstadoAvisos>) => repos.usuarios.actualizar(u.id, { avisos: { ...estado(u), ...cambios } });

  /** Todo lo que la persona tiene pendiente o por venir, del más urgente al menos urgente. */
  function calcular(usuarioId: string, ahora = new Date()): Recordatorio[] {
    const u = usuario(usuarioId);
    const leidos = new Set(estado(u).leidos ?? []);
    const lista: Omit<Recordatorio, "leido">[] = [];
    const hoy = ahora.toISOString();

    // 1. Cajitas sociales: la cuota, el pozo y (para la líder) entregar el pozo.
    for (const r of grupos.misGrupos(u.id).filter((x) => x.grupo.estado === "activa")) {
      const g = r.grupo;
      const enlace = `/mi-cajita/${g.id}`;
      const d = grupos.detalle(g.id, u.id);
      const pc = d.proximaCuota;
      if (pc) {
        const n = diasHasta(pc.vence, ahora);
        const monto = `${usd(pc.totalUsd)} (cuota ${usd(pc.cuotaUsd)} + reserva ${usd(pc.reservaUsd)})`;
        if (pc.cuotaId && n < 0) {
          lista.push({
            id: `cuota-atrasada:${pc.cuotaId}`, tipo: "cuota_atrasada", urgencia: "alta", fecha: pc.vence, enlace,
            titulo: `Tu cuota de «${g.nombre}» está atrasada`,
            detalle: `Vencía el ${fechaCorta(pc.vence)}: ${monto}. Págala hoy; si no, la reserva la cubre y se descuenta de tu turno, sin intereses.`,
          });
        } else if (n >= 0 && n <= AVISAR_ANTES) {
          const tramo = n === 0 ? "hoy" : n === 1 ? "1d" : "3d";
          lista.push({
            id: `cuota:${g.id}:${pc.periodo}:${tramo}`, tipo: "cuota", urgencia: n <= 1 ? "alta" : "media", fecha: pc.vence, enlace,
            titulo: n === 0 ? `Hoy vence tu cuota de «${g.nombre}»` : n === 1 ? `Mañana vence tu cuota de «${g.nombre}»` : `Tu cuota de «${g.nombre}» vence en ${n} días`,
            detalle: `${monto}. Págala desde Mi cajita: todo el grupo ve que llegó.`,
          });
        } else if (n > AVISAR_ANTES && n <= 62) {
          // Hasta dos meses: entre el día 1 y el día de cuota, la próxima ya es la del mes siguiente (32 a 35 días o más).
          // Es solo informativo: los avisos «info» se ven en la campana pero nunca se mandan como notificación.
          lista.push({
            id: `cuota-proxima:${g.id}:${pc.periodo}`, tipo: "cuota", urgencia: "info", fecha: pc.vence, enlace,
            titulo: `Próxima cuota de «${g.nombre}»: ${fechaCorta(pc.vence)}`,
            detalle: `${monto}. Te avisamos ${AVISAR_ANTES} días antes, un día antes y el día que vence.`,
          });
        }
      }
      const p = g.turnoActual;
      const entregado = d.entregas.some((e) => e.periodo === p);
      if (p > 0 && !entregado && d.receptor?.id === u.id) {
        const lider = g.liderId === u.id ? undefined : repos.usuarios.buscar(g.liderId);
        lista.push({
          id: `pozo:${g.id}:${p}`, tipo: "pozo", urgencia: "media", fecha: d.proximaFecha ?? hoy, enlace,
          titulo: `Este turno recibes el pozo de «${g.nombre}»`,
          detalle: `${usd(d.calculo.pozoUsd)} llegan a tu cuenta Belo cuando ${lider ? `${nombreCorto(lider)} lo entregue` : "lo entregues"}. Lo puedes usar con QR o tarjeta.`,
        });
      }
      if (d.acciones.includes("entregar_pozo") && d.pagadas + d.cubiertas >= d.total && d.receptor) {
        lista.push({
          id: `entregar:${g.id}:${p}`, tipo: "entregar_pozo", urgencia: "media", fecha: hoy, enlace,
          titulo: `Entrega el pozo del turno ${p} de «${g.nombre}»`,
          detalle: `Ya llegaron todas las cuotas. ${d.receptor.nombre.split(" ")[0]} recibe ${usd(d.calculo.pozoUsd)}.`,
        });
      }
    }

    // 2. Cajitas con intención: el aporte programado.
    const misCajitas = new Map(repos.cajitas.donde((c) => c.duenoId === u.id).map((c) => [c.id, c]));
    for (const c of misCajitas.values()) {
      if (c.estado !== "activa" || !c.aporte.activo) continue;
      const n = diasHasta(c.aporte.proximaFecha, ahora);
      if (n > AVISAR_ANTES) continue;
      const enlace = `/cajitas/${c.id}`;
      const dia = c.aporte.proximaFecha.slice(0, 10);
      if (n < 0) {
        lista.push({
          id: `aporte-pendiente:${c.id}:${dia}`, tipo: "aporte", urgencia: "alta", fecha: c.aporte.proximaFecha, enlace,
          titulo: `Quedó pendiente tu aporte para «${c.titulo}»`,
          detalle: `${usd(c.aporte.montoUsd)} programados para el ${fechaCorta(c.aporte.proximaFecha)}. Apártalos para seguir al ritmo de tu meta.`,
        });
      } else {
        lista.push({
          id: `aporte:${c.id}:${dia}`, tipo: "aporte", urgencia: n === 0 ? "alta" : "media", fecha: c.aporte.proximaFecha, enlace,
          titulo: n === 0 ? `Hoy toca tu aporte para «${c.titulo}»` : n === 1 ? `Mañana toca tu aporte para «${c.titulo}»` : `Tu aporte para «${c.titulo}» es en ${n} días`,
          detalle: `${usd(c.aporte.montoUsd)} de tu saldo Belo van a la cajita. Lo apartas con un toque.`,
        });
      }
    }

    // 3. Pasos de la red: fondear, liberar el pago o entregar el trabajo.
    for (const n of repos.nodos.todos()) {
      const esDueno = misCajitas.has(n.cajitaId);
      const quien = n.beneficiarioId ? repos.usuarios.buscar(n.beneficiarioId) : undefined;
      const enlace = `/nodos/${n.id}`;
      const ultimo = n.historial[n.historial.length - 1]?.fecha ?? n.creadoEn;
      if (esDueno && n.estado === "entregado") {
        lista.push({
          id: `liberar:${n.id}`, tipo: "liberar", urgencia: "alta", fecha: ultimo, enlace,
          titulo: `${nombreCorto(quien)} entregó «${n.titulo}»`,
          detalle: `Revisa la entrega y libera el pago de ${usd(n.montoUsd)}. Mientras tanto, la plata sigue apartada.`,
        });
      } else if (esDueno && n.estado === "vinculado") {
        lista.push({
          id: `fondear:${n.id}`, tipo: "fondear", urgencia: "media", fecha: n.fechaLimite, enlace,
          titulo: `Asegura el pago de «${n.titulo}»`,
          detalle: `${nombreCorto(quien)} aceptó. Aparta ${usd(n.montoUsd)} para que sepa que su pago está asegurado.`,
        });
      } else if (n.beneficiarioId === u.id && n.estado === "fondeado") {
        const d = diasHasta(n.fechaLimite, ahora);
        if (d <= 7) {
          lista.push({
            id: `entregar-nodo:${n.id}`, tipo: "liberar", urgencia: d <= 1 ? "alta" : "media", fecha: n.fechaLimite, enlace,
            titulo: d < 0 ? `Se pasó la fecha de «${n.titulo}»` : `Entrega «${n.titulo}» antes del ${fechaCorta(n.fechaLimite)}`,
            detalle: `Tu pago de ${usd(n.montoUsd)} ya está asegurado: se libera cuando marques la entrega y la aprueben.`,
          });
        }
      }
    }

    // 4. Propuestas que le llegaron a esta persona.
    for (const p of repos.propuestas.donde((x) => x.freelancerId === u.id && x.estado === "enviada")) {
      const n = repos.nodos.buscar(p.nodoId);
      const c = n ? repos.cajitas.buscar(n.cajitaId) : undefined;
      if (!n || !c) continue;
      lista.push({
        id: `propuesta:${p.id}`, tipo: "propuesta", urgencia: "media", fecha: p.creadaEn, enlace: "/por-recibir",
        titulo: `${nombreCorto(repos.usuarios.buscar(c.duenoId))} te propuso «${n.titulo}»`,
        detalle: `${usd(p.montoUsd)}. Acéptala o recházala desde Por recibir.`,
      });
    }

    // 5. Project Pool: aceptar la parte, fondear, entregar o aprobar un hito.
    for (const pool of repos.pools.todos()) {
      if (pool.estado === "cerrado") continue;
      const equipo = repos.integrantes.donde((i) => i.poolId === pool.id);
      const yo = equipo.find((i) => i.usuarioId === u.id);
      const rol = pool.clienteId === u.id ? "cliente" : pool.liderId === u.id ? "lider" : yo ? "integrante" : "ninguno";
      if (rol === "ninguno") continue;
      const enlace = `/proyectos/${pool.id}`;
      if (yo && !yo.aceptado) {
        lista.push({
          id: `pool-aceptar:${yo.id}`, tipo: "hito", urgencia: "media", fecha: pool.creadoEn, enlace,
          titulo: `Te sumaron a «${pool.nombre}»`,
          detalle: `Revisa tu parte del reparto (${yo.porcentaje} %) y acéptala para que el proyecto arranque.`,
        });
      }
      if (equipo.some((i) => !i.aceptado)) continue;
      const hs = repos.hitos.donde((h) => h.poolId === pool.id).sort((a, b) => a.numero - b.numero);
      const k = hs.findIndex((h, i) => accionesHito(h.estado, rol, i === 0 || hs[i - 1].estado === "pagado").length > 0);
      if (k < 0) continue;
      const h = hs[k];
      const a = accionesHito(h.estado, rol, k === 0 || hs[k - 1].estado === "pagado");
      if (a.includes("aprobar")) {
        const vence = venceAprobacion(h, pool.plazoAprobacionDias);
        lista.push({
          id: `hito-aprobar:${h.id}`, tipo: "hito", urgencia: "alta", fecha: vence ?? hoy, enlace,
          titulo: `Aprueba el hito ${h.numero} de «${pool.nombre}»`,
          detalle: `${h.titulo}. Si no respondes${vence ? ` antes del ${fechaCorta(vence)}` : ""}, se aprueba solo y el aliado le paga al equipo.`,
        });
      } else if (a.includes("resolver")) {
        lista.push({
          id: `hito-resolver:${h.id}`, tipo: "hito", urgencia: "media", fecha: hoy, enlace,
          titulo: `Hito ${h.numero} de «${pool.nombre}» en revisión`,
          detalle: "Cuando el equipo corrija lo que pediste, márcalo como resuelto para volver a revisarlo.",
        });
      } else if (a.includes("fondear")) {
        lista.push({
          id: `hito-fondear:${h.id}`, tipo: "hito", urgencia: "media", fecha: h.fechaLimite, enlace,
          titulo: `Fondea el hito ${h.numero} de «${pool.nombre}»`,
          detalle: `${cop(h.montoCop)} quedan en custodia del aliado hasta que apruebes la entrega.`,
        });
      } else if (a.includes("entregar")) {
        lista.push({
          id: `hito-entregar:${h.id}`, tipo: "hito", urgencia: diasHasta(h.fechaLimite, ahora) <= 3 ? "alta" : "media", fecha: h.fechaLimite, enlace,
          titulo: `Entrega el hito ${h.numero} de «${pool.nombre}»`,
          detalle: `${h.titulo}. Fecha límite: ${fechaCorta(h.fechaLimite)}. Ya está fondeado: el pago está asegurado.`,
        });
      }
    }

    return lista
      .map((r) => ({ ...r, leido: leidos.has(r.id) }))
      .sort((a, b) => ORDEN[a.urgencia] - ORDEN[b.urgencia] || a.fecha.localeCompare(b.fecha));
  }

  const carga = (r: Pick<Recordatorio, "id" | "titulo" | "detalle" | "enlace">) =>
    JSON.stringify({ titulo: r.titulo, cuerpo: r.detalle, url: r.enlace, etiqueta: r.id });

  /** Manda a todos los dispositivos de la persona; quita los que ya no existen. */
  async function mandar(u: Usuario, cuerpos: { texto: string; urgente: boolean }[]) {
    const subs = estado(u).suscripciones ?? [];
    if (!enviar || !subs.length || !cuerpos.length) return { enviados: 0, fallidos: 0, quitados: 0 };
    let enviados = 0;
    let fallidos = 0;
    const muertos = new Set<string>();
    for (const s of subs) {
      for (const c of cuerpos) {
        try {
          await enviar(s, c.texto, c.urgente);
          enviados++;
        } catch (e) {
          const codigo = (e as { statusCode?: number }).statusCode;
          if (codigo === 404 || codigo === 410) {
            muertos.add(s.endpoint);
            break;
          }
          fallidos++;
        }
      }
    }
    if (muertos.size) guardar(usuario(u.id), { suscripciones: subs.filter((s) => !muertos.has(s.endpoint)) });
    return { enviados, fallidos, quitados: muertos.size };
  }

  function listar(usuarioId: string): Avisos {
    const u = usuario(usuarioId);
    const recordatorios = calcular(u.id);
    return {
      recordatorios,
      noLeidos: recordatorios.filter((r) => !r.leido).length,
      push: { disponible, clavePublica: disponible ? config.clavePublica : undefined, suscritos: estado(u).suscripciones?.length ?? 0, horario: HORARIO_ENVIO },
    };
  }

  return {
    pushDisponible: disponible,
    calcular,
    listar,

    /** Marca como leídos (o todos los actuales). Solo se guardan los que siguen vigentes. */
    marcarLeidos(usuarioId: string, ids: string[] | "todos") {
      const u = usuario(usuarioId);
      const actuales = calcular(u.id).map((r) => r.id);
      const vigentes = new Set(actuales);
      const nuevos = ids === "todos" ? actuales : ids.filter((id) => vigentes.has(id));
      const leidos = Array.from(new Set([...(estado(u).leidos ?? []).filter((id) => vigentes.has(id)), ...nuevos])).slice(-MAX_GUARDADOS);
      guardar(u, { leidos });
      return listar(u.id);
    },

    /** Guarda el dispositivo (navegador o celular) para mandarle avisos. Un dispositivo es de una sola cuenta. */
    suscribir(usuarioId: string, s: { endpoint: string; keys: { p256dh: string; auth: string } }) {
      const u = usuario(usuarioId);
      let host = "";
      try {
        const url = new URL(s.endpoint);
        if (url.protocol === "https:") host = url.hostname;
      } catch {
        /* se rechaza abajo */
      }
      if (!HOSTS_PUSH.test(host)) throw invalido("Ese dispositivo no usa un servicio de notificaciones conocido.");
      for (const otro of repos.usuarios.donde((x) => x.id !== u.id && !!x.avisos?.suscripciones?.some((y) => y.endpoint === s.endpoint))) {
        guardar(otro, { suscripciones: (otro.avisos?.suscripciones ?? []).filter((y) => y.endpoint !== s.endpoint) });
      }
      const resto = (estado(u).suscripciones ?? []).filter((y) => y.endpoint !== s.endpoint);
      guardar(u, { suscripciones: [...resto, { endpoint: s.endpoint, keys: s.keys, creadaEn: new Date().toISOString() }].slice(-MAX_DISPOSITIVOS) });
      return listar(u.id);
    },

    desuscribir(usuarioId: string, endpoint: string) {
      const u = usuario(usuarioId);
      guardar(u, { suscripciones: (estado(u).suscripciones ?? []).filter((y) => y.endpoint !== endpoint) });
      return listar(u.id);
    },

    /** «Probar ahora»: manda ya el aviso más urgente a los dispositivos de la persona. */
    async probar(usuarioId: string) {
      const u = usuario(usuarioId);
      if (!enviar) throw conflicto("Las notificaciones no están configuradas en este servidor (faltan las claves VAPID).");
      if (!estado(u).suscripciones?.length) throw conflicto("Primero activa los avisos en este dispositivo.");
      const antes = estado(u).ultimaPrueba;
      if (antes && Date.now() - new Date(antes).getTime() < ESPERA_PRUEBA_MS) throw conflicto("Espera unos segundos antes de probar de nuevo.");
      guardar(u, { ultimaPrueba: new Date().toISOString() });
      const r = calcular(u.id)[0];
      const aviso = r ?? { id: "prueba", titulo: "Avisos de VOLTI activados", detalle: "Te avisaremos antes de cada cuota, cuando haya un pago por liberar y cuando te llegue una propuesta.", enlace: "/" };
      const res = await mandar(usuario(u.id), [{ texto: carga(aviso), urgente: true }]);
      return { ...res, titulo: aviso.titulo };
    },

    /**
     * Envío automático (lo llama el cron de Vercel una vez al día): a cada persona con avisos activados
     * le llega lo que todavía no se le avisó. Si son más de dos, el segundo es un resumen.
     */
    async enviarPendientes(ahora = new Date()) {
      const total = { personas: 0, avisos: 0, enviados: 0, fallidos: 0, quitados: 0 };
      if (!enviar) return { ...total, configurado: false };
      for (const u of repos.usuarios.donde((x) => !!x.avisos?.suscripciones?.length)) {
        const todos = calcular(u.id, ahora);
        const yaEnviados = new Set(estado(u).enviados ?? []);
        const nuevos = todos.filter((r) => r.urgencia !== "info" && !r.leido && !yaEnviados.has(r.id));
        if (!nuevos.length) continue;
        const cuerpos = [{ texto: carga(nuevos[0]), urgente: nuevos[0].urgencia === "alta" }];
        if (nuevos.length === 2) cuerpos.push({ texto: carga(nuevos[1]), urgente: nuevos[1].urgencia === "alta" });
        if (nuevos.length > 2) {
          cuerpos.push({
            texto: carga({ id: "resumen", titulo: `Tienes ${nuevos.length - 1} avisos más en VOLTI`, detalle: nuevos.slice(1, 4).map((r) => r.titulo).join(" · "), enlace: "/?avisos=1" }),
            urgente: false,
          });
        }
        const r = await mandar(u, cuerpos);
        total.personas++;
        total.avisos += nuevos.length;
        total.enviados += r.enviados;
        total.fallidos += r.fallidos;
        total.quitados += r.quitados;
        if (r.enviados) {
          const vigentes = new Set(todos.map((x) => x.id));
          const enviados = Array.from(new Set([...(estado(usuario(u.id)).enviados ?? []).filter((id) => vigentes.has(id)), ...nuevos.map((x) => x.id)])).slice(-MAX_GUARDADOS);
          guardar(usuario(u.id), { enviados });
        }
      }
      return { ...total, configurado: true };
    },
  };
}

export type ServicioRecordatorios = ReturnType<typeof crearServicioRecordatorios>;
