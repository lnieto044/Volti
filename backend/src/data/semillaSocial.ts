// Datos de las cajitas sociales con líder, la seguridad y Project Pool.
// Usa su propio generador con semilla para no cambiar los datos de las cajitas con intención.
import { redondear } from "../domain/reglas";
import { PAISES, aLocal, calcularGrupo, monedaDe, reputacionMiembro, sortearTurnos, vencimiento } from "../domain/social";
import { ALIADO_POR_DEFECTO, COMISION_POOL_PCT, comisionHito, repartirHito, sumarDiasHabiles } from "../domain/pool";
import type {
  AjustesSeguridad,
  Alerta,
  Cuota,
  Dispositivo,
  Entrega,
  Grupo,
  Habilidad,
  Hito,
  IntegrantePool,
  Miembro,
  Movimiento,
  Pool,
  Usuario,
  Verificacion,
} from "../domain/types";
import { crearAleatorio } from "./aleatorio";

const pad = (n: number, w = 3) => String(n).padStart(w, "0");
const iso = (d: Date) => d.toISOString();
const dias = (base: Date, n: number) => new Date(base.getTime() + n * 86400000);
const meses = (base: Date, n: number) => {
  const d = new Date(base);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d;
};

const PREFIJO: Record<string, string> = { pe: "51", bo: "591", cl: "56", co: "57", mx: "52", ar: "54", es: "34", us: "1", ec: "593", ve: "58" };

const CIUDAD: Record<string, string[]> = {
  pe: ["Lima", "Arequipa", "Cusco", "Trujillo"],
  bo: ["La Paz", "Santa Cruz", "Cochabamba"],
  cl: ["Santiago", "Valparaíso", "Concepción"],
  co: ["Bogotá", "Medellín", "Cali", "Barranquilla"],
  mx: ["Ciudad de México", "Guadalajara", "Monterrey"],
  ar: ["Buenos Aires", "Córdoba", "Rosario"],
};

const NOMBRES_GRUPO = [
  "Diseñadores LATAM", "Devs del Pacífico", "Natillera Creativa", "Tanda Remota", "Pasanaku Digital", "Vaquita Freelance",
  "Junta de Traductores", "Pozo Audiovisual", "Ahorro Contadores", "Cadena Andina", "Junta Marketing Sur", "Fotógrafos Unidos",
  "Natillera del Barrio", "Tanda de Mamás Remotas", "Junta Profe Online", "Pozo Nómada", "Vaca de Diciembre", "Junta Emprende",
  "Ahorro Equipo Nuevo", "Cundina Creativa", "Junta Bilingüe", "Natillera Cafetera", "Pozo Cordillera", "Tanda Norte",
  "Junta Primavera", "Cadena Solidaria", "Vaquita del Sur", "Pasanaku Andino", "Junta Código Abierto", "Natillera Paisa",
  "Junta Bienestar", "Pozo de Viaje", "Tanda Estudio", "Junta Herramientas", "Natillera Costeña", "Junta Lima Norte",
  "Vaquita Porteña", "Pozo Valparaíso", "Tanda Tapatía", "Pasanaku Paceño", "Junta Arequipeña", "Natillera Caleña",
  "Cadena de Diseño", "Junta Remota 2", "Ahorro Video",
];
const METAS = ["Equipo de trabajo", "Fondo de emergencia", "Equipo de trabajo o fondo de emergencia", "Estudios", "Viaje", "Vivienda"];

const EMPRESAS: [string, string][] = [
  ["Tostadora Andina S.A.S.", "Bogotá"],
  ["Cafés de Origen S.A.S.", "Medellín"],
  ["Logística Caribe S.A.S.", "Barranquilla"],
  ["Clínica Dental Sonríe", "Cali"],
  ["Editorial Montaña", "Bogotá"],
  ["Moda Pacífico S.A.S.", "Cali"],
  ["AgroAndes Cooperativa", "Bucaramanga"],
];

const PROYECTOS = [
  "Tienda online", "App de reservas", "Rediseño de marca", "Campaña de lanzamiento", "Sitio web corporativo", "Catálogo con fotos",
  "Video institucional", "App de domicilios", "Plataforma de cursos", "Sistema de inventario", "Landing de preventa", "Manual de marca",
];

const ROL_POR_HABILIDAD: Partial<Record<Habilidad, string>> = {
  desarrollo_app: "Desarrollo",
  desarrollo_web: "Desarrollo",
  diseno_marca: "Diseño",
  fotografia: "Contenido",
  video: "Contenido",
  marketing_digital: "Marketing",
  traduccion: "Contenido",
};

export interface DatosSociales {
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

export function generarSocial(semilla: number, hoy: Date, usuarios: Usuario[], movimientos: Movimiento[]): DatosSociales {
  const r = crearAleatorio(semilla + 7);
  const grupos: Grupo[] = [];
  const miembros: Miembro[] = [];
  const cuotas: Cuota[] = [];
  const entregas: Entrega[] = [];
  const alertas: Alerta[] = [];
  const dispositivos: Dispositivo[] = [];
  const verificaciones: Verificacion[] = [];
  const pools: Pool[] = [];
  const integrantes: IntegrantePool[] = [];
  const hitos: Hito[] = [];

  let siguienteMov = movimientos.reduce((m, x) => Math.max(m, Number(x.id.split("_")[1]) || 0), 0);
  const mov = (m: Omit<Movimiento, "id">) => movimientos.push({ id: `mov_${pad(++siguienteMov, 4)}`, ...m });

  const ajustes = (extra: Partial<AjustesSeguridad> = {}): AjustesSeguridad => ({
    passkey: r.prob(0.7),
    biometria: r.prob(0.85),
    cuarentena: r.prob(0.8),
    antiphishing: r.prob(0.5),
    modoViaje: r.prob(0.08),
    limiteUsd: r.uno([300, 500, 500, 800, 1000]),
    ...extra,
  });

  // Ajustes para quienes ya existen: disponibilidad para proyectos y seguridad.
  for (const u of usuarios) {
    if (u.habilidades.length) u.disponibleProyectos = Number(u.id.split("_")[1]) <= 7 ? true : r.prob(0.93);
    u.seguridad = ajustes();
    u.atrasos = r.prob(0.06) ? 1 : 0;
  }

  // ---------- Personas de la historia de las cajitas sociales ----------
  const crear = (id: string, nombre: string, belotag: string, pais: string, ciudad: string, rol: Usuario["rol"], habilidades: Habilidad[], color: string, extra: Partial<Usuario> = {}): Usuario => {
    const u: Usuario = {
      id,
      nombre,
      belotag,
      pais,
      ciudad,
      rol,
      verificado: true,
      habilidades,
      tarifaHoraUsd: habilidades.length ? r.entero(14, 30) : undefined,
      calificacion: habilidades.length ? redondear(4.3 + r.num() * 0.6) : 0,
      proyectosCompletados: habilidades.length ? r.entero(5, 30) : 0,
      proyectosActivos: habilidades.length ? r.entero(0, 2) : 0,
      saldoUsd: r.monto(150, 1400, 5),
      ingresoMensualUsd: r.monto(800, 2200, 50),
      color,
      telefono: `+${PREFIJO[pais] ?? "57"} ${r.entero(300, 999)} ${r.entero(100, 999)} ${pad(r.entero(0, 999), 3)}`,
      bio: "",
      fechaAlta: iso(dias(hoy, -r.entero(200, 800))),
      disponibleProyectos: habilidades.length > 0,
      seguridad: ajustes(),
      atrasos: 0,
      ...extra,
    };
    if (!u.bio) u.bio = rol === "empresa" ? `Empresa en ${ciudad}. Contrata equipos de freelancers por proyecto.` : `Freelancer en ${ciudad}. Cobra en dólares con Belo.`;
    usuarios.push(u);
    return u;
  };

  const lucia = crear("usr_201", "Lucía Quispe", "$luciaq", "pe", "Arequipa", "freelancer", ["diseno_marca"], "#7C3AED", {
    saldoUsd: 1240,
    ingresoMensualUsd: 1600,
    bio: "Diseñadora freelance en Arequipa. Cobra en dólares con Belo y ahorra en la cajita «Freelancers del Sur».",
    seguridad: { passkey: true, biometria: true, cuarentena: true, antiphishing: true, modoViaje: false, limiteUsd: 500 },
    fechaAlta: iso(meses(hoy, -20)),
  });
  const carmen = crear("usr_202", "Carmen Huamán", "$carmenh", "pe", "Lima", "ambos", ["contabilidad"], "#5B3DF5", {
    liderDesde: iso(meses(hoy, -25)),
    bio: "Contadora en Lima. Arma cajitas de freelancers desde hace 2 años y responde por cada grupo.",
    fechaAlta: iso(meses(hoy, -40)),
  });
  const julio = crear("usr_203", "Julio Mamani", "$juliom", "bo", "La Paz", "freelancer", ["traduccion"], "#16A34A");
  const anaT = crear("usr_204", "Ana Torres", "$anat", "cl", "Santiago", "freelancer", ["video"], "#2F7BFF");
  const pedro = crear("usr_205", "Pedro Salas", "$pedros", "pe", "Cusco", "freelancer", ["fotografia"], "#F08A24", { atrasos: 1 });
  const valeria = crear("usr_206", "Valeria Ramírez", "$valeriar", "co", "Barranquilla", "freelancer", ["video"], "#E0679A");
  const sofia = crear("usr_207", "Sofía Vega", "$sofiav", "mx", "Guadalajara", "freelancer", ["tutoria"], "#C2410C");
  const martin = crear("usr_208", "Martín Giménez", "$marting", "ar", "Córdoba", "freelancer", ["desarrollo_web"], "#0891B2");
  const mateoQ = crear("usr_209", "Mateo Quispe", "$mateoq", "es", "Madrid", "ahorrador", [], "#DB2777", { bio: "Hijo de Rosa y hermano de Lucía. Vive en Madrid y cobra en euros." });
  const elena = crear("usr_210", "Elena Quispe", "$elenaq", "cl", "Santiago", "ahorrador", [], "#0EA5E9");
  const diego = crear("usr_211", "Diego Quispe", "$diegoq", "us", "Nueva Jersey", "ahorrador", [], "#CA8A04");
  const empresas = EMPRESAS.map(([nombre, ciudad], i) =>
    crear(`usr_${212 + i}`, nombre, "$" + nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "").slice(0, 14), "co", ciudad, "empresa", [], "#14122B", {
      saldoUsd: r.monto(4000, 20000, 50),
      ingresoMensualUsd: r.monto(8000, 30000, 100),
    }),
  );
  const tostadora = empresas[0];

  // ---------- Ayudantes de cajitas sociales ----------
  const nuevoGrupo = (g: Omit<Grupo, "id" | "codigo" | "devueltoReservaUsd" | "reclamos" | "rendimientoPct"> & Partial<Grupo>): Grupo => {
    const grupo: Grupo = {
      id: `grp_${pad(grupos.length + 1)}`,
      codigo: g.codigo ?? `VQ${pad(grupos.length + 1)}${"ABCDEFGHJKMNPQRSTUVWXYZ"[r.entero(0, 22)]}${r.entero(10, 99)}`,
      devueltoReservaUsd: 0,
      reclamos: 0,
      rendimientoPct: 4,
      ...g,
    };
    grupos.push(grupo);
    return grupo;
  };
  const sumar = (g: Grupo, u: Usuario, turno: number, unidoEn: Date) =>
    miembros.push({ id: `mie_${pad(miembros.length + 1, 4)}`, grupoId: g.id, usuarioId: u.id, turno, unidoEn: iso(unidoEn), estado: "activo", moneda: monedaDe(u.pais) });
  const cuota = (g: Grupo, u: Usuario, periodo: number, estado: Cuota["estado"], extra: Partial<Cuota> = {}) => {
    const c = calcularGrupo(g.personas, g.cuotaUsd, g.reservaPct);
    const vence = vencimiento(g.inicio!, periodo, g.frecuencia, g.diaCuota);
    const pagada = ["pagada", "regularizada"].includes(estado);
    cuotas.push({
      id: `cuo_${pad(cuotas.length + 1, 4)}`,
      grupoId: g.id,
      usuarioId: u.id,
      periodo,
      montoUsd: g.cuotaUsd,
      reservaUsd: c.reservaPorTurnoUsd,
      vence,
      estado,
      pagadaEn: pagada ? iso(dias(new Date(vence), -r.entero(0, 3))) : undefined,
      moneda: monedaDe(u.pais),
      montoLocal: pagada ? aLocal(c.pagoPorTurnoUsd, u.pais) : 0,
      aTiempo: pagada,
      ...extra,
    });
  };
  const entregar = (g: Grupo, u: Usuario, periodo: number, descuentoUsd = 0) => {
    const fecha = dias(new Date(vencimiento(g.inicio!, periodo, g.frecuencia, g.diaCuota)), 4);
    entregas.push({ id: `ent_${pad(entregas.length + 1)}`, grupoId: g.id, periodo, usuarioId: u.id, montoUsd: redondear(g.cuotaUsd * g.personas - descuentoUsd), descuentoUsd, fecha: iso(fecha) });
    return fecha;
  };

  // ---------- «Freelancers del Sur» (núcleo del demo) ----------
  const inicioFds = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 2, 1, 12));
  const fds = nuevoGrupo({
    nombre: "Freelancers del Sur",
    tipo: "freelancers",
    liderId: carmen.id,
    meta: "Equipo de trabajo o fondo de emergencia",
    cuotaUsd: 50,
    reservaPct: 10,
    frecuencia: "mensual",
    personas: 8,
    estado: "activa",
    turnoActual: 3,
    diaCuota: 5,
    inicio: iso(inicioFds),
    codigo: "SUR8X50",
    creadoEn: iso(dias(inicioFds, -20)),
  });
  const ordenFds = [julio, anaT, lucia, pedro, valeria, sofia, martin, carmen];
  ordenFds.forEach((u, i) => sumar(fds, u, i + 1, dias(inicioFds, -r.entero(8, 18))));
  for (let p = 1; p <= 3; p++) {
    for (const u of ordenFds) {
      if (p === 3 && u.id === pedro.id) cuota(fds, u, p, "cubierta_reserva", { cubiertaReservaUsd: 50 });
      else cuota(fds, u, p, "pagada");
    }
  }
  [julio, anaT, lucia].forEach((u, i) => entregar(fds, u, i + 1));
  // Movimientos de Lucía y del grupo
  const venceP3 = new Date(vencimiento(fds.inicio!, 3, "mensual", 5));
  mov({ usuarioId: lucia.id, tipo: "ingreso", montoUsd: 500, fecha: iso(dias(venceP3, -2)), descripcion: "Cobro de Estudio Norte · cuenta virtual en USD de Belo" });
  for (let p = 1; p <= 3; p++) {
    for (const u of ordenFds) {
      const q = cuotas.find((x) => x.grupoId === fds.id && x.periodo === p && x.usuarioId === u.id)!;
      if (q.estado !== "pagada") continue;
      mov({ usuarioId: u.id, tipo: "cuota", montoUsd: -55, fecha: q.pagadaEn!, descripcion: `Cuota ${p} de «Freelancers del Sur» (pagada en ${q.moneda})`, grupoId: fds.id });
    }
  }
  entregas.filter((e) => e.grupoId === fds.id).forEach((e) =>
    mov({ usuarioId: e.usuarioId, tipo: "pozo", montoUsd: e.montoUsd, fecha: e.fecha, descripcion: `Pozo del turno ${e.periodo} · 8 cuotas de US$ 50`, grupoId: fds.id }),
  );

  // ---------- Cajitas que cerró Carmen ----------
  const peruanos = usuarios.filter((u) => ["pe", "bo", "cl"].includes(u.pais) && u.rol !== "empresa" && ![carmen.id, lucia.id].includes(u.id));
  const otrosLatam = usuarios.filter((u) => u.rol !== "empresa" && u.id !== carmen.id && u.id !== "usr_001");
  const cerradasCarmen: [string, number, number, number, number, Grupo["resultado"], number][] = [
    // nombre, personas, cuota, meses atrás del cierre, atrasos, resultado, cuotas a destiempo
    ["Junta del puesto 12", 6, 30, 20, 0, "sin_mora", 2],
    ["Ahorro escolar", 8, 40, 15, 0, "sin_mora", 2],
    ["Mercado San Camilo I", 10, 25, 11, 1, "atraso_cubierto", 3],
    ["Fiestas patrias", 5, 50, 5, 0, "sin_mora", 0],
    ["Familia Huamán", 7, 60, 2, 0, "sin_mora", 1],
  ];
  for (const [nombre, n, c, atras, atrasos, resultado, tarde] of cerradasCarmen) {
    const cierre = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - atras, 20, 12));
    const inicio = meses(cierre, -n);
    const g = nuevoGrupo({
      nombre, tipo: nombre.startsWith("Familia") ? "familia" : "freelancers", liderId: carmen.id, meta: r.uno(METAS),
      cuotaUsd: c, reservaPct: 10, frecuencia: "mensual", personas: n, estado: "cerrada", turnoActual: n, diaCuota: 5,
      inicio: iso(inicio), creadoEn: iso(dias(inicio, -15)), cerradoEn: iso(cierre), resultado,
      resumenCierre: { cuotas: n * n, aTiempo: n * n - tarde, atrasos, reservaDevueltaUsd: redondear(c * 0.1 * n) },
    });
    const otros = r.varios(peruanos.length >= n ? peruanos : otrosLatam, n - 1);
    otros.forEach((u, i) => sumar(g, u, i + 1, dias(inicio, -10)));
    sumar(g, carmen, n, dias(inicio, -15));
  }

  // ---------- «Familia Quispe» (segundo caso de uso: invitando, falta Rosa) ----------
  const inicioFam = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, 1, 12));
  const fam = nuevoGrupo({
    nombre: "Familia Quispe",
    tipo: "familia",
    liderId: lucia.id,
    meta: "Gastos de la familia y fondo de emergencia",
    cuotaUsd: 20,
    reservaPct: 10,
    frecuencia: "mensual",
    personas: 5,
    estado: "invitando",
    turnoActual: 0,
    diaCuota: 10,
    inicio: iso(inicioFam),
    codigo: "QUISPE5",
    creadoEn: iso(dias(hoy, -3)),
  });
  [lucia, mateoQ, elena, diego].forEach((u) => sumar(fam, u, 0, dias(hoy, -r.entero(1, 3))));

  // ---------- Cajitas generadas ----------
  const historia = new Set(["usr_001", ...Array.from({ length: 11 }, (_, i) => `usr_${201 + i}`)]);
  const elegibles = usuarios.filter((u) => u.rol !== "empresa" && u.verificado && !historia.has(u.id));
  const ana = usuarios.find((u) => u.id === "usr_001")!;
  for (let i = 0; i < NOMBRES_GRUPO.length; i++) {
    const nombre = NOMBRES_GRUPO[i];
    const n = r.entero(5, 12);
    const esDeAna = i === 17; // «Junta Emprende»: Ana también ahorra en grupo
    const estado: Grupo["estado"] = esDeAna ? "activa" : r.uno(["activa", "activa", "activa", "activa", "cerrada", "cerrada", "invitando"]);
    const cuotaUsd = esDeAna ? 50 : r.uno([20, 25, 30, 40, 50, 50, 60, 80, 100]);
    const pct = esDeAna ? 10 : r.uno([10, 10, 10, 5, 15]);
    const turno = estado === "activa" ? (esDeAna ? 3 : r.entero(1, n - 1)) : estado === "cerrada" ? n : 0;
    const inicio = estado === "activa"
      ? new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - (turno - 1), 1, 12))
      : estado === "cerrada"
        ? new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - n - r.entero(1, 14), 1, 12))
        : new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, 1, 12));
    const lider = esDeAna ? usuarios.find((u) => u.id === "usr_002")! : r.uno(elegibles);
    if (esDeAna) elegibles.splice(elegibles.indexOf(lider), 1);
    if (!lider.liderDesde) lider.liderDesde = iso(dias(inicio, -r.entero(30, 500)));
    const g = nuevoGrupo({
      nombre: esDeAna ? "Junta Emprende" : nombre,
      tipo: /Famil|Mamás|Barrio/.test(nombre) ? "familia" : "freelancers",
      liderId: lider.id,
      meta: esDeAna ? "Equipo de trabajo o fondo de emergencia" : r.uno(METAS),
      cuotaUsd, reservaPct: pct, frecuencia: "mensual", personas: esDeAna ? 8 : n, estado, turnoActual: turno, diaCuota: r.uno([1, 5, 10, 15]),
      inicio: iso(inicio), creadoEn: iso(dias(inicio, -r.entero(10, 30))),
      cerradoEn: estado === "cerrada" ? iso(meses(inicio, n)) : undefined,
    });
    const personas = g.personas;
    const resto = r.varios(elegibles.filter((u) => u.id !== lider.id && u.id !== ana.id), esDeAna ? personas - 2 : personas - 1);
    const todos = esDeAna ? [...resto, ana, lider] : [...resto, lider];
    const cupos = estado === "invitando" ? r.entero(2, personas - 1) : personas;
    const presentes = todos.slice(todos.length - cupos);
    if (estado === "invitando") {
      presentes.forEach((u) => sumar(g, u, 0, dias(hoy, -r.entero(1, 10))));
      continue;
    }
    const orden = sortearTurnos(presentes.map((u) => ({ usuarioId: u.id, reputacion: reputacionMiembro(u) })), lider.id, r.num);
    if (esDeAna) {
      // Ana tiene el turno 6: se corre el resto sin tocar a la líder (al final).
      const fila = [...presentes].filter((u) => u.id !== lider.id && u.id !== ana.id).sort((a, b) => orden.get(a.id)! - orden.get(b.id)!);
      fila.splice(5, 0, ana);
      fila.forEach((u, i) => orden.set(u.id, i + 1));
    }
    presentes.forEach((u) => sumar(g, u, orden.get(u.id) ?? 1, dias(inicio, -r.entero(5, 20))));
    if (estado === "cerrada") {
      const tarde = r.entero(0, 3);
      const atrasos = r.prob(0.2) ? 1 : 0;
      g.resultado = atrasos ? "atraso_cubierto" : "sin_mora";
      g.resumenCierre = { cuotas: personas * personas, aTiempo: personas * personas - tarde, atrasos, reservaDevueltaUsd: redondear(cuotaUsd * (pct / 100) * personas) };
      continue;
    }
    // Activa: cuotas de los períodos vencidos y pozos entregados
    const porTurno = [...presentes].sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
    for (let p = 1; p <= turno; p++) {
      for (const u of presentes) {
        const vence = new Date(vencimiento(g.inicio!, p, g.frecuencia, g.diaCuota));
        if (vence > hoy) cuota(g, u, p, "pendiente");
        else if (!esDeAna && r.prob(0.03)) cuota(g, u, p, "cubierta_reserva", { cubiertaReservaUsd: cuotaUsd });
        else cuota(g, u, p, "pagada", { aTiempo: r.prob(0.95) });
      }
      const vence = new Date(vencimiento(g.inicio!, p, g.frecuencia, g.diaCuota));
      if (dias(vence, 4) <= hoy) entregar(g, porTurno[p - 1], p);
    }
  }
  // Vista 10: a Ana le llega el cobro de Atlas Studio (España) en su cuenta virtual en USD.
  mov({ usuarioId: ana.id, tipo: "ingreso", montoUsd: 1200, fecha: iso(new Date(hoy.getTime() - 2 * 60000)), descripcion: "Cobro de Atlas Studio (España) · cuenta virtual USD" });

  // Movimientos de Ana en su junta (para que su historial muestre las cuotas)
  const juntaAna = grupos.find((g) => g.nombre === "Junta Emprende")!;
  for (const q of cuotas.filter((x) => x.grupoId === juntaAna.id && x.usuarioId === ana.id && x.estado === "pagada")) {
    mov({ usuarioId: ana.id, tipo: "cuota", montoUsd: -redondear(q.montoUsd + q.reservaUsd), fecha: q.pagadaEn!, descripcion: `Cuota ${q.periodo} de «Junta Emprende»`, grupoId: juntaAna.id });
  }

  // ---------- Seguridad: alertas, dispositivos y verificaciones ----------
  const alerta = (a: Omit<Alerta, "id">) => alertas.push({ id: `ale_${pad(alertas.length + 1)}`, ...a });
  alerta({ usuarioId: lucia.id, tipo: "inicio_sesion", titulo: "Inicio de sesión bloqueado", detalle: "Dispositivo nuevo en otro país sin llave de acceso", accion: "Si fuiste tú, apruébalo desde tu iPhone; si no, no hagas nada: tu cuenta sigue protegida.", nivel: "bloqueado", fecha: iso(dias(hoy, -0.125)) });
  alerta({ usuarioId: lucia.id, tipo: "phishing", titulo: "Mensaje de phishing detectado", detalle: "Falso líder pidiendo la cuota a una cuenta personal · número bloqueado", accion: "No pagues fuera de la cajita; la líder real ya fue avisada desde la app.", nivel: "bloqueado", fecha: iso(dias(hoy, -1)) });
  alerta({ usuarioId: lucia.id, tipo: "destinatario_nuevo", titulo: "Nuevo destinatario en cuarentena", detalle: "Los primeros envíos a $mateoq tienen tope de US$ 200 por 24 h", accion: "Puedes enviar más hoy confirmando con tu huella, o esperar 24 h.", nivel: "atencion", fecha: iso(dias(hoy, -2)) });
  alerta({ usuarioId: lucia.id, tipo: "limite", titulo: "Cambio de límite confirmado", detalle: "Confirmado con biometría desde tu iPhone", accion: "No tienes que hacer nada.", nivel: "ok", fecha: iso(dias(hoy, -5)) });
  const plantillasAlerta: Omit<Alerta, "id" | "usuarioId" | "fecha">[] = [
    { tipo: "inicio_sesion", titulo: "Inicio de sesión bloqueado", detalle: "Intento desde un dispositivo desconocido", accion: "Si no fuiste tú, no hagas nada: tu cuenta sigue protegida.", nivel: "bloqueado" },
    { tipo: "phishing", titulo: "Mensaje de phishing detectado", detalle: "Te pidieron un código por chat", accion: "Nunca compartas códigos: Belo no los pide.", nivel: "bloqueado" },
    { tipo: "destinatario_nuevo", titulo: "Nuevo destinatario en cuarentena", detalle: "Tope de US$ 200 las primeras 24 h", accion: "Confirma con tu huella para enviar más hoy.", nivel: "atencion" },
    { tipo: "limite", titulo: "Cambio de límite confirmado", detalle: "Confirmado con biometría", accion: "No tienes que hacer nada.", nivel: "ok" },
    { tipo: "aml", titulo: "Operación en revisión", detalle: "Monto fuera de lo habitual en una cajita", accion: "Belo te puede pedir el origen de los fondos.", nivel: "atencion" },
  ];
  for (const u of r.varios(usuarios.filter((x) => x.id !== lucia.id), 45)) {
    for (let k = 0; k < r.entero(1, 2); k++) alerta({ usuarioId: u.id, fecha: iso(dias(hoy, -r.entero(0, 60))), ...r.uno(plantillasAlerta) });
  }
  const dispositivo = (d: Omit<Dispositivo, "id">) => dispositivos.push({ id: `dis_${pad(dispositivos.length + 1)}`, ...d });
  dispositivo({ usuarioId: lucia.id, nombre: "iPhone 13 · app", lugar: "Arequipa, Perú", ultimoAcceso: iso(hoy), estado: "confianza" });
  dispositivo({ usuarioId: lucia.id, nombre: "MacBook · navegador", lugar: "Arequipa, Perú", ultimoAcceso: iso(dias(hoy, -2)), estado: "confianza" });
  dispositivo({ usuarioId: lucia.id, nombre: "Android · navegador", lugar: "Lagos, Nigeria", ultimoAcceso: iso(dias(hoy, -0.125)), estado: "bloqueado" });
  const equipos = ["iPhone 14 · app", "iPhone 12 · app", "Samsung Galaxy · app", "Xiaomi · app", "Motorola · app", "Windows · navegador", "MacBook · navegador"];
  for (const u of usuarios.filter((x) => x.id !== lucia.id)) {
    const lugar = `${u.ciudad}, ${PAISES[u.pais]?.nombre ?? ""}`;
    dispositivo({ usuarioId: u.id, nombre: r.uno(equipos.slice(0, 5)), lugar, ultimoAcceso: iso(dias(hoy, -r.entero(0, 6))), estado: "confianza" });
    if (r.prob(0.35)) dispositivo({ usuarioId: u.id, nombre: r.uno(equipos.slice(5)), lugar, ultimoAcceso: iso(dias(hoy, -r.entero(1, 30))), estado: "confianza" });
  }
  const verif = (v: Omit<Verificacion, "id">) => verificaciones.push({ id: `ver_${pad(verificaciones.length + 1)}`, ...v });
  for (let k = 0; k < 5; k++) verif({ usuarioId: lucia.id, riesgo: "alto", senales: r.varios(["pago_por_fuera", "urgencia", "comprobante", "ganancia", "cobro_entrada"], 2), motor: "reglas", origen: "verificador", fecha: iso(dias(hoy, -r.entero(1, 28))) });
  verif({ usuarioId: lucia.id, riesgo: "bajo", senales: [], motor: "reglas", origen: "invitacion", fecha: iso(dias(hoy, -40)) });
  for (let k = 0; k < 60; k++) {
    const riesgo = r.uno(["alto", "alto", "medio", "bajo", "bajo"] as const);
    const senales = riesgo === "bajo" ? [] : r.varios(["pago_por_fuera", "urgencia", "comprobante", "ganancia", "cobro_entrada", "piramide", "datos_sensibles", "link_externo"], riesgo === "alto" ? 3 : 1);
    verif({ usuarioId: r.uno(usuarios).id, riesgo, senales, motor: "reglas", origen: r.uno(["verificador", "verificador", "invitacion"] as const), fecha: iso(dias(hoy, -r.entero(0, 90))) });
  }

  // ---------- Project Pool ----------
  const pool = (p: Omit<Pool, "id" | "comisionPct" | "aliado" | "plazoAprobacionDias">) => {
    const x: Pool = { id: `pol_${pad(pools.length + 1)}`, comisionPct: COMISION_POOL_PCT, aliado: ALIADO_POR_DEFECTO, plazoAprobacionDias: 5, ...p };
    pools.push(x);
    return x;
  };
  const integrante = (p: Pool, u: Usuario, rol: string, porcentaje: number, coordinacionPct = 0) =>
    integrantes.push({ id: `int_${pad(integrantes.length + 1)}`, poolId: p.id, usuarioId: u.id, rol, porcentaje, coordinacionPct, llaveBreB: `@${u.belotag.slice(1)}`, aceptado: true });
  const hito = (h: Omit<Hito, "id" | "pagos" | "comisionCop">) => {
    const x: Hito = { id: `hit_${pad(hitos.length + 1)}`, pagos: [], comisionCop: 0, ...h };
    hitos.push(x);
    return x;
  };
  const pagar = (p: Pool, h: Hito, fecha: Date) => {
    const equipo = integrantes.filter((i) => i.poolId === p.id);
    h.estado = "pagado";
    h.aprobadoEn = iso(dias(fecha, -0.2));
    h.pagadoEn = iso(fecha);
    h.pagos = repartirHito(h.montoCop, equipo);
    h.comisionCop = comisionHito(h.montoCop, p.comisionPct);
    for (const pg of h.pagos) {
      mov({ usuarioId: pg.usuarioId, tipo: "pool", montoUsd: redondear(pg.montoCop / 3950), fecha: iso(fecha), descripcion: `Project Pool «${p.nombre}» · hito ${h.numero}: $ ${pg.montoCop.toLocaleString("es-CO")} por Bre-B`, poolId: p.id });
    }
  };

  // El ejemplo del documento: 3 hitos de $ 20.000.000, reparto 45 / 35 / 20.
  const laura = usuarios.find((u) => u.id === "usr_002")!;
  const santiago = usuarios.find((u) => u.id === "usr_004")!;
  const mateoR = usuarios.find((u) => u.id === "usr_003")!;
  const inicioPool = dias(hoy, -64);
  const ejemplo = pool({
    nombre: "App de pedidos para Tostadora Andina",
    descripcion: "App de pedidos y pagos para la tienda de café, con su marca y los contenidos de lanzamiento.",
    clienteId: tostadora.id,
    liderId: laura.id,
    presupuestoCop: 60_000_000,
    duracionMeses: 3,
    estado: "activo",
    creadoEn: iso(dias(inicioPool, -3)),
  });
  integrante(ejemplo, santiago, "Desarrollo", 45);
  integrante(ejemplo, laura, "Diseño (líder)", 35, 5);
  integrante(ejemplo, mateoR, "Contenido", 20);
  const h1 = hito({ poolId: ejemplo.id, numero: 1, titulo: "Diseño de marca y prototipo", criterio: "Manual de marca y prototipo navegable aprobados", montoCop: 20_000_000, estado: "fondeado", fechaLimite: iso(dias(inicioPool, 30)), fondeadoEn: iso(inicioPool), entregadoEn: iso(dias(inicioPool, 27)) });
  pagar(ejemplo, h1, dias(inicioPool, 30));
  hito({ poolId: ejemplo.id, numero: 2, titulo: "App v1 en pruebas", criterio: "App instalable con pedidos y pagos de prueba", montoCop: 20_000_000, estado: "entregado", fechaLimite: iso(dias(inicioPool, 60)), fondeadoEn: iso(dias(inicioPool, 31)), entregadoEn: sumarDiasHabiles(iso(dias(hoy, -5)), 1) });
  hito({ poolId: ejemplo.id, numero: 3, titulo: "Publicación y contenidos", criterio: "App publicada y 20 piezas de contenido entregadas", montoCop: 20_000_000, estado: "por_fondear", fechaLimite: iso(dias(inicioPool, 90)) });

  // Pools generados
  const freelancersCo = usuarios.filter((u) => u.pais === "co" && u.habilidades.some((h) => ROL_POR_HABILIDAD[h]) && u.verificado);
  for (let k = 0; k < 52; k++) {
    const cliente = r.uno(empresas);
    const equipo = r.varios(freelancersCo, r.entero(2, 4));
    const lider = equipo[0];
    const nHitos = r.entero(2, 4);
    const presupuesto = r.monto(8_000_000, 90_000_000, 500_000);
    const creado = dias(hoy, -r.entero(10, 240));
    const progreso = r.entero(0, nHitos);
    const p = pool({
      nombre: `${r.uno(PROYECTOS)} · ${cliente.nombre.split(" ")[0]}`,
      descripcion: "Proyecto con entregables por hito y reparto aceptado por todo el equipo.",
      clienteId: cliente.id,
      liderId: lider.id,
      presupuestoCop: presupuesto,
      duracionMeses: nHitos,
      estado: progreso >= nHitos ? "cerrado" : "activo",
      creadoEn: iso(creado),
    });
    const partes = equipo.map(() => r.entero(15, 45));
    const total = partes.reduce((s, x) => s + x, 0);
    let acumulado = 0;
    equipo.forEach((u, i) => {
      const pct = i === equipo.length - 1 ? 100 - acumulado : Math.round((partes[i] / total) * 100);
      acumulado += pct;
      const h = u.habilidades.find((x) => ROL_POR_HABILIDAD[x]) ?? u.habilidades[0];
      integrante(p, u, i === 0 ? `${ROL_POR_HABILIDAD[h] ?? "Coordinación"} (líder)` : ROL_POR_HABILIDAD[h] ?? "Apoyo", pct, i === 0 ? r.uno([0, 3, 5]) : 0);
    });
    const monto = Math.round(presupuesto / nHitos / 1000) * 1000;
    for (let n = 1; n <= nHitos; n++) {
      const limite = dias(creado, 30 * n);
      const h = hito({ poolId: p.id, numero: n, titulo: `Hito ${n}`, criterio: "Entregable aprobado por el cliente", montoCop: n === nHitos ? presupuesto - monto * (nHitos - 1) : monto, estado: "por_fondear", fechaLimite: iso(limite) });
      if (n <= progreso) {
        h.fondeadoEn = iso(dias(limite, -29));
        h.entregadoEn = iso(dias(limite, -2));
        pagar(p, h, limite < hoy ? limite : dias(hoy, -1));
      } else if (n === progreso + 1) {
        const estado = r.uno(["por_fondear", "fondeado", "fondeado", "entregado", "en_disputa"] as const);
        h.estado = estado;
        if (estado !== "por_fondear") h.fondeadoEn = iso(dias(limite, -29));
        if (estado === "entregado" || estado === "en_disputa") h.entregadoEn = iso(dias(hoy, -r.entero(0, 3)));
        if (estado === "en_disputa") h.disputa = "El cliente pidió ajustes al entregable antes de aprobar.";
      }
    }
  }

  return { grupos, miembros, cuotas, entregas, alertas, dispositivos, verificaciones, pools, integrantes, hitos };
}
