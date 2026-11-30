// Tipos del dominio de VOLTI. Son la única fuente de verdad:
// el frontend los importa con `import type` desde este archivo.

export type Rol = "ahorrador" | "freelancer" | "ambos" | "empresa";

export type Habilidad =
  | "desarrollo_app"
  | "desarrollo_web"
  | "diseno_marca"
  | "fotografia"
  | "video"
  | "marketing_digital"
  | "contabilidad"
  | "legal"
  | "traduccion"
  | "tutoria"
  | "construccion"
  | "logistica";

export interface Usuario {
  id: string;
  nombre: string;
  belotag: string;
  pais: string; // código ISO de dos letras, en minúscula
  ciudad: string;
  rol: Rol;
  verificado: boolean; // identidad verificada (simulada; en producción la da Belo)
  habilidades: Habilidad[];
  tarifaHoraUsd?: number;
  calificacion: number; // 1 a 5
  proyectosCompletados: number;
  proyectosActivos: number;
  saldoUsd: number; // saldo de la billetera Belo (simulado)
  ingresoMensualUsd: number;
  color: string;
  telefono: string; // ficticio
  bio: string;
  invitadoPor?: string; // id de quien lo invitó (red de referidos)
  fechaAlta: string; // ISO
  disponibleProyectos?: boolean; // aparece en las recomendaciones de la IA solo si lo activó (por defecto, sí)
  liderDesde?: string; // primera cajita social que armó como líder
  atrasos?: number; // atrasos en cajitas sociales (reputación)
  bloqueadoHasta?: string; // con 2 atrasos no entra a otra cajita por 3 meses
  documento?: string; // documento de identidad (KYC de Belo)
  seguridad?: AjustesSeguridad;
  avisos?: EstadoAvisos; // recordatorios: dispositivos con notificaciones, leídos y enviados
}

// ---------- Recordatorios y notificaciones ----------

/** Suscripción de un navegador o celular a las notificaciones push (Web Push estándar). */
export interface SuscripcionPush {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  creadaEn: string;
}

export interface EstadoAvisos {
  /** Nunca sale en las respuestas de la API (ver «json replacer» en app.ts). */
  suscripciones?: SuscripcionPush[];
  leidos?: string[];
  enviados?: string[];
  ultimaPrueba?: string;
}

export type TipoRecordatorio = "cuota" | "cuota_atrasada" | "pozo" | "entregar_pozo" | "aporte" | "fondear" | "liberar" | "propuesta" | "hito";
export type UrgenciaRecordatorio = "alta" | "media" | "info";

export interface Recordatorio {
  id: string; // estable: sirve para marcarlo como leído y para no notificarlo dos veces
  tipo: TipoRecordatorio;
  titulo: string;
  detalle: string;
  fecha: string; // cuándo vence o cuándo pasó
  urgencia: UrgenciaRecordatorio;
  enlace: string; // pantalla de la app donde se resuelve
  leido: boolean;
}

export interface Avisos {
  recordatorios: Recordatorio[];
  noLeidos: number;
  push: { disponible: boolean; clavePublica?: string; suscritos: number; horario: string };
}

export interface AjustesSeguridad {
  passkey: boolean;
  biometria: boolean;
  cuarentena: boolean;
  antiphishing: boolean;
  modoViaje: boolean;
  limiteUsd: number; // límite por operación sin confirmación extra
}

export type UsuarioPublico = Pick<
  Usuario,
  | "id"
  | "nombre"
  | "belotag"
  | "pais"
  | "ciudad"
  | "rol"
  | "verificado"
  | "habilidades"
  | "tarifaHoraUsd"
  | "calificacion"
  | "proyectosCompletados"
  | "proyectosActivos"
  | "color"
  | "bio"
>;

export type OrigenContacto = "agenda" | "proyecto" | "referido";

export interface Contacto {
  id: string;
  usuarioId: string;
  contactoId: string;
  origen: OrigenContacto;
  fuerza: 1 | 2 | 3;
}

export type Categoria = "emprendimiento" | "educacion" | "vivienda" | "salud" | "familia" | "viaje";
export type Plazo = "corto" | "mediano" | "largo";
export type Frecuencia = "semanal" | "quincenal" | "mensual";

export interface AporteProgramado {
  montoUsd: number;
  frecuencia: Frecuencia;
  proximaFecha: string;
  activo: boolean;
}

export type EstadoCajita = "activa" | "cumplida" | "pausada";

export interface Cajita {
  id: string;
  duenoId: string;
  titulo: string;
  categoria: Categoria;
  descripcion: string;
  metaUsd: number;
  fechaInicio: string;
  fechaObjetivo: string;
  aporte: AporteProgramado;
  depositadoUsd: number; // suma de aportes; los custodia el aliado (simulado)
  estado: EstadoCajita;
  custodio: string;
  color: string;
  creadaEn: string;
}

export type TipoNodo = "servicio" | "compra" | "ahorro" | "hito";

export type EstadoNodo =
  | "pendiente" // ahorro o hito sin completar
  | "por_vincular" // servicio o compra sin quien reciba el pago
  | "propuesta_enviada" // se le propuso a un usuario de Belo
  | "invitacion_enviada" // se invitó a alguien externo por WhatsApp
  | "vinculado" // hay quien recibe; falta reservar el monto
  | "fondeado" // el monto está reservado en la cajita
  | "entregado" // quien recibe marcó el entregable como hecho
  | "liberado" // el pago se liberó
  | "cumplido" // ahorro reservado o hito completado
  | "cancelado";

export type IconoNodo =
  | "codigo"
  | "diseno"
  | "camara"
  | "documento"
  | "carrito"
  | "alcancia"
  | "megafono"
  | "casa"
  | "libro"
  | "avion"
  | "corazon"
  | "check";

export interface ItemChecklist {
  id: string;
  texto: string;
  hecho: boolean;
}

export interface EventoNodo {
  fecha: string;
  evento: string;
  actorId?: string;
}

export type OrigenVinculo = "ia" | "whatsapp" | "contacto";

export interface Nodo {
  id: string;
  cajitaId: string;
  titulo: string;
  tipo: TipoNodo;
  habilidad?: Habilidad;
  descripcion: string;
  montoUsd: number;
  fechaLimite: string;
  dependeDe: string[];
  beneficiarioId?: string;
  estado: EstadoNodo;
  condicion: string; // criterio para liberar el pago o dar por cumplido el nodo
  checklist: ItemChecklist[];
  color: string;
  icono: IconoNodo;
  origenVinculo?: OrigenVinculo;
  historial: EventoNodo[];
  creadoEn: string;
}

export type EstadoPropuesta = "enviada" | "aceptada" | "rechazada";

export interface Propuesta {
  id: string;
  nodoId: string;
  freelancerId: string;
  montoUsd: number;
  mensaje: string;
  puntaje?: number;
  estado: EstadoPropuesta;
  creadaEn: string;
  respondidaEn?: string;
}

export type EstadoInvitacion = "enviada" | "abierta" | "aceptada" | "vencida";
export type Tono = "cercano" | "profesional";

export interface Invitacion {
  id: string;
  codigo: string;
  invitadorId: string;
  cajitaId: string;
  nodoId?: string;
  nombre: string;
  telefono: string;
  oficio: Habilidad;
  tono: Tono;
  mensaje: string;
  estado: EstadoInvitacion;
  creadaEn: string;
  aceptadaEn?: string;
  usuarioCreadoId?: string;
  envio?: EnvioWhatsapp;
}

export interface EnvioWhatsapp {
  canal: "enlace" | "meta";
  mensajeId?: string;
  estado?: string; // accepted, sent, delivered, read, failed
  error?: string;
  fecha: string;
  respuestas?: number; // respuestas automáticas enviadas cuando la persona escribió
  ultimoMensajeEn?: string; // cuándo escribió la persona por última vez (sin guardar el texto)
}

export type TipoMovimiento =
  | "ingreso"
  | "aporte"
  | "liberacion"
  | "recibido"
  | "comision"
  | "devolucion"
  | "cuota"
  | "pozo"
  | "reserva"
  | "transferencia"
  | "pool";

export interface Movimiento {
  id: string;
  usuarioId: string;
  tipo: TipoMovimiento;
  montoUsd: number; // positivo entra, negativo sale
  fecha: string;
  descripcion: string;
  cajitaId?: string;
  nodoId?: string;
  contraparteId?: string;
  grupoId?: string;
  poolId?: string;
}

// ---------- Cajitas sociales con líder (ahorro en grupo) ----------

export type TipoGrupo = "freelancers" | "familia";
export type EstadoGrupo = "borrador" | "invitando" | "activa" | "cerrada";
export type ResultadoGrupo = "sin_mora" | "atraso_cubierto" | "con_perdida";

export interface Grupo {
  id: string;
  nombre: string;
  tipo: TipoGrupo;
  liderId: string;
  meta: string;
  cuotaUsd: number;
  reservaPct: number; // 10 = 10 % de la cuota
  frecuencia: Frecuencia;
  personas: number; // de 5 a 12
  estado: EstadoGrupo;
  turnoActual: number; // período en curso (1..n); 0 si todavía no empezó
  diaCuota: number;
  inicio?: string; // fecha del período 1
  codigo: string; // código del link de invitación
  creadoEn: string;
  cerradoEn?: string;
  resultado?: ResultadoGrupo;
  rendimientoPct: number; // supuesto de la alcancía de Belo, % anual
  reclamos: number;
  devueltoReservaUsd: number; // descuentos de turnos que volvieron a la reserva
  resumenCierre?: { cuotas: number; aTiempo: number; atrasos: number; reservaDevueltaUsd: number };
}

export interface Miembro {
  id: string;
  grupoId: string;
  usuarioId: string;
  turno: number; // 0 mientras no se sortea
  unidoEn: string;
  estado: "activo" | "salio";
  moneda: string; // moneda con la que aporta (PEN, BOB, COP…)
}

export type EstadoCuota =
  | "pendiente"
  | "pagada"
  | "en_gracia"
  | "cubierta_reserva"
  | "cubierta_grupo"
  | "regularizada"
  | "descontada";

export interface Cuota {
  id: string;
  grupoId: string;
  usuarioId: string;
  periodo: number;
  montoUsd: number; // cuota
  reservaUsd: number; // aporte a la reserva solidaria
  vence: string;
  estado: EstadoCuota;
  pagadaEn?: string;
  moneda: string;
  montoLocal: number; // lo que paga en su moneda (cuota + reserva)
  aTiempo?: boolean;
  cubiertaReservaUsd?: number;
  cubiertaGrupoUsd?: number;
  regaloDe?: string; // familiar que la cubrió como regalo (hoja de ruta)
}

export interface Entrega {
  id: string;
  grupoId: string;
  periodo: number;
  usuarioId: string;
  montoUsd: number;
  descuentoUsd: number;
  fecha: string;
}

// ---------- Seguridad ----------

export type NivelAlerta = "bloqueado" | "atencion" | "ok";

export interface Alerta {
  id: string;
  usuarioId: string;
  tipo: "inicio_sesion" | "phishing" | "destinatario_nuevo" | "limite" | "dispositivo" | "aml";
  titulo: string;
  detalle: string;
  accion: string; // qué puede hacer la persona
  nivel: NivelAlerta;
  fecha: string;
  verificacionId?: string; // alerta creada por el verificador (ya cuenta como amenaza en su verificación)
}

export interface Dispositivo {
  id: string;
  usuarioId: string;
  nombre: string; // iPhone 13 · app
  lugar: string;
  ultimoAcceso: string;
  estado: "confianza" | "bloqueado" | "revocado";
}

export type RiesgoVerificacion = "alto" | "medio" | "bajo";

/** Resultado del verificador. El mensaje analizado no se guarda (datos mínimos). */
export interface Verificacion {
  id: string;
  usuarioId: string;
  riesgo: RiesgoVerificacion;
  senales: string[]; // ids de las señales encontradas
  motor: "reglas" | "ia";
  origen: "verificador" | "invitacion";
  fecha: string;
}

// ---------- Project Pool ----------

export type EstadoPool = "borrador" | "activo" | "cerrado";
export type EstadoHito = "por_fondear" | "fondeado" | "entregado" | "aprobado" | "pagado" | "en_disputa";

export interface Pool {
  id: string;
  nombre: string;
  descripcion: string;
  clienteId: string;
  liderId: string;
  presupuestoCop: number;
  duracionMeses: number;
  estado: EstadoPool;
  comisionPct: number; // 1,5 % sobre cada hito liquidado, a cargo del cliente
  aliado: string; // entidad vigilada que custodia y paga
  plazoAprobacionDias: number; // días hábiles para aprobar; si no, se aprueba solo
  creadoEn: string;
}

export interface IntegrantePool {
  id: string;
  poolId: string;
  usuarioId: string;
  rol: string; // desarrollo, diseño, contenido…
  porcentaje: number; // parte del reparto
  coordinacionPct: number; // parte de coordinación incluida (visible para todos)
  llaveBreB: string;
  aceptado: boolean;
}

export interface PagoHito {
  usuarioId: string;
  montoCop: number;
}

export interface Hito {
  id: string;
  poolId: string;
  numero: number;
  titulo: string;
  criterio: string;
  montoCop: number;
  estado: EstadoHito;
  fechaLimite: string;
  fondeadoEn?: string;
  entregadoEn?: string;
  aprobadoEn?: string;
  aprobadoAuto?: boolean;
  pagadoEn?: string;
  pagos: PagoHito[];
  comisionCop: number;
  disputa?: string;
}

export interface MetaDatos {
  version: number;
  semilla: number;
  generadoEn: string;
}

export interface BaseDatos {
  meta: MetaDatos;
  usuarios: Usuario[];
  contactos: Contacto[];
  cajitas: Cajita[];
  nodos: Nodo[];
  propuestas: Propuesta[];
  invitaciones: Invitacion[];
  movimientos: Movimiento[];
  grupos: Grupo[];
  miembros: Miembro[];
  cuotas: Cuota[];
  entregas: Entrega[];
  alertas: Alerta[];
  dispositivos: Dispositivo[];
  verificaciones: Verificacion[];
  pools: Pool[];
  integrantes: IntegrantePool[];
  hitos: Hito[];
}

export type Coleccion = Exclude<keyof BaseDatos, "meta">;

// ---------- Vistas que devuelve la API ----------

export interface ResumenCajita {
  cajita: Cajita;
  plazo: Plazo;
  mesesRestantes: number;
  totalNodosUsd: number;
  depositadoUsd: number;
  pagadoUsd: number;
  reservadoUsd: number;
  disponibleUsd: number;
  avancePct: number;
  nodosTotal: number;
  nodosCompletos: number;
  proyeccion: { fechaEstimada: string | null; aTiempo: boolean; aporteMensualUsd: number };
}

export interface NodoConVinculo extends Nodo {
  beneficiario?: UsuarioPublico;
}

export interface DetalleCajita {
  resumen: ResumenCajita;
  dueno: UsuarioPublico;
  nodos: NodoConVinculo[];
}

export interface Validacion {
  ok: boolean;
  faltantes: string[];
}

export interface DetalleNodo {
  nodo: NodoConVinculo;
  cajita: Cajita;
  resumen: ResumenCajita;
  dueno: UsuarioPublico;
  dependencias: Pick<Nodo, "id" | "titulo" | "estado">[];
  propuestas: (Propuesta & { freelancer: UsuarioPublico })[];
  invitaciones: Invitacion[];
  acciones: AccionNodo[];
  liberacion: Validacion & { comisionUsd: number; recibeUsd: number; custodio: string };
}

export type AccionNodo = "fondear" | "entregar" | "liberar" | "cumplir" | "cancelar" | "desvincular";

export interface DesgloseRecomendacion {
  habilidad: number;
  red: number;
  reputacion: number;
  presupuesto: number;
  disponibilidad: number;
}

export interface Recomendacion {
  usuario: UsuarioPublico;
  puntaje: number; // 0 a 100
  relacion: "directo" | "segundo_grado" | "sin_relacion";
  conector?: string; // nombre del contacto en común
  razones: string[];
  desglose: DesgloseRecomendacion;
}

export interface PagoPorRecibir {
  nodo: Nodo;
  cajita: Pick<Cajita, "id" | "titulo" | "categoria">;
  dueno: UsuarioPublico;
  asegurado: boolean; // el monto ya está reservado en la cajita
}

export interface PorRecibir {
  usuario: UsuarioPublico;
  totalComprometidoUsd: number;
  totalAseguradoUsd: number;
  totalRecibidoUsd: number;
  pendientes: PagoPorRecibir[];
  recibidos: PagoPorRecibir[];
  /** Si esta persona todavía no tiene pagos: perfiles de la demo que sí tienen, para ver un ejemplo. */
  ejemplos: UsuarioPublico[];
}

export interface Inicio {
  usuario: Usuario;
  cajitas: ResumenCajita[];
  principal: DetalleCajita | null;
  actividad: Movimiento[];
  porRecibir: { totalUsd: number; aseguradoUsd: number; cantidad: number };
  proximoAporte: { cajitaId: string; titulo: string; montoUsd: number; fecha: string } | null;
  referidos: { enviadas: number; aceptadas: number };
  social: InicioSocial | null;
  grupos: ResumenGrupo[];
  feed: ItemFeed[];
  ultimoIngreso: Movimiento | null;
}

// ---------- Vistas de las cajitas sociales ----------

export interface PuntajeLider {
  total: number;
  etiqueta: "Confiable" | "Buena" | "En observación";
  cerradas: { sinMora: number; total: number; pts: number };
  puntualidad: { pct: number; pts: number };
  antiguedad: { anios: number; pts: number };
  reclamos: { cantidad: number; pts: number };
}

export interface CalculoGrupo {
  pozoUsd: number;
  reservaPorTurnoUsd: number;
  pagoPorTurnoUsd: number;
  duracion: number;
  reservaCierreUsd: number;
  devolucionPorPersonaUsd: number;
  recibeCadaUnoUsd: number;
}

export interface ReservaVista {
  juntadoUsd: number;
  usadoUsd: number;
  devueltoUsd: number;
  disponibleUsd: number;
  meses: number;
}

export interface ResumenGrupo {
  grupo: Grupo;
  lider: UsuarioPublico;
  paises: string[];
  miembrosCount: number;
  receptor?: UsuarioPublico;
  pagadas: number; // cuotas del período en curso pagadas por su dueño
  cubiertas: number; // cubiertas por la garantía
  total: number;
  reserva: ReservaVista;
  miTurno?: number;
  miEstado?: "al_dia" | "pendiente" | "atrasada";
  proximaFecha?: string;
}

export interface ProximaCuota {
  periodo: number;
  cuotaUsd: number;
  reservaUsd: number;
  totalUsd: number;
  moneda: string;
  montoLocal: number;
  vence: string;
  pagada: boolean;
  cuotaId?: string;
  regularizar?: boolean; // tiene una cuota cubierta por la garantía para poner al día
}

export interface MiembroVista {
  miembro: Miembro;
  usuario: UsuarioPublico;
  esLider: boolean;
  cuota?: Cuota; // del período en curso
  recibio: boolean;
  esReceptor: boolean;
}

export interface CasoAtraso {
  usuario: UsuarioPublico;
  periodo: number;
  turno: number;
  cuotaUsd: number;
  cubiertoReservaUsd: number;
  cubiertoGrupoUsd: number;
  receptor?: UsuarioPublico;
  recibioUsd: number;
  yaCobro: boolean;
  cobraEnSuTurnoUsd: number;
  regularizada: boolean;
}

export type AccionGrupo = "entregar_pozo" | "siguiente_turno" | "cerrar";

export interface DetalleGrupo extends ResumenGrupo {
  miembros: MiembroVista[];
  calculo: CalculoGrupo;
  proximaCuota: ProximaCuota | null;
  entregas: Entrega[];
  cuotasPeriodo: (Cuota & { usuario: UsuarioPublico })[];
  caso: CasoAtraso | null;
  puntajeLider: PuntajeLider;
  rendimiento: { reservaPromedioUsd: number; pct: number; gananciaUsd: number };
  rol: "lider" | "miembro" | "ninguno";
  acciones: AccionGrupo[];
}

export interface PerfilLider {
  usuario: UsuarioPublico;
  puntaje: PuntajeLider;
  cerradas: { grupo: Grupo; personas: number }[];
  activas: ResumenGrupo[];
}

export interface InvitacionGrupo {
  grupo: Grupo;
  lider: UsuarioPublico;
  puntaje: PuntajeLider;
  miembros: { nombre: string; pais: string; color: string }[];
  calculo: CalculoGrupo;
  cupos: number;
}

export interface InicioSocial {
  grupo: ResumenGrupo;
  miembros: { usuario: UsuarioPublico; turno: number }[];
  proximaCuota: ProximaCuota | null;
  recibeEsteMes: boolean;
}

export interface ItemFeed {
  id: string;
  tipo: "ingreso" | "pozo" | "cubierto" | "cuota" | "alerta" | "movimiento";
  titulo: string;
  detalle: string;
  montoUsd?: number;
  etiqueta?: { texto: string; tono: "ok" | "alerta" | "error" | "info" };
  usuario?: UsuarioPublico;
  iniciales?: string;
  fecha: string;
}

// ---------- Vistas de seguridad ----------

export interface EstadoSeguridad {
  ajustes: AjustesSeguridad;
  nivel: number;
  amenazas30d: number;
  dispositivosConfianza: number;
  alertas: Alerta[];
  dispositivos: Dispositivo[];
}

// ---------- Vistas de Project Pool ----------

export type RolPool = "cliente" | "lider" | "integrante" | "ninguno";
export type AccionHito = "fondear" | "entregar" | "aprobar" | "disputar" | "resolver";

export interface ResumenPool {
  pool: Pool;
  cliente: UsuarioPublico;
  lider: UsuarioPublico;
  integrantes: number;
  hitosPagados: number;
  hitosTotal: number;
  fondeadoCop: number;
  pagadoCop: number;
  comisionCop: number;
  rol: RolPool;
}

export interface IntegranteVista extends IntegrantePool {
  usuario: UsuarioPublico;
  totalCop: number;
  cobradoCop: number;
}

export interface HitoVista extends Hito {
  acciones: AccionHito[];
  venceAprobacion: string | null;
}

export interface DetallePool extends ResumenPool {
  equipo: IntegranteVista[];
  hitos: HitoVista[];
  pendientesAceptar: number;
}

export interface NodoReferido {
  usuario: UsuarioPublico;
  invitados: NodoReferido[];
}

export interface Referidos {
  resumen: { enviadas: number; abiertas: number; aceptadas: number; vencidas: number; conversionPct: number };
  invitaciones: Invitacion[];
  arbol: NodoReferido;
  ranking: { usuario: UsuarioPublico; aceptadas: number; enviadas: number }[];
}

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  tam: number;
}

export interface ResumenDatos {
  meta: MetaDatos;
  colecciones: { nombre: Coleccion; registros: number; descripcion: string }[];
  total: number;
}
