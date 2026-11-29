// Plantillas de nodos para las cajitas con intención (vista 11): emprender, estudiar, vivienda y viajar.
// Cada nodo trae su parte de la meta, su plazo y el check de cumplimiento; la persona los edita después.
import type { Categoria, Habilidad, IconoNodo, Plazo, TipoNodo } from "./types";

export interface NodoPlantilla {
  titulo: string;
  tipo: TipoNodo;
  habilidad?: Habilidad;
  parte: number; // fracción de la meta
  mes: number; // mes en que vence, contado desde hoy
  condicion: string;
  checklist: string[];
  icono: IconoNodo;
  color: string;
}

export interface Plantilla {
  id: "emprender" | "estudiar" | "vivienda" | "viajar";
  nombre: string;
  emoji: string;
  categoria: Categoria;
  ejemplo: string;
  nodos: NodoPlantilla[];
}

export const PLAZOS_INTENCION: Record<Plazo, { meses: number; texto: string }> = {
  corto: { meses: 3, texto: "Corto · 3 m" },
  mediano: { meses: 9, texto: "Mediano · 9 m" },
  largo: { meses: 24, texto: "Largo · 24 m" },
};

export const PLANTILLAS_INTENCION: Plantilla[] = [
  {
    id: "emprender",
    nombre: "Emprender",
    emoji: "🚀",
    categoria: "emprendimiento",
    ejemplo: "Lanzar mi app de entregas",
    nodos: [
      { titulo: "Marca e identidad", tipo: "servicio", habilidad: "diseno_marca", parte: 250 / 3000, mes: 3, condicion: "Logo y manual de marca entregados", checklist: ["Propuestas de logo", "Manual de marca"], icono: "diseno", color: "#E0679A" },
      { titulo: "Legal", tipo: "servicio", habilidad: "legal", parte: 350 / 3000, mes: 3, condicion: "Empresa constituida", checklist: ["Documentos radicados", "Certificado de existencia"], icono: "documento", color: "#0891B2" },
      { titulo: "Diseño UX", tipo: "servicio", habilidad: "diseno_marca", parte: 400 / 3000, mes: 6, condicion: "Prototipo aprobado", checklist: ["Flujos principales", "Prototipo navegable"], icono: "diseno", color: "#7C3AED" },
      { titulo: "Desarrollo de la app", tipo: "servicio", habilidad: "desarrollo_app", parte: 1200 / 3000, mes: 9, condicion: "App v1 publicada y aprobada", checklist: ["App publicada en la tienda", "Pedidos de prueba", "Panel de administración"], icono: "codigo", color: "#5B3DF5" },
      { titulo: "Capital de trabajo", tipo: "ahorro", parte: 800 / 3000, mes: 12, condicion: "Primer mes de operación cubierto", checklist: [], icono: "alcancia", color: "#0F9F74" },
    ],
  },
  {
    id: "estudiar",
    nombre: "Estudiar",
    emoji: "🎓",
    categoria: "educacion",
    ejemplo: "Certificarme en inglés",
    nodos: [
      { titulo: "Curso intensivo", tipo: "servicio", habilidad: "tutoria", parte: 0.4, mes: 4, condicion: "Curso completo con asistencia del 90 %", checklist: ["Inscripción", "Asistencia"], icono: "libro", color: "#2F7BFF" },
      { titulo: "Tutorías de práctica", tipo: "servicio", habilidad: "tutoria", parte: 0.2, mes: 6, condicion: "12 sesiones dadas", checklist: ["Plan de sesiones", "Simulacros"], icono: "libro", color: "#7C3AED" },
      { titulo: "Traducción de documentos", tipo: "servicio", habilidad: "traduccion", parte: 0.1, mes: 6, condicion: "Diplomas traducidos y apostillados", checklist: ["Traducción oficial"], icono: "documento", color: "#0891B2" },
      { titulo: "Derechos del examen", tipo: "compra", habilidad: "tutoria", parte: 0.2, mes: 8, condicion: "Examen agendado", checklist: ["Pago del examen"], icono: "check", color: "#F08A24" },
      { titulo: "Fondo de materiales", tipo: "ahorro", parte: 0.1, mes: 9, condicion: "Materiales comprados", checklist: [], icono: "alcancia", color: "#0F9F74" },
    ],
  },
  {
    id: "vivienda",
    nombre: "Vivienda",
    emoji: "🏠",
    categoria: "vivienda",
    ejemplo: "Cuota inicial de mi apartamento",
    nodos: [
      { titulo: "Cuota inicial", tipo: "ahorro", parte: 0.6, mes: 24, condicion: "Cuota inicial completa", checklist: [], icono: "casa", color: "#0F9F74" },
      { titulo: "Estudio de títulos", tipo: "servicio", habilidad: "legal", parte: 0.08, mes: 20, condicion: "Concepto jurídico entregado", checklist: ["Certificado de tradición", "Concepto"], icono: "documento", color: "#0891B2" },
      { titulo: "Avalúo", tipo: "servicio", habilidad: "construccion", parte: 0.07, mes: 21, condicion: "Avalúo aprobado por el banco", checklist: ["Visita", "Informe"], icono: "casa", color: "#CA8A04" },
      { titulo: "Arreglos", tipo: "servicio", habilidad: "construccion", parte: 0.15, mes: 24, condicion: "Obra recibida a satisfacción", checklist: ["Pintura", "Cocina"], icono: "casa", color: "#C2410C" },
      { titulo: "Mudanza", tipo: "servicio", habilidad: "logistica", parte: 0.1, mes: 24, condicion: "Mudanza hecha sin daños", checklist: ["Embalaje", "Transporte"], icono: "carrito", color: "#2F7BFF" },
    ],
  },
  {
    id: "viajar",
    nombre: "Viajar",
    emoji: "✈️",
    categoria: "viaje",
    ejemplo: "Visitar a mi familia en diciembre",
    nodos: [
      { titulo: "Pasajes", tipo: "compra", habilidad: "logistica", parte: 0.45, mes: 4, condicion: "Pasajes emitidos", checklist: ["Reserva", "Emisión"], icono: "avion", color: "#2F7BFF" },
      { titulo: "Visa y trámites", tipo: "servicio", habilidad: "legal", parte: 0.1, mes: 3, condicion: "Visa aprobada", checklist: ["Formulario", "Cita"], icono: "documento", color: "#0891B2" },
      { titulo: "Alojamiento", tipo: "compra", habilidad: "logistica", parte: 0.25, mes: 5, condicion: "Reserva confirmada", checklist: ["Reserva"], icono: "casa", color: "#7C3AED" },
      { titulo: "Seguro de viaje", tipo: "compra", habilidad: "legal", parte: 0.05, mes: 5, condicion: "Póliza emitida", checklist: ["Póliza"], icono: "corazon", color: "#E0679A" },
      { titulo: "Fondo de viaje", tipo: "ahorro", parte: 0.15, mes: 6, condicion: "Fondo completo", checklist: [], icono: "alcancia", color: "#0F9F74" },
    ],
  },
];
