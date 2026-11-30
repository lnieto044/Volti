import { timingSafeEqual } from "crypto";
import { Router } from "express";
import type { AccionHito, AccionNodo } from "../domain/types";
import type { Servicios } from "../app";
import { ErrorNegocio, invalido, noEncontrado, prohibido } from "../servicios/errores";
import { AlmacenPostgres } from "../repositorios/almacen";
import {
  esquemaAccionHito,
  esquemaAjustesSeguridad,
  esquemaConfirmacion,
  esquemaGrupo,
  esquemaPerfil,
  esquemaPool,
  esquemaTransferencia,
  esquemaUnirse,
  esquemaVerificar,
  esquemaAceptarInvitacion,
  esquemaAporte,
  esquemaCajita,
  esquemaCambiosCajita,
  esquemaCambiosNodo,
  esquemaChecklist,
  esquemaIngreso,
  esquemaInvitacion,
  esquemaNodo,
  esquemaPropuesta,
  esquemaVistaPrevia,
  esquemaLeidos,
  esquemaQuitarSuscripcion,
  esquemaSuscripcion,
} from "./esquemas";
import { json, jsonAsync, leer, numero, persistir } from "./middleware";

const ACCIONES: AccionNodo[] = ["fondear", "entregar", "liberar", "cumplir", "cancelar", "desvincular"];
const ACCIONES_HITO: AccionHito[] = ["fondear", "entregar", "aprobar", "disputar", "resolver"];

/** Lo que muestra «Conexión con Belo»: qué pone Belo y qué agrega VOLTI encima. */
const CONEXIONES = [
  { belo: "Verificación de identidad (KYC/AML)", volti: "Solo entran a la cajita personas verificadas, incluida la líder", estado: "conectado" },
  { belo: "Cuenta virtual en USD y EUR", volti: "La cuota puede salir del cobro que recibes de tu cliente del exterior", estado: "conectado" },
  { belo: "Alcancías", volti: "La reserva solidaria es una alcancía bloqueada del grupo", estado: "propuesta" },
  { belo: "Intercambio y cotizaciones", volti: "Cada persona aporta en su moneda y se convierte una sola vez", estado: "conectado" },
  { belo: "Transferencias entre cuentas Belo", volti: "Cuota hacia el pozo y pozo hacia quien tiene el turno", estado: "conectado" },
  { belo: "QR, Pix y tarjeta", volti: "El pozo se usa apenas llega, desde la app de Belo", estado: "se_usa_en_belo" },
];

/** Rutas con sesión (simulada). */
export function rutasPrivadas(s: Servicios) {
  const r = Router();

  r.get("/sesion", json((req) => ({ usuario: s.consultas.usuario(req.usuarioId), usuariosDemo: s.consultas.usuariosDemo() })));
  r.get("/inicio", json((req) => s.consultas.inicio(req.usuarioId)));
  r.post("/billetera/ingresos", json((req) => {
    const d = leer(esquemaIngreso, req.body);
    return s.consultas.registrarIngreso(req.usuarioId, d.montoUsd, d.descripcion);
  }, 201));

  // Usuarios
  r.get("/usuarios", json((req) => s.consultas.usuarios({
    rol: req.query.rol as string | undefined,
    habilidad: req.query.habilidad as string | undefined,
    q: req.query.q as string | undefined,
    pagina: numero(req.query.pagina),
    tam: numero(req.query.tam),
  })));
  r.get("/usuarios/:id", json((req) => s.consultas.usuario(req.params.id)));

  // Cajitas con intención
  r.get("/cajitas", json((req) => s.cajitas.listar(req.usuarioId)));
  r.post("/cajitas", json((req) => s.cajitas.crear(req.usuarioId, leer(esquemaCajita, req.body)), 201));
  r.get("/cajitas/:id", json((req) => s.cajitas.detalle(req.params.id)));
  r.patch("/cajitas/:id", json((req) => s.cajitas.actualizar(req.usuarioId, req.params.id, leer(esquemaCambiosCajita, req.body))));
  r.post("/cajitas/:id/aportes", json((req) => s.cajitas.aportar(req.usuarioId, req.params.id, leer(esquemaAporte, req.body).montoUsd), 201));
  r.post("/cajitas/:id/aporte-programado", json((req) => s.cajitas.ejecutarProgramado(req.usuarioId, req.params.id), 201));

  // Nodos (red de la cajita)
  r.post("/cajitas/:id/nodos", json((req) => s.nodos.crear(req.usuarioId, req.params.id, leer(esquemaNodo, req.body)), 201));
  r.get("/nodos/:id", json((req) => s.nodos.detalle(req.usuarioId, req.params.id)));
  r.patch("/nodos/:id", json((req) => s.nodos.actualizar(req.usuarioId, req.params.id, leer(esquemaCambiosNodo, req.body))));
  r.delete("/nodos/:id", json((req) => s.nodos.eliminar(req.usuarioId, req.params.id)));
  r.patch("/nodos/:id/checklist/:itemId", json((req) =>
    s.nodos.marcarItem(req.usuarioId, req.params.id, req.params.itemId, leer(esquemaChecklist, req.body).hecho)));
  r.post("/nodos/:id/acciones/:accion", json((req) => {
    const accion = req.params.accion as AccionNodo;
    if (!ACCIONES.includes(accion)) throw invalido(`Acción desconocida: ${req.params.accion}`);
    return s.nodos.accion(req.usuarioId, req.params.id, accion);
  }));

  // Vincular a quien recibe el pago
  r.get("/nodos/:id/recomendaciones", json((req) => s.vinculos.recomendar(req.usuarioId, req.params.id, numero(req.query.limite) ?? 5)));
  r.post("/nodos/:id/propuestas", json((req) => {
    const d = leer(esquemaPropuesta, req.body);
    return s.vinculos.proponer(req.usuarioId, req.params.id, d.freelancerId, d.mensaje);
  }, 201));
  r.get("/propuestas/recibidas", json((req) => s.consultas.propuestasRecibidas(req.usuarioId)));
  r.post("/propuestas/:id/aceptar", json((req) => s.vinculos.responder(req.usuarioId, req.params.id, true)));
  r.post("/propuestas/:id/rechazar", json((req) => s.vinculos.responder(req.usuarioId, req.params.id, false)));
  r.post("/invitaciones/vista-previa", json((req) => s.vinculos.vistaPrevia(req.usuarioId, leer(esquemaVistaPrevia, req.body))));
  r.post("/nodos/:id/invitaciones", json((req) => s.vinculos.invitar(req.usuarioId, req.params.id, leer(esquemaInvitacion, req.body)), 201));
  r.post("/invitaciones/:id/enviar", jsonAsync((req) => s.vinculos.enviarPorMeta(req.usuarioId, req.params.id)));
  r.get("/integraciones/whatsapp", json(() => s.vinculos.estadoWhatsapp()));
  r.get("/integraciones/whatsapp/diagnostico", jsonAsync(() => s.whatsapp.diagnostico()));

  // Lecturas
  r.get("/por-recibir", json((req) => s.consultas.porRecibir(req.usuarioId)));
  r.get("/referidos", json((req) => s.consultas.referidos(req.usuarioId)));
  r.get("/ejemplos/:modulo", json((req) => {
    const modulo = req.params.modulo;
    if (modulo !== "metas" && modulo !== "referidos") throw noEncontrado("El módulo");
    return s.consultas.ejemplos(req.usuarioId, modulo);
  }));
  r.get("/movimientos", json((req) => s.consultas.movimientos(req.usuarioId, {
    tipo: req.query.tipo as string | undefined,
    pagina: numero(req.query.pagina),
    tam: numero(req.query.tam),
    todos: req.query.todos === "1",
  })));

  // Perfil y billetera
  r.patch("/perfil", json((req) => {
    const d = leer(esquemaPerfil, req.body);
    s.repos.usuarios.actualizar(req.usuarioId, { disponibleProyectos: d.disponibleProyectos });
    return s.consultas.usuario(req.usuarioId);
  }));
  r.post("/billetera/transferencias", json((req) => {
    const d = leer(esquemaTransferencia, req.body);
    return s.grupos.transferir(req.usuarioId, d.aUsuarioId, d.montoUsd, d.descripcion);
  }, 201));

  // Cajitas sociales con líder
  r.get("/grupos", json((req) => s.grupos.misGrupos(req.usuarioId)));
  r.post("/grupos", json((req) => s.grupos.crear(req.usuarioId, leer(esquemaGrupo, req.body)), 201));
  r.get("/grupos/principal", json((req) => {
    const p = s.grupos.principal(req.usuarioId);
    return p ? s.grupos.detalle(p.grupo.id, req.usuarioId) : null;
  }));
  r.post("/grupos/invitacion/:codigo/unirme", json((req) => s.grupos.unirse(req.params.codigo, {}, req.usuarioId), 201));
  r.get("/grupos/:id", json((req) => s.grupos.detalle(req.params.id, req.usuarioId)));
  r.post("/grupos/:id/cuotas/pagar", json((req) => {
    leer(esquemaConfirmacion, req.body ?? {});
    return s.grupos.pagarCuota(req.usuarioId, req.params.id);
  }));
  r.post("/grupos/:id/avanzar", json((req) => s.grupos.avanzar(req.usuarioId, req.params.id)));
  r.get("/grupos/:id/escenario/:usuarioId", json((req) => s.grupos.escenario(req.params.id, req.params.usuarioId)));
  r.get("/grupos/:id/chat", json((req) => s.grupos.textosChat(req.params.id, s.urlPublica)));
  r.get("/lideres/:id", json((req) => s.grupos.perfilLider(req.params.id)));

  // Seguridad
  r.get("/seguridad", json((req) => s.seguridad.estado(req.usuarioId)));
  r.patch("/seguridad", json((req) => s.seguridad.ajustar(req.usuarioId, leer(esquemaAjustesSeguridad, req.body))));
  r.post("/seguridad/dispositivos/:id/revocar", json((req) => s.seguridad.revocar(req.usuarioId, req.params.id)));
  r.post("/seguridad/verificar", jsonAsync((req) => {
    const d = leer(esquemaVerificar, req.body);
    return s.seguridad.verificar(req.usuarioId, d.texto, d.origen);
  }));

  // Project Pool
  r.get("/pools", json((req) => s.pools.listar(req.usuarioId, req.query.todos === "1")));
  r.post("/pools", json((req) => s.pools.crear(req.usuarioId, leer(esquemaPool, req.body)), 201));
  r.get("/pools/:id", json((req) => s.pools.detalle(req.params.id, req.usuarioId)));
  r.post("/pools/:id/aceptar", json((req) => s.pools.aceptar(req.usuarioId, req.params.id)));
  r.post("/pools/:id/hitos/:hitoId/:accion", json((req) => {
    const accion = req.params.accion as AccionHito;
    if (!ACCIONES_HITO.includes(accion)) throw invalido(`Acción desconocida: ${req.params.accion}`);
    return s.pools.accion(req.usuarioId, req.params.id, req.params.hitoId, accion, leer(esquemaAccionHito, req.body ?? {}).motivo);
  }));

  // Recordatorios: la campana de la app y las notificaciones push del dispositivo
  r.get("/avisos", json((req) => s.recordatorios.listar(req.usuarioId)));
  r.post("/avisos/leidos", json((req) => {
    const d = leer(esquemaLeidos, req.body);
    return s.recordatorios.marcarLeidos(req.usuarioId, "todos" in d ? "todos" : d.ids);
  }));
  r.post("/avisos/suscripcion", json((req) => s.recordatorios.suscribir(req.usuarioId, leer(esquemaSuscripcion, req.body)), 201));
  r.post("/avisos/suscripcion/quitar", json((req) => s.recordatorios.desuscribir(req.usuarioId, leer(esquemaQuitarSuscripcion, req.body).endpoint)));
  r.post("/avisos/prueba", jsonAsync((req) => s.recordatorios.probar(req.usuarioId)));

  // Conexión con Belo (capacidades e integraciones)
  r.get("/integraciones", json(() => ({
    conexiones: CONEXIONES,
    whatsapp: s.vinculos.estadoWhatsapp(),
    ia: { activa: s.iaActiva },
    push: { activa: s.recordatorios.pushDisponible, envioDiario: !!s.cronSecret },
    baseDatos: s.repos.almacen instanceof AlmacenPostgres ? "postgres" : "archivo",
  })));

  // Datos de la plataforma
  r.get("/datos", json(() => s.consultas.resumenDatos()));
  r.get("/datos/:coleccion", json((req) => s.consultas.datos(req.params.coleccion, {
    pagina: numero(req.query.pagina),
    tam: numero(req.query.tam),
    q: req.query.q as string | undefined,
  })));
  r.post("/datos/reiniciar", json((req) => {
    // En un despliegue público, restaurar los datos pide la clave de administración.
    if (s.claveAdmin && req.header("x-clave-admin") !== s.claveAdmin) throw prohibido("Para restaurar los datos hace falta la clave de administración.");
    s.repos.almacen.reiniciar();
    return s.consultas.resumenDatos();
  }));

  return r;
}

/** Rutas públicas: la persona invitada todavía no tiene sesión. */
export function rutasPublicas(s: Servicios) {
  const r = Router();
  r.get("/salud", json(() => ({ ok: true, servicio: "volti-api", fecha: new Date().toISOString() })));

  // Envío automático diario de recordatorios (cron de Vercel, ver vercel.json). Pide CRON_SECRET.
  r.get("/tareas/recordatorios", jsonAsync(async (req) => {
    if (!s.cronSecret) throw new ErrorNegocio(503, "El envío automático necesita CRON_SECRET configurado.");
    const esperado = Buffer.from(`Bearer ${s.cronSecret}`);
    const recibido = Buffer.from(req.header("authorization") ?? "");
    if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) throw new ErrorNegocio(401, "No autorizado.");
    return s.recordatorios.enviarPendientes();
  }));
  r.get("/invitaciones/:codigo", json((req) => s.vinculos.verInvitacion(req.params.codigo)));
  r.post("/invitaciones/:codigo/abrir", json((req) => s.vinculos.abrirInvitacion(req.params.codigo)));
  r.post("/invitaciones/:codigo/aceptar", json((req) =>
    s.vinculos.aceptarInvitacion(req.params.codigo, leer(esquemaAceptarInvitacion, req.body ?? {})), 201));
  // Invitación a una cajita social: se abre sin cuenta y se crea la cuenta sin banco.
  r.get("/grupos/invitacion/:codigo", json((req) => s.grupos.verInvitacion(req.params.codigo)));
  r.post("/grupos/invitacion/:codigo/unirse", json((req) => s.grupos.unirse(req.params.codigo, leer(esquemaUnirse, req.body ?? {})), 201));

  // Webhook de WhatsApp (Meta): verificación y estados de entrega de los mensajes.
  r.get("/webhooks/whatsapp", (req, res) => {
    const reto = s.whatsapp.verificarWebhook(req.query as Record<string, unknown>);
    if (reto === null) return res.sendStatus(403);
    res.status(200).send(reto);
  });
  r.post("/webhooks/whatsapp", (req, res) => {
    if (!s.whatsapp.firmaValida((req as { cuerpoCrudo?: Buffer }).cuerpoCrudo, req.header("x-hub-signature-256"))) return res.sendStatus(401);
    s.vinculos.registrarEstados(req.body);
    // Responde a quien escribió (máximo 8 s, para contestarle a Meta a tiempo) y guarda los cambios.
    const tope = new Promise((r) => setTimeout(r, 8000));
    Promise.race([s.vinculos.responderMensajes(req.body), tope])
      .catch(() => undefined)
      .then(() => persistir(req))
      .then(() => res.sendStatus(200), () => res.sendStatus(500));
  });
  return r;
}
