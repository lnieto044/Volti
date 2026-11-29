// Genera la base de datos simulada de la demo. Todos los datos son ficticios.
// Misma semilla → mismos datos. Cada colección tiene más de 50 registros.
import { generarSocial } from "./semillaSocial";
import { crearAleatorio, type Aleatorio } from "./aleatorio";
import { redactarInvitacion } from "../domain/mensajes";
import {
  CUSTODIO,
  ESTADOS_COMPLETOS,
  ICONO_POR_HABILIDAD,
  calcularComision,
  redondear,
} from "../domain/reglas";
import type {
  BaseDatos,
  Cajita,
  Categoria,
  Contacto,
  EstadoNodo,
  Frecuencia,
  Habilidad,
  IconoNodo,
  Invitacion,
  Movimiento,
  Nodo,
  OrigenVinculo,
  Propuesta,
  Rol,
  TipoNodo,
  Tono,
  Usuario,
} from "../domain/types";

const COLORES = ["#5B3DF5", "#0F9F74", "#E0679A", "#2F7BFF", "#F08A24", "#0891B2", "#C2410C", "#7C3AED", "#16A34A", "#DB2777", "#0EA5E9", "#CA8A04"];

const TARIFA_BASE: Record<Habilidad, number> = {
  desarrollo_app: 25,
  desarrollo_web: 20,
  diseno_marca: 18,
  fotografia: 16,
  video: 18,
  marketing_digital: 17,
  contabilidad: 15,
  legal: 22,
  traduccion: 14,
  tutoria: 12,
  construccion: 10,
  logistica: 9,
};

const CIUDADES: Record<string, string[]> = {
  co: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Bucaramanga", "Pereira", "Cartagena", "Manizales", "Santa Marta"],
  pe: ["Lima", "Arequipa"],
  mx: ["Ciudad de México", "Guadalajara"],
  ar: ["Buenos Aires", "Córdoba"],
  cl: ["Santiago"],
  ec: ["Quito", "Guayaquil"],
};

const FREELANCERS = [
  "Andrés Mejía", "Sara Castaño", "Felipe Arango", "Mariana Duque", "Sebastián Londoño", "Isabella Quintero",
  "Nicolás Zapata", "Natalia Montoya", "David Salazar", "Paula Giraldo", "Tomás Echeverri", "Manuela Correa",
  "Alejandro Rincón", "Juliana Pineda", "Esteban Muñoz", "Luisa Cárdenas", "Carlos Ruiz", "Diana Patiño",
  "Miguel Torres", "Catalina Uribe", "Simón Velásquez", "Gabriela Castillo", "Julián Ocampo", "Verónica Méndez",
  "Óscar Navarro", "Lina Rojas", "Iván Bermúdez", "Carolina Soto", "Ricardo Pardo", "Ana María Franco",
  "Jorge Ramírez", "Melissa Cortés", "Fabián Acosta", "Ximena Leal", "Hernán Cifuentes", "Paola Becerra",
];
const AHORRADORES = [
  "Luis Martínez", "Yesenia Pérez", "Carlos Contreras", "María José Blanco", "Pedro Salazar", "Rosa Ríos",
  "Héctor Guzmán", "Daniel Suárez", "Marisol Chacón", "Jesús Peña", "Liliana Mora", "Ronald Vivas", "Elena Paredes",
];
const AMBOS = [
  "Tatiana Lozano", "Mauricio Gil", "Adriana Bravo", "Kevin Ospino", "Sofía Cabrera",
  "Brayan Molina", "Claudia Hoyos", "Wilson Barrios", "Yuliana Toro", "Edgar Villamizar",
];
const EXTERNOS = [
  "Valeria Patiño", "Jhon Fredy Arias", "Marcela Rueda", "Cristian Vélez", "Yurani Ortiz", "Óscar Lemus",
  "Angélica Pava", "Diego Narváez", "Leidy Benavides", "Wilmer Castaño", "Karen Polanco", "Jairo Tapias",
  "Estefanía Ruiz", "Harold Mena", "Nathaly Garcés", "Edwin Saavedra", "Lorena Quiroga", "Johana Lizarazo",
  "Andrés Felipe Gil", "Mónica Ibarra", "Ramiro Duarte", "Zulma Cárdenas", "Brayan Estupiñán", "Daniela Orozco",
  "Fredy Albarracín", "Patricia Henao", "Camilo Rivas", "Yeimy Galvis", "Germán Ordóñez", "Alexandra Pinzón",
  "Leonardo Sierra", "Viviana Mesa", "Arley Bonilla", "Tatiana Rendón", "Nelson Barragán", "Sandra Fajardo",
];

const HABILIDADES: Habilidad[] = Object.keys(TARIFA_BASE) as Habilidad[];
const HABILIDADES_AMBOS: Habilidad[] = ["logistica", "construccion", "contabilidad", "legal", "tutoria", "traduccion"];

interface PlantillaNodo {
  titulo: string;
  tipo: TipoNodo;
  habilidad?: Habilidad;
  monto: [number, number];
  condicion: string;
  checklist: string[];
  icono?: IconoNodo;
}

const P = (
  titulo: string,
  tipo: TipoNodo,
  habilidad: Habilidad | undefined,
  monto: [number, number],
  condicion: string,
  checklist: string[] = [],
  icono?: IconoNodo,
): PlantillaNodo => ({ titulo, tipo, habilidad, monto, condicion, checklist, icono });

const PLANTILLAS: Record<Categoria, { titulos: string[]; nodos: PlantillaNodo[] }> = {
  emprendimiento: {
    titulos: ["Panadería de barrio", "Tienda de ropa en Instagram", "Food truck de arepas", "Taller de bicicletas", "Estudio de uñas", "Tienda online de artesanías"],
    nodos: [
      P("Registro de la empresa", "hito", undefined, [0, 0], "Certificado de la Cámara de Comercio cargado", ["Formulario diligenciado", "Certificado descargado"], "documento"),
      P("Identidad de marca", "servicio", "diseno_marca", [250, 600], "Logo, paleta y manual de marca aprobados", ["Tres propuestas de logo", "Manual de marca en PDF", "Archivos editables entregados"]),
      P("Página web o tienda online", "servicio", "desarrollo_web", [500, 1500], "Sitio publicado con pagos de prueba funcionando", ["Diseño aprobado", "Sitio publicado", "Capacitación de una hora"]),
      P("Fotos de producto", "servicio", "fotografia", [150, 400], "30 fotos editadas en alta resolución", ["Sesión realizada", "Fotos editadas entregadas"]),
      P("Primer inventario", "compra", "logistica", [300, 1200], "Mercancía recibida con factura", ["Cotización aprobada", "Mercancía recibida", "Factura cargada"]),
      P("Campaña de lanzamiento", "servicio", "marketing_digital", [250, 700], "Campaña activa con reporte de la primera semana", ["Plan de contenidos aprobado", "Campaña publicada", "Reporte de resultados"]),
      P("Contabilidad del primer trimestre", "servicio", "contabilidad", [150, 350], "Declaraciones presentadas a tiempo", ["Libros al día", "Declaración presentada"]),
      P("Capital de trabajo", "ahorro", undefined, [300, 1000], "Monto reservado en la cajita", [], "alcancia"),
    ],
  },
  educacion: {
    titulos: ["Maestría en análisis de datos", "Curso de programación", "Universidad de mi hija", "Diplomado en marketing", "Certificación en inglés"],
    nodos: [
      P("Elegir el programa", "hito", undefined, [0, 0], "Programa elegido y cupo confirmado", ["Comparar tres opciones", "Cupo confirmado"], "check"),
      P("Matrícula", "ahorro", undefined, [400, 2500], "Monto reservado para pagar la matrícula", [], "alcancia"),
      P("Tutor de refuerzo", "servicio", "tutoria", [150, 450], "Doce sesiones dictadas", ["Plan de estudio", "Doce sesiones", "Evaluación final"]),
      P("Traducción oficial de diplomas", "servicio", "traduccion", [80, 220], "Traducciones oficiales entregadas", ["Documentos enviados", "Traducciones firmadas"]),
      P("Computador para estudiar", "compra", "logistica", [400, 900], "Equipo entregado con factura", ["Cotización", "Equipo entregado"]),
    ],
  },
  vivienda: {
    titulos: ["Remodelar la cocina", "Cuota inicial de casa", "Arreglar el techo de mi mamá", "Amoblar el apartamento"],
    nodos: [
      P("Estudio de títulos", "servicio", "legal", [200, 450], "Concepto jurídico entregado", ["Documentos revisados", "Concepto entregado"]),
      P("Cuota inicial", "ahorro", undefined, [2000, 8000], "Monto reservado para la cuota inicial", [], "casa"),
      P("Remodelación", "servicio", "construccion", [800, 3000], "Obra terminada y recibida a satisfacción", ["Diseño aprobado", "Obra al 50%", "Obra terminada", "Recibo a satisfacción"]),
      P("Muebles", "compra", "logistica", [300, 1200], "Muebles entregados e instalados", ["Pedido confirmado", "Entrega"]),
      P("Escrituración", "servicio", "legal", [300, 800], "Escritura firmada y registrada", ["Firma en notaría", "Registro"]),
    ],
  },
  salud: {
    titulos: ["Tratamiento de ortodoncia", "Cirugía de rodilla de mi papá", "Lentes y exámenes"],
    nodos: [
      P("Valoración médica", "hito", undefined, [0, 0], "Valoración realizada", ["Cita asignada", "Valoración"], "corazon"),
      P("Tratamiento", "ahorro", undefined, [600, 3000], "Monto reservado para la clínica", [], "corazon"),
      P("Acompañamiento y transporte", "compra", "logistica", [100, 300], "Servicio prestado", ["Agenda confirmada", "Servicio prestado"]),
      P("Fondo de recuperación", "ahorro", undefined, [200, 800], "Monto reservado", [], "alcancia"),
    ],
  },
  familia: {
    titulos: ["Quince años de Valentina", "Boda en diciembre", "Fiesta de grado"],
    nodos: [
      P("Salón y comida", "compra", "logistica", [600, 2000], "Evento realizado según el contrato", ["Contrato firmado", "Evento realizado"]),
      P("Fotografía y video", "servicio", "fotografia", [250, 700], "Fotos y video editados entregados", ["Cobertura del evento", "Material editado"]),
      P("Decoración", "compra", "logistica", [150, 500], "Decoración instalada", ["Diseño aprobado", "Instalación"]),
      P("Fondo para imprevistos", "ahorro", undefined, [100, 400], "Monto reservado", [], "alcancia"),
    ],
  },
  viaje: {
    titulos: ["Viaje a ver a mi familia", "Vacaciones en Cartagena", "Visita a mis papás en Caracas"],
    nodos: [
      P("Tiquetes", "ahorro", undefined, [300, 1200], "Monto reservado para los tiquetes", [], "avion"),
      P("Hospedaje", "ahorro", undefined, [200, 800], "Monto reservado para el hospedaje", [], "casa"),
      P("Traducción de documentos para la visa", "servicio", "traduccion", [60, 200], "Documentos traducidos entregados", ["Documentos enviados", "Traducciones entregadas"]),
      P("Gastos del viaje", "ahorro", undefined, [200, 800], "Monto reservado", [], "alcancia"),
    ],
  },
};

const pad = (n: number, w = 3) => String(n).padStart(w, "0");

function sumarDias(base: Date, dias: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + dias);
  return d;
}
function sumarMeses(base: Date, meses: number) {
  const d = new Date(base);
  d.setMonth(d.getMonth() + meses);
  return d;
}
const iso = (d: Date) => d.toISOString();
const belotag = (nombre: string) =>
  "$" +
  nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .split(" ")
    .filter(Boolean)
    .map((p, i) => (i === 0 ? p : p[0]))
    .join("");

export function generarDatos(semilla = 2026, hoy = new Date()): BaseDatos {
  const r = crearAleatorio(semilla);
  const usuarios: Usuario[] = [];
  const contactos: Contacto[] = [];
  const cajitas: Cajita[] = [];
  const nodos: Nodo[] = [];
  const propuestas: Propuesta[] = [];
  const invitaciones: Invitacion[] = [];
  const movimientos: Movimiento[] = [];

  // ---------- Usuarios ----------
  const crearUsuario = (
    nombre: string,
    rol: Rol,
    pais: string,
    ciudad: string,
    habilidades: Habilidad[],
    extra: Partial<Usuario> = {},
  ): Usuario => {
    const base = habilidades.length ? TARIFA_BASE[habilidades[0]] : 0;
    const u: Usuario = {
      id: `usr_${pad(usuarios.length + 1)}`,
      nombre,
      belotag: belotag(nombre),
      pais,
      ciudad,
      rol,
      verificado: r.prob(0.92),
      habilidades,
      tarifaHoraUsd: habilidades.length ? Math.round(base * (0.75 + r.num() * 0.6)) : undefined,
      calificacion: habilidades.length ? redondear(3.8 + r.num() * 1.2) : 0,
      proyectosCompletados: habilidades.length ? r.entero(2, 30) : 0,
      proyectosActivos: habilidades.length ? r.entero(0, 3) : 0,
      saldoUsd: r.monto(80, 2600, 5),
      ingresoMensualUsd: r.monto(700, 3200, 50),
      color: COLORES[usuarios.length % COLORES.length],
      telefono: `+57 3${r.entero(0, 2)}${r.entero(0, 9)} ${r.entero(100, 999)} ${pad(r.entero(0, 9999), 4)}`,
      bio: "",
      fechaAlta: iso(sumarDias(hoy, -r.entero(60, 900))),
      ...extra,
    };
    if (!u.bio) {
      u.bio = habilidades.length
        ? `${rol === "ambos" ? "Proveedor y ahorrador" : "Freelancer"} en ${ciudad}. Cobra en dólares por proyectos con clientes de varios países.`
        : `Ahorrador en ${ciudad}. Recibe ingresos en dólares en su cuenta Belo.`;
    }
    usuarios.push(u);
    return u;
  };

  // Personas de la historia principal (ids fijos: usr_001 a usr_007).
  const ana = crearUsuario("Ana Rodríguez", "ahorrador", "co", "Bogotá", [], {
    verificado: true,
    saldoUsd: 1240,
    ingresoMensualUsd: 1450,
    bio: "Migrante venezolana en Bogotá. Trabaja remoto como asistente virtual, cobra en dólares en Belo y quiere lanzar su tienda online de café y arepas.",
    fechaAlta: iso(sumarMeses(hoy, -14)),
  });
  const laura = crearUsuario("Laura Gómez", "freelancer", "co", "Medellín", ["diseno_marca", "fotografia"], {
    verificado: true, tarifaHoraUsd: 22, calificacion: 4.8, proyectosCompletados: 27, proyectosActivos: 1,
  });
  const mateo = crearUsuario("Mateo Restrepo", "freelancer", "co", "Medellín", ["fotografia", "video"], {
    verificado: true, tarifaHoraUsd: 18, calificacion: 4.6, proyectosCompletados: 19, proyectosActivos: 1,
  });
  const santiago = crearUsuario("Santiago Herrera", "freelancer", "co", "Medellín", ["desarrollo_app", "desarrollo_web"], {
    verificado: true, tarifaHoraUsd: 28, calificacion: 4.9, proyectosCompletados: 31, proyectosActivos: 1,
    bio: "Desarrollador de apps móviles en Medellín. Ha publicado más de 20 apps de comercio para clientes de Colombia y Estados Unidos.",
  });
  const daniela = crearUsuario("Daniela Ríos", "freelancer", "co", "Cali", ["desarrollo_app"], {
    verificado: true, tarifaHoraUsd: 23, calificacion: 4.7, proyectosCompletados: 22, proyectosActivos: 0,
  });
  crearUsuario("Juan Pablo Cano", "freelancer", "co", "Bogotá", ["desarrollo_web", "desarrollo_app"], {
    verificado: true, tarifaHoraUsd: 19, calificacion: 4.4, proyectosCompletados: 12, proyectosActivos: 2,
  });
  crearUsuario("Camila Vargas", "freelancer", "pe", "Lima", ["desarrollo_app"], {
    verificado: true, tarifaHoraUsd: 27, calificacion: 4.8, proyectosCompletados: 18, proyectosActivos: 3,
  });

  for (const nombre of FREELANCERS) {
    const pais = r.prob(0.78) ? "co" : r.uno(["pe", "mx", "ar", "cl", "ec"]);
    const h1 = r.uno(HABILIDADES);
    const habs = r.prob(0.45) ? Array.from(new Set([h1, r.uno(HABILIDADES)])) : [h1];
    crearUsuario(nombre, "freelancer", pais, r.uno(CIUDADES[pais]), habs);
  }
  for (const nombre of AHORRADORES) {
    const pais = r.prob(0.6) ? "co" : r.uno(["pe", "mx", "ar", "cl", "ec"]);
    crearUsuario(nombre, "ahorrador", pais, r.uno(CIUDADES[pais]), []);
  }
  for (const nombre of AMBOS) {
    const pais = r.prob(0.85) ? "co" : r.uno(["pe", "ec"]);
    const habs = Array.from(new Set([r.uno(HABILIDADES_AMBOS), r.uno(HABILIDADES_AMBOS)]));
    crearUsuario(nombre, "ambos", pais, r.uno(CIUDADES[pais]), habs);
  }

  const proveedores = usuarios.filter((u) => u.habilidades.length > 0);
  const duenos = usuarios.filter((u) => u.rol !== "freelancer" && u.id !== ana.id);

  // ---------- Red de contactos ----------
  const existe = new Set<string>();
  const conectar = (a: Usuario, b: Usuario, origen: Contacto["origen"], fuerza: 1 | 2 | 3) => {
    if (a.id === b.id) return;
    for (const [x, y] of [[a, b], [b, a]] as const) {
      const k = `${x.id}>${y.id}`;
      if (existe.has(k)) continue;
      existe.add(k);
      contactos.push({ id: `con_${pad(contactos.length + 1, 4)}`, usuarioId: x.id, contactoId: y.id, origen, fuerza });
    }
  };
  conectar(ana, laura, "proyecto", 3);
  conectar(ana, santiago, "agenda", 2);
  conectar(ana, mateo, "proyecto", 2);
  conectar(laura, daniela, "proyecto", 3);
  const esDev = (u: Usuario) => u.habilidades.some((h) => h === "desarrollo_app" || h === "desarrollo_web");
  for (const otro of r.varios(usuarios.filter((u) => u.id !== ana.id && !esDev(u) && u.id !== laura.id && u.id !== mateo.id), 6)) {
    conectar(ana, otro, r.uno(["agenda", "referido"] as const), r.uno([1, 2] as const));
  }
  for (const u of usuarios) {
    if (u.id === ana.id) continue;
    const candidatos = usuarios.filter((x) => x.id !== ana.id && x.id !== u.id);
    for (const otro of r.varios(candidatos, r.entero(2, 4))) {
      conectar(u, otro, r.uno(["agenda", "proyecto", "referido"] as const), r.uno([1, 2, 3] as const));
    }
  }

  // ---------- Ayudantes de nodos ----------
  const elegirProveedor = (habilidad: Habilidad | undefined, excluir: string) => {
    const exactos = proveedores.filter((u) => u.id !== excluir && (!habilidad || u.habilidades.includes(habilidad)));
    return exactos.length ? r.uno(exactos) : r.uno(proveedores.filter((u) => u.id !== excluir));
  };

  const crearNodo = (cajita: Cajita, datos: Partial<Nodo> & Pick<Nodo, "titulo" | "tipo" | "montoUsd" | "estado">, orden: number, total: number): Nodo => {
    const inicio = new Date(cajita.fechaInicio);
    const fin = new Date(cajita.fechaObjetivo);
    const tramo = (fin.getTime() - inicio.getTime()) / Math.max(1, total);
    const n: Nodo = {
      id: `nod_${pad(nodos.length + 1)}`,
      cajitaId: cajita.id,
      descripcion: "",
      fechaLimite: iso(new Date(inicio.getTime() + tramo * (orden + 1))),
      dependeDe: [],
      condicion: "Entregable aprobado por el dueño de la cajita",
      checklist: [],
      color: cajita.color,
      icono: datos.habilidad ? ICONO_POR_HABILIDAD[datos.habilidad] : datos.tipo === "ahorro" ? "alcancia" : "check",
      historial: [],
      creadoEn: iso(sumarDias(inicio, orden * 5)),
      ...datos,
    };
    if (!n.descripcion) n.descripcion = `${n.titulo} para «${cajita.titulo}».`;
    nodos.push(n);
    return n;
  };

  const marcarChecklist = (n: Nodo, textos: string[]) => {
    const hechos =
      ESTADOS_COMPLETOS.includes(n.estado) ? textos.length
        : n.estado === "entregado" ? (r.prob(0.3) ? textos.length - 1 : textos.length)
        : n.estado === "fondeado" ? Math.floor(textos.length / 2)
        : 0;
    n.checklist = textos.map((t, i) => ({ id: `${n.id}_c${i + 1}`, texto: t, hecho: i < hechos }));
  };

  /** Historial coherente con el estado, y fecha de liberación si aplica. */
  const armarHistorial = (n: Nodo, dueno: Usuario): string | undefined => {
    const t0 = new Date(n.creadoEn);
    const paso = Math.max(1, Math.floor((hoy.getTime() - t0.getTime()) / 86400000 / 6));
    const ev = (k: number, evento: string, actorId?: string) => {
      const f = sumarDias(t0, paso * k);
      n.historial.push({ fecha: iso(f > hoy ? hoy : f), evento, actorId });
      return iso(f > hoy ? hoy : f);
    };
    ev(0, "Nodo creado", dueno.id);
    const orden: EstadoNodo[] = ["vinculado", "fondeado", "entregado", "liberado"];
    if (n.estado === "propuesta_enviada") ev(1, "Propuesta enviada desde la recomendación de la IA de Belo", dueno.id);
    if (n.estado === "invitacion_enviada") ev(1, "Invitación enviada por WhatsApp", dueno.id);
    if (n.tipo === "hito" && n.estado === "cumplido") ev(2, "Hito marcado como cumplido", dueno.id);
    if (n.tipo === "ahorro" && n.estado === "cumplido") ev(2, "Monto reservado en la cajita", dueno.id);
    const idx = orden.indexOf(n.estado);
    if (idx >= 0) {
      ev(1, n.origenVinculo === "whatsapp" ? "Aceptó la invitación de WhatsApp y se vinculó" : "Quien recibe aceptó la propuesta", n.beneficiarioId);
      if (idx >= 1) ev(2, "Monto reservado en la cajita (custodia del aliado)", dueno.id);
      if (idx >= 2) ev(3, "Entregable marcado como hecho", n.beneficiarioId);
      if (idx >= 3) return ev(4, "Pago liberado a quien recibe", dueno.id);
    }
    return undefined;
  };

  const liberados: { nodo: Nodo; dueno: Usuario; fecha: string }[] = [];

  const crearInvitacion = (datos: Omit<Invitacion, "id" | "codigo" | "mensaje">, nodo?: Nodo): Invitacion => {
    const cajita = cajitas.find((c) => c.id === datos.cajitaId)!;
    const invitador = usuarios.find((u) => u.id === datos.invitadorId)!;
    const codigo = `INV${(invitaciones.length + 101).toString(36).toUpperCase()}${r.entero(10, 99)}`;
    const inv: Invitacion = {
      id: `inv_${pad(invitaciones.length + 1)}`,
      codigo,
      mensaje: redactarInvitacion({
        invitador: invitador.nombre,
        nombre: datos.nombre,
        oficio: datos.oficio,
        tono: datos.tono,
        cajita,
        nodo,
        enlace: `https://volti.app/unirse/${codigo}`,
      }),
      ...datos,
    };
    invitaciones.push(inv);
    return inv;
  };

  let externo = 0;
  const siguienteExterno = () => EXTERNOS[externo++ % EXTERNOS.length];

  /** Propuestas, invitaciones y vínculos coherentes con el estado de cada nodo. */
  const vincular = (n: Nodo, cajita: Cajita, dueno: Usuario, origen: OrigenVinculo) => {
    if (n.tipo === "hito" || n.tipo === "ahorro" || n.estado === "por_vincular" || n.estado === "cancelado") return;
    if (n.estado === "propuesta_enviada") {
      const elegidos = new Set<string>();
      for (let k = 0; k < 2; k++) {
        const f = elegirProveedor(n.habilidad, dueno.id);
        if (elegidos.has(f.id)) continue;
        elegidos.add(f.id);
        propuestas.push({
          id: `pro_${pad(propuestas.length + 1)}`, nodoId: n.id, freelancerId: f.id, montoUsd: n.montoUsd,
          mensaje: `Hola, ${f.nombre.split(" ")[0]}. Te propongo «${n.titulo}» por US$ ${n.montoUsd}.`,
          puntaje: r.entero(68, 94), estado: "enviada", creadaEn: n.historial[1]?.fecha ?? n.creadoEn,
        });
      }
      return;
    }
    if (n.estado === "invitacion_enviada") {
      crearInvitacion({
        invitadorId: dueno.id, cajitaId: cajita.id, nodoId: n.id, nombre: siguienteExterno(),
        telefono: `+57 31${r.entero(0, 9)} ${r.entero(100, 999)} ${pad(r.entero(0, 9999), 4)}`,
        oficio: n.habilidad ?? "logistica", tono: r.uno(["cercano", "profesional"] as Tono[]),
        estado: r.uno(["enviada", "abierta"] as const), creadaEn: n.historial[1]?.fecha ?? n.creadoEn,
      }, n);
      return;
    }
    const f = n.beneficiarioId ? usuarios.find((u) => u.id === n.beneficiarioId)! : elegirProveedor(n.habilidad, dueno.id);
    n.beneficiarioId = f.id;
    n.origenVinculo = origen;
    if (origen === "ia" || origen === "contacto") {
      if (r.prob(0.5)) {
        const otro = elegirProveedor(n.habilidad, dueno.id);
        if (otro.id !== f.id)
          propuestas.push({
            id: `pro_${pad(propuestas.length + 1)}`, nodoId: n.id, freelancerId: otro.id, montoUsd: n.montoUsd,
            mensaje: `Te propongo «${n.titulo}».`, puntaje: r.entero(55, 80), estado: "rechazada",
            creadaEn: n.creadoEn, respondidaEn: n.creadoEn,
          });
      }
      propuestas.push({
        id: `pro_${pad(propuestas.length + 1)}`, nodoId: n.id, freelancerId: f.id, montoUsd: n.montoUsd,
        mensaje: origen === "ia"
          ? `Hola, ${f.nombre.split(" ")[0]}. La IA de Belo te recomendó para «${n.titulo}».`
          : `Hola, ${f.nombre.split(" ")[0]}. Te escribo por «${n.titulo}», ¿lo tomas?`,
        puntaje: origen === "ia" ? r.entero(72, 96) : undefined, estado: "aceptada", creadaEn: n.creadoEn, respondidaEn: n.creadoEn,
      });
    }
    if (origen === "whatsapp") {
      crearInvitacion({
        invitadorId: dueno.id, cajitaId: cajita.id, nodoId: n.id, nombre: f.nombre, telefono: f.telefono,
        oficio: n.habilidad ?? f.habilidades[0], tono: r.uno(["cercano", "profesional"] as Tono[]),
        estado: "aceptada", creadaEn: n.creadoEn, aceptadaEn: n.creadoEn, usuarioCreadoId: f.id,
      }, n);
      if (!f.invitadoPor) f.invitadoPor = dueno.id;
    }
  };

  // ---------- Cajitas de Ana (historia de la demo) ----------
  const crearCajita = (dueno: Usuario, datos: Omit<Cajita, "id" | "duenoId" | "custodio" | "creadaEn" | "estado"> & { estado?: Cajita["estado"] }): Cajita => {
    const c: Cajita = {
      id: `caj_${pad(cajitas.length + 1)}`,
      duenoId: dueno.id,
      custodio: CUSTODIO,
      creadaEn: datos.fechaInicio,
      estado: "activa",
      ...datos,
    };
    cajitas.push(c);
    return c;
  };

  const tienda = crearCajita(ana, {
    titulo: "Lanzar mi tienda online de café y arepas",
    categoria: "emprendimiento",
    descripcion: "Vender café de origen colombiano y arepas congeladas por una app propia, con domicilios en Bogotá.",
    metaUsd: 3200,
    fechaInicio: iso(sumarMeses(hoy, -4)),
    fechaObjetivo: iso(sumarMeses(hoy, 8)),
    aporte: { montoUsd: 150, frecuencia: "quincenal", proximaFecha: iso(sumarDias(hoy, 3)), activo: true },
    depositadoUsd: 1860,
    color: "#5B3DF5",
  });
  const especiales: (Partial<Nodo> & Pick<Nodo, "titulo" | "tipo" | "montoUsd" | "estado"> & { textos: string[] })[] = [
    { titulo: "Registro de la empresa", tipo: "hito", montoUsd: 0, estado: "cumplido", icono: "documento", condicion: "Certificado de la Cámara de Comercio cargado", textos: ["Formulario diligenciado", "Certificado descargado"] },
    { titulo: "Diseño de marca", tipo: "servicio", habilidad: "diseno_marca", montoUsd: 350, estado: "liberado", beneficiarioId: laura.id, condicion: "Logo, paleta y manual de marca aprobados", textos: ["Tres propuestas de logo", "Manual de marca en PDF", "Archivos editables"] },
    { titulo: "Desarrollo de la app", tipo: "servicio", habilidad: "desarrollo_app", montoUsd: 1200, estado: "por_vincular", condicion: "App publicada en la tienda con pedidos, pagos de prueba y panel de inventario", descripcion: "App de pedidos para Android y iPhone, con catálogo, carrito, pagos de prueba y panel para el inventario.", textos: ["Prototipo aprobado", "App publicada en la tienda", "Pagos de prueba funcionando", "Entrega del código fuente"] },
    { titulo: "Fotografía de producto", tipo: "servicio", habilidad: "fotografia", montoUsd: 280, estado: "fondeado", beneficiarioId: mateo.id, condicion: "30 fotos editadas en alta resolución", textos: ["Sesión realizada", "Fotos editadas entregadas"] },
    { titulo: "Primer inventario", tipo: "compra", habilidad: "logistica", montoUsd: 600, estado: "por_vincular", condicion: "Mercancía recibida con factura", textos: ["Cotización aprobada", "Mercancía recibida", "Factura cargada"] },
    { titulo: "Campaña de lanzamiento", tipo: "servicio", habilidad: "marketing_digital", montoUsd: 450, estado: "invitacion_enviada", condicion: "Campaña activa con reporte de la primera semana", textos: ["Plan de contenidos aprobado", "Campaña publicada", "Reporte de resultados"] },
    { titulo: "Fondo de emergencia", tipo: "ahorro", montoUsd: 320, estado: "pendiente", icono: "alcancia", condicion: "Monto reservado en la cajita", textos: [] },
  ];
  const nodosTienda = especiales.map(({ textos, ...d }, i) => {
    const n = crearNodo(tienda, d, i, especiales.length);
    marcarChecklist(n, textos);
    return n;
  });
  nodosTienda[2].dependeDe = [nodosTienda[1].id];
  nodosTienda[4].dependeDe = [nodosTienda[0].id];
  nodosTienda[5].dependeDe = [nodosTienda[2].id, nodosTienda[3].id];
  for (const n of nodosTienda) {
    const origen: OrigenVinculo = n.id === nodosTienda[3].id ? "ia" : "contacto";
    if (n.estado !== "invitacion_enviada") vincular(n, tienda, ana, origen);
    const lib = armarHistorial(n, ana);
    if (lib) liberados.push({ nodo: n, dueno: ana, fecha: lib });
  }
  // La invitación de la campaña es la que se muestra en la demo.
  crearInvitacion(
    {
      invitadorId: ana.id, cajitaId: tienda.id, nodoId: nodosTienda[5].id, nombre: "Valeria Patiño",
      telefono: "+57 315 000 0000", oficio: "marketing_digital", tono: "cercano", estado: "abierta",
      creadaEn: iso(sumarDias(hoy, -2)),
    },
    nodosTienda[5],
  );
  externo = 1;

  const ingles = crearCajita(ana, {
    titulo: "Curso de inglés y certificación",
    categoria: "educacion",
    descripcion: "Certificarme en inglés para conseguir clientes en Estados Unidos.",
    metaUsd: 900,
    fechaInicio: iso(sumarMeses(hoy, -2)),
    fechaObjetivo: iso(sumarMeses(hoy, 4)),
    aporte: { montoUsd: 60, frecuencia: "quincenal", proximaFecha: iso(sumarDias(hoy, 6)), activo: true },
    depositadoUsd: 380,
    color: "#0F9F74",
  });
  const tutor = elegirProveedor("tutoria", ana.id);
  const especialesIngles: (Partial<Nodo> & Pick<Nodo, "titulo" | "tipo" | "montoUsd" | "estado"> & { textos: string[] })[] = [
    { titulo: "Elegir el programa", tipo: "hito", montoUsd: 0, estado: "cumplido", icono: "check", condicion: "Programa elegido y cupo confirmado", textos: ["Comparar tres opciones", "Cupo confirmado"] },
    { titulo: "Tutor de conversación", tipo: "servicio", habilidad: "tutoria", montoUsd: 220, estado: "fondeado", beneficiarioId: tutor.id, condicion: "Doce sesiones dictadas", textos: ["Plan de estudio", "Doce sesiones", "Evaluación final"] },
    { titulo: "Examen de certificación", tipo: "ahorro", montoUsd: 160, estado: "cumplido", icono: "alcancia", condicion: "Monto reservado para el examen", textos: [] },
    { titulo: "Matrícula del curso", tipo: "ahorro", montoUsd: 520, estado: "pendiente", icono: "libro", condicion: "Monto reservado para la matrícula", textos: [] },
  ];
  especialesIngles.forEach(({ textos, ...d }, i) => {
    const n = crearNodo(ingles, d, i, especialesIngles.length);
    marcarChecklist(n, textos);
    vincular(n, ingles, ana, "ia");
    armarHistorial(n, ana);
  });

  const apto = crearCajita(ana, {
    titulo: "Cuota inicial de mi apartamento",
    categoria: "vivienda",
    descripcion: "Juntar la cuota inicial y los trámites para comprar un apartamento en Bogotá.",
    metaUsd: 9000,
    fechaInicio: iso(sumarMeses(hoy, -6)),
    fechaObjetivo: iso(sumarMeses(hoy, 30)),
    aporte: { montoUsd: 200, frecuencia: "mensual", proximaFecha: iso(sumarDias(hoy, 12)), activo: true },
    depositadoUsd: 1250,
    color: "#E0679A",
  });
  const especialesApto: (Partial<Nodo> & Pick<Nodo, "titulo" | "tipo" | "montoUsd" | "estado"> & { textos: string[] })[] = [
    { titulo: "Estudio de títulos", tipo: "servicio", habilidad: "legal", montoUsd: 350, estado: "por_vincular", condicion: "Concepto jurídico entregado", textos: ["Documentos revisados", "Concepto entregado"] },
    { titulo: "Cuota inicial", tipo: "ahorro", montoUsd: 8000, estado: "pendiente", icono: "casa", condicion: "Monto reservado para la cuota inicial", textos: [] },
    { titulo: "Escrituración", tipo: "servicio", habilidad: "legal", montoUsd: 650, estado: "por_vincular", condicion: "Escritura firmada y registrada", textos: ["Firma en notaría", "Registro"] },
  ];
  const nodosApto = especialesApto.map(({ textos, ...d }, i) => {
    const n = crearNodo(apto, d, i, especialesApto.length);
    marcarChecklist(n, textos);
    armarHistorial(n, ana);
    return n;
  });
  nodosApto[2].dependeDe = [nodosApto[1].id];

  // ---------- Cajitas generadas para el resto ----------
  const categorias = Object.keys(PLANTILLAS) as Categoria[];
  const titulosUsados = new Set<string>();
  for (let i = 0; i < 49; i++) {
    const dueno = duenos[i % duenos.length];
    const categoria = categorias[(i + r.entero(0, 5)) % categorias.length];
    const plantilla = PLANTILLAS[categoria];
    let titulo = r.uno(plantilla.titulos);
    if (titulosUsados.has(titulo)) titulo = `${titulo} (${dueno.nombre.split(" ")[0]})`;
    titulosUsados.add(titulo);
    const mesesAtras = r.entero(1, 10);
    const duracion = r.uno([4, 6, 10, 14, 20, 30, 36]);
    const elegidas = plantilla.nodos.filter((_, k) => k === 0 || r.prob(0.75));
    const montos = elegidas.map((p) => (p.monto[1] === 0 ? 0 : r.monto(p.monto[0], p.monto[1], 10)));
    const meta = montos.reduce((a, b) => a + b, 0);
    const completa = i % 11 === 4;
    const depositado = completa ? meta : Math.round((meta * (0.12 + r.num() * 0.8)) / 10) * 10;
    const frecuencia = r.uno(["semanal", "quincenal", "mensual"] as Frecuencia[]);
    const c = crearCajita(dueno, {
      titulo,
      categoria,
      descripcion: `${titulo}: cada nodo es un paso para lograrlo.`,
      metaUsd: meta,
      fechaInicio: iso(sumarMeses(hoy, -mesesAtras)),
      fechaObjetivo: iso(sumarMeses(hoy, duracion - mesesAtras)),
      aporte: {
        montoUsd: r.monto(frecuencia === "semanal" ? 20 : 40, frecuencia === "mensual" ? 400 : 150, 5),
        frecuencia,
        proximaFecha: iso(sumarDias(hoy, r.entero(1, 25))),
        activo: !completa && r.prob(0.9),
      },
      depositadoUsd: depositado,
      color: COLORES[(i + 3) % COLORES.length],
      estado: completa ? "cumplida" : r.prob(0.08) ? "pausada" : "activa",
    });
    let presupuesto = depositado;
    const creados: Nodo[] = [];
    elegidas.forEach((p, k) => {
      const frac = k / elegidas.length;
      const monto = montos[k];
      let estado: EstadoNodo;
      if (completa) estado = p.tipo === "hito" || p.tipo === "ahorro" ? "cumplido" : "liberado";
      else if (p.tipo === "hito") estado = r.prob(0.85 - frac) ? "cumplido" : "pendiente";
      else if (p.tipo === "ahorro") {
        if (presupuesto >= monto && r.prob(0.55)) {
          estado = "cumplido";
          presupuesto -= monto;
        } else estado = "pendiente";
      } else if (presupuesto >= monto && r.prob(0.8)) {
        estado = frac < 0.5 ? r.uno(["liberado", "liberado", "liberado", "entregado", "fondeado"] as EstadoNodo[]) : r.uno(["fondeado", "fondeado", "entregado", "liberado"] as EstadoNodo[]);
        presupuesto -= monto;
      } else estado = r.uno(["vinculado", "vinculado", "propuesta_enviada", "invitacion_enviada", "por_vincular", "por_vincular"] as EstadoNodo[]);
      if (completa) presupuesto -= monto;
      const n = crearNodo(c, { titulo: p.titulo, tipo: p.tipo, habilidad: p.habilidad, montoUsd: monto, estado, condicion: p.condicion, icono: p.icono }, k, elegidas.length);
      marcarChecklist(n, p.checklist);
      // Dependencias: un nodo liberado o cumplido solo puede depender de nodos completos.
      if (k > 0 && r.prob(0.4)) {
        const posibles = creados.filter((d) => !["liberado", "cumplido"].includes(estado) || ESTADOS_COMPLETOS.includes(d.estado));
        if (posibles.length) n.dependeDe = [r.uno(posibles).id];
      }
      creados.push(n);
      vincular(n, c, dueno, r.uno(["ia", "ia", "contacto", "whatsapp"] as OrigenVinculo[]));
      const lib = armarHistorial(n, dueno);
      if (lib) liberados.push({ nodo: n, dueno, fecha: lib });
    });
  }

  // ---------- Invitaciones a la red sin nodo (referidos) ----------
  const invitados = usuarios.filter((u) => !u.invitadoPor && u.id !== ana.id).slice(-14);
  invitados.forEach((u, k) => {
    const invitador = k < 2 ? ana : r.uno(usuarios.filter((x) => x.id !== u.id && x.rol !== "freelancer"));
    const cajita = cajitas.find((c) => c.duenoId === invitador.id) ?? cajitas[0];
    u.invitadoPor = invitador.id;
    u.fechaAlta = iso(sumarDias(hoy, -r.entero(10, 200)));
    crearInvitacion({
      invitadorId: invitador.id, cajitaId: cajita.id, nombre: u.nombre, telefono: u.telefono,
      oficio: u.habilidades[0] ?? "logistica", tono: r.uno(["cercano", "profesional"] as Tono[]),
      estado: "aceptada", creadaEn: u.fechaAlta, aceptadaEn: u.fechaAlta, usuarioCreadoId: u.id,
    });
  });
  while (invitaciones.length < 60) {
    const invitador = r.uno(usuarios.filter((u) => u.rol !== "freelancer"));
    const cajita = cajitas.find((c) => c.duenoId === invitador.id) ?? cajitas[0];
    crearInvitacion({
      invitadorId: invitador.id, cajitaId: cajita.id, nombre: siguienteExterno(),
      telefono: `+57 31${r.entero(0, 9)} ${r.entero(100, 999)} ${pad(r.entero(0, 9999), 4)}`,
      oficio: r.uno(HABILIDADES), tono: r.uno(["cercano", "profesional"] as Tono[]),
      estado: r.uno(["enviada", "abierta", "vencida", "vencida"] as const), creadaEn: iso(sumarDias(hoy, -r.entero(1, 120))),
    });
  }

  // ---------- Movimientos ----------
  const mov = (m: Omit<Movimiento, "id">) => movimientos.push({ id: `mov_${pad(movimientos.length + 1, 4)}`, ...m });
  for (const u of usuarios) {
    for (let k = 1; k <= 6; k++) {
      const fecha = sumarDias(sumarMeses(hoy, -k), r.entero(0, 4));
      if (new Date(u.fechaAlta) > fecha) continue;
      mov({
        usuarioId: u.id, tipo: "ingreso", montoUsd: r.monto(u.ingresoMensualUsd * 0.85, u.ingresoMensualUsd * 1.15, 5),
        fecha: iso(fecha),
        descripcion: u.habilidades.length ? r.uno(["Pago de cliente del exterior", "Retainer mensual en USD", "Pago por proyecto"]) : r.uno(["Pago de nómina remota", "Ingreso mensual en USD", "Pago de cliente en Estados Unidos"]),
      });
    }
  }
  for (const c of cajitas) {
    const inicio = new Date(c.fechaInicio);
    const meses = Math.max(1, Math.min(12, Math.round((hoy.getTime() - inicio.getTime()) / (30 * 86400000))));
    let restante = c.depositadoUsd;
    for (let k = 0; k < meses && restante > 0; k++) {
      const monto = k === meses - 1 ? restante : Math.round(c.depositadoUsd / meses / 5) * 5;
      if (monto <= 0) continue;
      restante = redondear(restante - monto);
      mov({ usuarioId: c.duenoId, tipo: "aporte", montoUsd: -monto, fecha: iso(sumarDias(sumarMeses(inicio, k), 3)), descripcion: `Aporte a «${c.titulo}»`, cajitaId: c.id });
    }
  }
  for (const { nodo, dueno, fecha } of liberados) {
    const { comisionUsd } = calcularComision(nodo.montoUsd);
    const cajita = cajitas.find((c) => c.id === nodo.cajitaId)!;
    mov({ usuarioId: dueno.id, tipo: "liberacion", montoUsd: -nodo.montoUsd, fecha, descripcion: `Pago liberado: ${nodo.titulo}`, cajitaId: cajita.id, nodoId: nodo.id, contraparteId: nodo.beneficiarioId });
    mov({ usuarioId: dueno.id, tipo: "comision", montoUsd: -comisionUsd, fecha, descripcion: `Comisión de Belo (1,5%) · ${nodo.titulo}`, cajitaId: cajita.id, nodoId: nodo.id });
    mov({ usuarioId: nodo.beneficiarioId!, tipo: "recibido", montoUsd: nodo.montoUsd, fecha, descripcion: `Pago recibido: ${nodo.titulo} («${cajita.titulo}»)`, cajitaId: cajita.id, nodoId: nodo.id, contraparteId: dueno.id });
  }
  // Cajitas sociales con líder, seguridad y Project Pool (generador propio, misma semilla).
  const social = generarSocial(semilla, hoy, usuarios, movimientos);
  movimientos.sort((a, b) => b.fecha.localeCompare(a.fecha));

  return {
    meta: { version: 1, semilla, generadoEn: iso(hoy) },
    usuarios,
    contactos,
    cajitas,
    nodos,
    propuestas,
    invitaciones,
    movimientos,
    ...social,
  };
}
