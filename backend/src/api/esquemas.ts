// Validación de lo que entra a la API (zod). Los tipos de entrada salen de aquí.
import { z } from "zod";

const habilidad = z.enum([
  "desarrollo_app", "desarrollo_web", "diseno_marca", "fotografia", "video", "marketing_digital",
  "contabilidad", "legal", "traduccion", "tutoria", "construccion", "logistica",
]);
const categoria = z.enum(["emprendimiento", "educacion", "vivienda", "salud", "familia", "viaje"]);
const frecuencia = z.enum(["semanal", "quincenal", "mensual"]);
const icono = z.enum(["codigo", "diseno", "camara", "documento", "carrito", "alcancia", "megafono", "casa", "libro", "avion", "corazon", "check"]);
const fecha = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "Fecha inválida");
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color inválido");
const monto = z.number().finite().min(0).max(1_000_000);

export const esquemaCajita = z.object({
  titulo: z.string().trim().min(3, "El título debe tener al menos 3 letras").max(80),
  categoria,
  descripcion: z.string().trim().max(300).optional(),
  metaUsd: monto.positive("La meta debe ser mayor que cero"),
  fechaObjetivo: fecha.refine((s) => new Date(s) > new Date(), "La fecha objetivo debe ser futura"),
  aporte: z.object({ montoUsd: monto, frecuencia, proximaFecha: fecha.optional() }),
  color: color.optional(),
});
export type DatosCajita = z.infer<typeof esquemaCajita>;

export const esquemaCambiosCajita = z.object({
  titulo: z.string().trim().min(3).max(80).optional(),
  descripcion: z.string().trim().max(300).optional(),
  metaUsd: monto.positive().optional(),
  fechaObjetivo: fecha.optional(),
  estado: z.enum(["activa", "pausada"]).optional(),
  color: color.optional(),
  aporte: z.object({ montoUsd: monto.optional(), frecuencia: frecuencia.optional(), activo: z.boolean().optional() }).optional(),
});
export type CambiosCajita = z.infer<typeof esquemaCambiosCajita>;

const baseNodo = z.object({
  titulo: z.string().trim().min(3, "El nombre del nodo debe tener al menos 3 letras").max(80),
  tipo: z.enum(["servicio", "compra", "ahorro", "hito"]),
  habilidad: habilidad.optional(),
  descripcion: z.string().trim().max(400).optional(),
  montoUsd: monto,
  fechaLimite: fecha,
  dependeDe: z.array(z.string()).max(10).default([]),
  condicion: z.string().trim().min(3, "Describe la condición para cumplir el nodo").max(200),
  checklist: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
  color: color.optional(),
  icono: icono.optional(),
});

export const esquemaNodo = baseNodo.superRefine((d, ctx) => {
  if ((d.tipo === "servicio" || d.tipo === "compra") && !d.habilidad) {
    ctx.addIssue({ code: "custom", path: ["habilidad"], message: "Elige qué tipo de persona o proveedor necesitas" });
  }
  if (d.tipo !== "hito" && d.montoUsd <= 0) {
    ctx.addIssue({ code: "custom", path: ["montoUsd"], message: "El monto debe ser mayor que cero" });
  }
});
export type DatosNodo = z.infer<typeof esquemaNodo>;

export const esquemaCambiosNodo = baseNodo.partial();
export type CambiosNodo = z.infer<typeof esquemaCambiosNodo>;

export const esquemaAporte = z.object({ montoUsd: monto.positive("El aporte debe ser mayor que cero").max(50_000) });
export const esquemaIngreso = z.object({
  montoUsd: monto.positive().max(50_000),
  descripcion: z.string().trim().max(120).optional(),
});
export const esquemaChecklist = z.object({ hecho: z.boolean() });
export const esquemaPropuesta = z.object({ freelancerId: z.string().min(1), mensaje: z.string().trim().max(500).optional() });

const datosInvitacion = {
  nombre: z.string().trim().min(2, "Escribe el nombre de la persona").max(60),
  telefono: z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Teléfono inválido").optional().or(z.literal("")),
  oficio: habilidad,
  tono: z.enum(["cercano", "profesional"]).default("cercano"),
};
export const esquemaInvitacion = z.object(datosInvitacion);
export type DatosInvitacionApi = z.infer<typeof esquemaInvitacion>;
export const esquemaVistaPrevia = z.object({ ...datosInvitacion, nodoId: z.string().optional(), cajitaId: z.string().optional() });
export const esquemaAceptarInvitacion = z.object({
  nombre: z.string().trim().min(2).max(60).optional(),
  telefono: z.string().trim().max(20).optional(),
});

// ---------- Cajitas sociales con líder ----------
export const esquemaGrupo = z.object({
  nombre: z.string().trim().min(3, "El nombre debe tener al menos 3 letras").max(60),
  meta: z.string().trim().min(3).max(80),
  cuotaUsd: z.number().finite().positive("La cuota debe ser mayor que cero").max(2000),
  frecuencia: z.enum(["mensual", "quincenal"]),
  personas: z.number().int().min(5, "Mínimo 5 personas").max(12, "Máximo 12 personas"),
  reservaPct: z.number().min(5, "La reserva va del 5 % al 20 %").max(20, "La reserva va del 5 % al 20 %"),
  tipo: z.enum(["freelancers", "familia"]).optional(),
});

export const esquemaUnirse = z.object({
  nombre: z.string().trim().min(2).max(60).optional(),
  documento: z.string().trim().min(6).max(20).optional(),
  pais: z.string().trim().length(2).optional(),
  telefono: z.string().trim().max(20).optional(),
});

/** Cada cuota la confirma la persona: nada se debita solo. */
export const esquemaConfirmacion = z.object({
  confirmacion: z.literal("huella", { errorMap: () => ({ message: "Confirma el pago con tu huella." }) }),
});

export const esquemaTransferencia = z.object({
  aUsuarioId: z.string().min(1),
  montoUsd: z.number().finite().positive().max(10_000),
  descripcion: z.string().trim().max(120).optional(),
});

// ---------- Seguridad ----------
export const esquemaAjustesSeguridad = z.object({
  passkey: z.boolean().optional(),
  biometria: z.boolean().optional(),
  cuarentena: z.boolean().optional(),
  antiphishing: z.boolean().optional(),
  modoViaje: z.boolean().optional(),
  limiteUsd: z.number().int().min(50).max(5000).optional(),
});

export const esquemaVerificar = z.object({
  texto: z.string().trim().min(5, "Pega el mensaje que te llegó").max(4000),
  origen: z.enum(["verificador", "invitacion"]).optional(),
});

export const esquemaPerfil = z.object({ disponibleProyectos: z.boolean() });

// ---------- Project Pool ----------
export const esquemaPool = z.object({
  nombre: z.string().trim().min(3).max(80),
  descripcion: z.string().trim().max(300).default(""),
  clienteId: z.string().min(1),
  liderId: z.string().min(1),
  presupuestoCop: z.number().int().positive().max(5_000_000_000),
  duracionMeses: z.number().int().min(1).max(24),
  integrantes: z
    .array(z.object({ usuarioId: z.string().min(1), rol: z.string().trim().min(2).max(40), porcentaje: z.number().positive().max(100), coordinacionPct: z.number().min(0).max(20).optional() }))
    .min(2, "Un pool tiene al menos 2 integrantes")
    .max(8),
  hitos: z.array(z.object({ titulo: z.string().trim().min(3).max(80), criterio: z.string().trim().min(3).max(160), montoCop: z.number().int().positive() })).min(1).max(8),
});

export const esquemaAccionHito = z.object({ motivo: z.string().trim().max(300).optional() });

// Recordatorios y notificaciones push
export const esquemaLeidos = z.union([
  z.object({ todos: z.literal(true) }),
  z.object({ ids: z.array(z.string().max(160)).min(1).max(100) }),
]);
const clavePush = (max: number) => z.string().min(10).max(max).regex(/^[A-Za-z0-9_-]+=*$/, "Clave inválida");
export const esquemaSuscripcion = z.object({
  endpoint: z.string().url("Dirección inválida").max(1000),
  keys: z.object({ p256dh: clavePush(200), auth: clavePush(100) }),
});
export const esquemaQuitarSuscripcion = z.object({ endpoint: z.string().max(1000) });
