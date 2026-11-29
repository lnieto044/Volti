// Cómo se vincula a quien recibe el pago de un nodo:
// 1) la IA de Belo recomienda a alguien de la red y se le envía una propuesta;
// 2) se invita a alguien externo por WhatsApp con un mensaje personalizado.
import { redactarInvitacion } from "../domain/mensajes";
import { publico, requiereBeneficiario } from "../domain/reglas";
import type { Invitacion, Propuesta, Recomendacion, Usuario } from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import type { DatosInvitacionApi } from "../api/esquemas";
import type { ServicioCajitas } from "./cajitas";
import type { ServicioNodos } from "./nodos";
import { conflicto, invalido, noEncontrado, prohibido } from "./errores";
import { motorPuntaje, type MotorRecomendacion } from "./recomendaciones";
import { estadosDelWebhook, mensajesDelWebhook, type ServicioWhatsapp } from "./whatsapp";

const COLORES = ["#5B3DF5", "#0F9F74", "#E0679A", "#2F7BFF", "#F08A24", "#0891B2"];

/** Límite diario de invitaciones por persona (sin spam). */
export const LIMITE_INVITACIONES_DIA = 10;

export function crearServicioVinculos(
  repos: Repos,
  cajitas: ServicioCajitas,
  nodos: ServicioNodos,
  opciones: { urlPublica: string; motor?: MotorRecomendacion; whatsapp?: ServicioWhatsapp },
) {
  const motor = opciones.motor ?? motorPuntaje;
  const enlace = (codigo: string) => `${opciones.urlPublica.replace(/\/$/, "")}/unirse/${codigo}`;

  const nodoVinculable = (usuarioId: string, nodoId: string) => {
    const n = nodos.obtener(nodoId);
    const c = cajitas.obtener(n.cajitaId);
    cajitas.exigirDueno(usuarioId, c);
    if (!requiereBeneficiario(n.tipo)) throw invalido("Este nodo es de ahorro o un hito: no tiene a quién pagarle.");
    return { n, c };
  };

  const nuevoCodigo = () => {
    let codigo = "";
    do codigo = `INV${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    while (repos.invitaciones.primero((i) => i.codigo === codigo));
    return codigo;
  };

  const vincularA = (nodoId: string, usuario: Usuario, origen: "ia" | "whatsapp" | "contacto", actorId: string) => {
    const n = nodos.obtener(nodoId);
    repos.nodos.actualizar(n.id, { estado: "vinculado", beneficiarioId: usuario.id, origenVinculo: origen });
    repos.usuarios.actualizar(usuario.id, { proyectosActivos: usuario.proyectosActivos + 1 });
    nodos.evento(nodos.obtener(n.id), `${usuario.nombre} aceptó y quedó vinculado para recibir el pago`, actorId);
  };

  return {
    recomendar(usuarioId: string, nodoId: string, limite = 5): Recomendacion[] {
      const { n, c } = nodoVinculable(usuarioId, nodoId);
      const yaPropuestos = repos.propuestas.donde((p) => p.nodoId === n.id && p.estado !== "rechazada").map((p) => p.freelancerId);
      return motor.recomendar({
        nodo: n,
        duenoId: c.duenoId,
        usuarios: repos.usuarios.todos(),
        contactos: repos.contactos.todos(),
        excluir: yaPropuestos,
        limite,
      });
    },

    proponer(usuarioId: string, nodoId: string, freelancerId: string, mensaje?: string): Propuesta {
      const { n } = nodoVinculable(usuarioId, nodoId);
      if (!["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(n.estado)) {
        throw conflicto("Este nodo ya tiene a alguien vinculado.");
      }
      const f = repos.usuarios.buscar(freelancerId);
      if (!f || f.rol === "ahorrador") throw noEncontrado("La persona");
      if (!f.verificado) throw conflicto("Esa persona todavía no verificó su identidad en Belo.");
      if (repos.propuestas.primero((p) => p.nodoId === n.id && p.freelancerId === f.id && p.estado === "enviada")) {
        throw conflicto(`Ya le enviaste una propuesta a ${f.nombre}.`);
      }
      const rec = this.recomendar(usuarioId, nodoId, 50).find((x) => x.usuario.id === f.id);
      const p = repos.propuestas.insertar({
        id: repos.propuestas.nuevoId(),
        nodoId: n.id,
        freelancerId: f.id,
        montoUsd: n.montoUsd,
        mensaje: mensaje?.trim() || `Hola, ${f.nombre.split(" ")[0]}. Te propongo «${n.titulo}» por US$ ${n.montoUsd.toFixed(2)}.`,
        puntaje: rec?.puntaje,
        estado: "enviada",
        creadaEn: new Date().toISOString(),
      });
      if (n.estado === "por_vincular") repos.nodos.actualizar(n.id, { estado: "propuesta_enviada" });
      nodos.evento(nodos.obtener(n.id), `Propuesta enviada a ${f.nombre}${rec ? ` (afinidad ${rec.puntaje}/100)` : ""}`, usuarioId);
      return p;
    },

    /** La responde la persona que recibió la propuesta. */
    responder(usuarioId: string, propuestaId: string, aceptar: boolean): Propuesta {
      const p = repos.propuestas.buscar(propuestaId);
      if (!p) throw noEncontrado("La propuesta");
      if (p.freelancerId !== usuarioId) throw prohibido("Solo la persona que recibió la propuesta puede responderla.");
      if (p.estado !== "enviada") throw conflicto("Esta propuesta ya fue respondida.");
      const n = nodos.obtener(p.nodoId);
      const ahora = new Date().toISOString();
      if (aceptar) {
        if (!["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(n.estado)) {
          throw conflicto("El nodo ya tiene a alguien vinculado.");
        }
        repos.propuestas.actualizar(p.id, { estado: "aceptada", respondidaEn: ahora });
        nodos.cerrarPendientes(n.id, { propuestaId: p.id });
        vincularA(n.id, repos.usuarios.buscar(usuarioId)!, "ia", usuarioId);
      } else {
        repos.propuestas.actualizar(p.id, { estado: "rechazada", respondidaEn: ahora });
        const quedan = repos.propuestas.primero((x) => x.nodoId === n.id && x.estado === "enviada");
        const invit = repos.invitaciones.primero((i) => i.nodoId === n.id && (i.estado === "enviada" || i.estado === "abierta"));
        if (!quedan && n.estado === "propuesta_enviada") repos.nodos.actualizar(n.id, { estado: invit ? "invitacion_enviada" : "por_vincular" });
        nodos.evento(nodos.obtener(n.id), "La persona rechazó la propuesta", usuarioId);
      }
      return repos.propuestas.buscar(p.id)!;
    },

    vistaPrevia(usuarioId: string, d: DatosInvitacionApi & { nodoId?: string; cajitaId?: string }) {
      const invitador = repos.usuarios.buscar(usuarioId)!;
      const nodo = d.nodoId ? nodos.obtener(d.nodoId) : undefined;
      const cajita = cajitas.obtener(nodo?.cajitaId ?? d.cajitaId ?? repos.cajitas.primero((c) => c.duenoId === usuarioId)?.id ?? "");
      const mensaje = redactarInvitacion({
        invitador: invitador.nombre,
        nombre: d.nombre,
        oficio: d.oficio,
        tono: d.tono,
        cajita,
        nodo,
        enlace: enlace("XXXXX"),
      });
      return { mensaje };
    },

    invitar(usuarioId: string, nodoId: string, d: DatosInvitacionApi): Invitacion & { enlace: string; enlaceWhatsapp: string } {
      const { n, c } = nodoVinculable(usuarioId, nodoId);
      if (!["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(n.estado)) {
        throw conflicto("Este nodo ya tiene a alguien vinculado.");
      }
      // Sin spam: cada persona envía sus invitaciones, con un límite diario.
      const hoy = new Date().toISOString().slice(0, 10);
      const enviadasHoy = repos.invitaciones.donde((i) => i.invitadorId === usuarioId && i.creadaEn.slice(0, 10) === hoy).length;
      if (enviadasHoy >= LIMITE_INVITACIONES_DIA) {
        throw conflicto(`Llegaste al límite de ${LIMITE_INVITACIONES_DIA} invitaciones por día. Así evitamos el spam; mañana puedes enviar más.`);
      }
      const invitador = repos.usuarios.buscar(usuarioId)!;
      const codigo = nuevoCodigo();
      const inv = repos.invitaciones.insertar({
        id: repos.invitaciones.nuevoId(),
        codigo,
        invitadorId: usuarioId,
        cajitaId: c.id,
        nodoId: n.id,
        nombre: d.nombre,
        telefono: d.telefono ?? "",
        oficio: d.oficio,
        tono: d.tono,
        mensaje: redactarInvitacion({ invitador: invitador.nombre, nombre: d.nombre, oficio: d.oficio, tono: d.tono, cajita: c, nodo: n, enlace: enlace(codigo) }),
        estado: "enviada",
        creadaEn: new Date().toISOString(),
      });
      if (n.estado === "por_vincular") repos.nodos.actualizar(n.id, { estado: "invitacion_enviada" });
      nodos.evento(nodos.obtener(n.id), `Invitación por WhatsApp a ${d.nombre}`, usuarioId);
      // wa.me sin número: WhatsApp abre el selector de contactos y la persona elige a quién enviarlo.
      return { ...inv, enlace: enlace(codigo), enlaceWhatsapp: `https://wa.me/?text=${encodeURIComponent(inv.mensaje)}` };
    },

    estadoWhatsapp() {
      return opciones.whatsapp?.estado() ?? { modo: "enlace" as const };
    },

    /** Envía la invitación con la plantilla aprobada en Meta (WhatsApp Business Platform). */
    async enviarPorMeta(usuarioId: string, invitacionId: string) {
      const inv = repos.invitaciones.buscar(invitacionId);
      if (!inv) throw noEncontrado("La invitación");
      if (inv.invitadorId !== usuarioId) throw prohibido("Solo quien invitó puede enviar esta invitación.");
      if (!opciones.whatsapp || opciones.whatsapp.modo !== "meta") throw conflicto("La conexión con WhatsApp de Meta no está configurada.");
      if (!inv.telefono) throw invalido("Para enviar por la API de WhatsApp hace falta el número del celular.");
      if (!opciones.whatsapp.destinoPermitido(inv.telefono)) {
        throw conflicto("Ese número no está en la lista de números permitidos del piloto (WHATSAPP_DESTINOS_PERMITIDOS).");
      }
      const hoy = new Date().toISOString().slice(0, 10);
      const enviadosHoy = repos.invitaciones.donde((i) => i.envio?.canal === "meta" && i.envio.fecha.slice(0, 10) === hoy).length;
      if (enviadosHoy >= opciones.whatsapp.limiteDia) {
        throw conflicto(`Se alcanzó el tope de ${opciones.whatsapp.limiteDia} envíos por WhatsApp de hoy. Puedes abrir WhatsApp y enviarlo tú.`);
      }
      const n = inv.nodoId ? repos.nodos.buscar(inv.nodoId) : undefined;
      const invitador = repos.usuarios.buscar(inv.invitadorId)!;
      const ahora = new Date().toISOString();
      try {
        const r = await opciones.whatsapp.enviarPlantilla({
          telefono: inv.telefono,
          nombre: inv.nombre,
          invitador: invitador.nombre,
          nodo: n?.titulo ?? cajitas.obtener(inv.cajitaId).titulo,
          montoUsd: n?.montoUsd ?? 0,
          fechaLimite: n?.fechaLimite ?? cajitas.obtener(inv.cajitaId).fechaObjetivo,
          codigo: inv.codigo,
        });
        repos.invitaciones.actualizar(inv.id, { envio: { canal: "meta", mensajeId: r.id, estado: "accepted", fecha: ahora } });
      } catch (e) {
        const error = e instanceof Error ? e.message : "Error al enviar";
        repos.invitaciones.actualizar(inv.id, { envio: { canal: "meta", estado: "failed", error, fecha: ahora } });
        throw conflicto(`WhatsApp no aceptó el envío: ${error}`);
      }
      return repos.invitaciones.buscar(inv.id)!;
    },

    /**
     * Cuando la persona invitada escribe al número de la empresa, VOLTI responde dentro de la
     * ventana de atención de 24 h con el link de su invitación y la respuesta a «¿cómo sé que me pagan?».
     * Solo responde a números que tienen una invitación; el texto del mensaje no se guarda.
     */
    async responderMensajes(cuerpo: unknown) {
      if (!opciones.whatsapp || opciones.whatsapp.modo !== "meta") return 0;
      const digitos = (x: string) => x.replace(/\D/g, "").slice(-10);
      let n = 0;
      for (const m of mensajesDelWebhook(cuerpo)) {
        const inv = repos.invitaciones
          .donde((i) => !!i.telefono && digitos(i.telefono) === digitos(m.de))
          .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0];
        if (!inv) continue;
        const nodo = inv.nodoId ? repos.nodos.buscar(inv.nodoId) : undefined;
        const invitador = repos.usuarios.buscar(inv.invitadorId);
        const nombre = (m.nombre ?? inv.nombre).split(" ")[0];
        const quien = invitador?.nombre.split(" ")[0] ?? "Tu contacto";
        const pregunta = /pag|cobr|segur|confi|garant|plata/i.test(m.texto);
        const texto = pregunta
          ? `Hola, ${nombre}. La plata de «${nodo?.titulo ?? "tu nodo"}» ya está apartada en la cajita de ${quien}, dentro de Belo y a tu nombre. Se libera a tu cuenta Belo cuando se marca el check de la entrega. Y si invitas a otra persona, ganas recompensa por referido. Mira la propuesta aquí: ${enlace(inv.codigo)}`
          : `¡Hola, ${nombre}! Soy el asistente de VOLTI en Belo. ${quien} te invitó a «${nodo?.titulo ?? "un proyecto"}»${nodo ? ` por US$ ${nodo.montoUsd.toLocaleString("es-CO")}` : ""}. El pago se reserva antes de que empieces y se libera al cumplir lo acordado. Revisa la propuesta y acepta aquí: ${enlace(inv.codigo)}\n\nSi quieres saber cómo te pagan, responde PAGO.`;
        try {
          await opciones.whatsapp.enviarTexto(m.de, texto);
          const ahora = new Date().toISOString();
          repos.invitaciones.actualizar(inv.id, {
            estado: inv.estado === "enviada" ? "abierta" : inv.estado,
            envio: { ...(inv.envio ?? { canal: "meta", fecha: ahora }), respuestas: (inv.envio?.respuestas ?? 0) + 1, ultimoMensajeEn: ahora },
          });
          n++;
        } catch {
          /* si Meta no acepta la respuesta, la invitación sigue igual */
        }
      }
      return n;
    },

    /** Actualiza el estado de entrega con lo que avisa el webhook de Meta. */
    registrarEstados(cuerpo: unknown) {
      let n = 0;
      for (const { id, estado } of estadosDelWebhook(cuerpo)) {
        const inv = repos.invitaciones.primero((i) => i.envio?.mensajeId === id);
        if (inv?.envio) {
          repos.invitaciones.actualizar(inv.id, { envio: { ...inv.envio, estado, fecha: new Date().toISOString() } });
          n++;
        }
      }
      return n;
    },

    /** Vista pública de la invitación (la abre la persona invitada, sin sesión). */
    verInvitacion(codigo: string) {
      const inv = repos.invitaciones.primero((i) => i.codigo === codigo.toUpperCase());
      if (!inv) throw noEncontrado("La invitación");
      const c = cajitas.obtener(inv.cajitaId);
      const n = inv.nodoId ? repos.nodos.buscar(inv.nodoId) : undefined;
      const invitador = repos.usuarios.buscar(inv.invitadorId)!;
      const red = repos.nodos.donde((x) => x.cajitaId === c.id).map(({ id, titulo, estado, icono, montoUsd }) => ({ id, titulo, estado, icono, montoUsd }));
      return {
        invitacion: inv,
        invitador: publico(invitador),
        cajita: { id: c.id, titulo: c.titulo, categoria: c.categoria, descripcion: c.descripcion, color: c.color, custodio: c.custodio },
        nodo: n ? { id: n.id, titulo: n.titulo, montoUsd: n.montoUsd, fechaLimite: n.fechaLimite, condicion: n.condicion, estado: n.estado, checklist: n.checklist } : undefined,
        red,
        disponible: inv.estado === "enviada" || inv.estado === "abierta",
      };
    },

    abrirInvitacion(codigo: string) {
      const inv = repos.invitaciones.primero((i) => i.codigo === codigo.toUpperCase());
      if (!inv) throw noEncontrado("La invitación");
      if (inv.estado === "enviada") repos.invitaciones.actualizar(inv.id, { estado: "abierta" });
      return this.verInvitacion(codigo);
    },

    /** La persona invitada crea su cuenta (simulada) y queda vinculada al nodo. */
    aceptarInvitacion(codigo: string, datos: { nombre?: string; telefono?: string }) {
      const inv = repos.invitaciones.primero((i) => i.codigo === codigo.toUpperCase());
      if (!inv) throw noEncontrado("La invitación");
      if (inv.estado !== "enviada" && inv.estado !== "abierta") throw conflicto("Esta invitación ya no está disponible.");
      const nombre = datos.nombre?.trim() || inv.nombre;
      const ahora = new Date().toISOString();
      const id = repos.usuarios.nuevoId();
      const usuario: Usuario = {
        id,
        nombre,
        belotag: "$" + nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 14),
        pais: "co",
        ciudad: "Colombia",
        rol: "freelancer",
        verificado: true,
        habilidades: [inv.oficio],
        tarifaHoraUsd: undefined,
        calificacion: 0,
        proyectosCompletados: 0,
        proyectosActivos: 0,
        saldoUsd: 0,
        ingresoMensualUsd: 0,
        color: COLORES[repos.usuarios.contar() % COLORES.length],
        telefono: datos.telefono?.trim() || inv.telefono,
        bio: "Se unió a Belo por una invitación de WhatsApp.",
        invitadoPor: inv.invitadorId,
        fechaAlta: ahora,
      };
      repos.usuarios.insertar(usuario);
      repos.contactos.insertar({ id: repos.contactos.nuevoId(), usuarioId: inv.invitadorId, contactoId: id, origen: "referido", fuerza: 2 });
      repos.contactos.insertar({ id: repos.contactos.nuevoId(), usuarioId: id, contactoId: inv.invitadorId, origen: "referido", fuerza: 2 });
      repos.invitaciones.actualizar(inv.id, { estado: "aceptada", aceptadaEn: ahora, usuarioCreadoId: id });
      if (inv.nodoId) {
        const n = repos.nodos.buscar(inv.nodoId);
        if (n && ["por_vincular", "propuesta_enviada", "invitacion_enviada"].includes(n.estado)) {
          nodos.cerrarPendientes(n.id, { invitacionId: inv.id });
          vincularA(n.id, repos.usuarios.buscar(id)!, "whatsapp", id);
        }
      }
      return { usuario: publico(repos.usuarios.buscar(id)!), invitacion: repos.invitaciones.buscar(inv.id)! };
    },
  };
}

export type ServicioVinculos = ReturnType<typeof crearServicioVinculos>;
