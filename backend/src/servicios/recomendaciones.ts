// «IA de Belo»: recomienda a quién vincular a un nodo.
// Es un modelo de puntaje explicable (cada punto tiene una razón visible), no un modelo
// de lenguaje. La interfaz MotorRecomendacion permite cambiarlo por uno con IA generativa.
import { HABILIDADES_AFINES, NOMBRE_HABILIDAD, publico } from "../domain/reglas";
import type { Contacto, Habilidad, Nodo, Recomendacion, Usuario } from "../domain/types";

export interface MotorRecomendacion {
  recomendar(entrada: EntradaRecomendacion): Recomendacion[];
}

export interface EntradaRecomendacion {
  nodo: Pick<Nodo, "habilidad" | "montoUsd" | "titulo">;
  duenoId: string;
  usuarios: Usuario[];
  contactos: Contacto[];
  excluir?: string[];
  limite?: number;
}

export const PESOS = { habilidad: 40, red: 25, reputacion: 20, presupuesto: 10, disponibilidad: 5 } as const;

function mediana(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const motorPuntaje: MotorRecomendacion = {
  recomendar({ nodo, duenoId, usuarios, contactos, excluir = [], limite = 5 }) {
    const habilidad = nodo.habilidad as Habilidad | undefined;
    const porId = new Map(usuarios.map((u) => [u.id, u]));

    // Red: contactos directos y de segundo grado del dueño de la cajita.
    const directos = new Map<string, number>();
    for (const c of contactos) if (c.usuarioId === duenoId) directos.set(c.contactoId, Math.max(directos.get(c.contactoId) ?? 0, c.fuerza));
    const segundo = new Map<string, string>(); // candidato -> conector
    for (const c of contactos) {
      if (directos.has(c.usuarioId) && c.contactoId !== duenoId && !directos.has(c.contactoId) && !segundo.has(c.contactoId)) {
        segundo.set(c.contactoId, c.usuarioId);
      }
    }

    const candidatos = usuarios.filter(
      // Solo quienes activaron «disponible para proyectos»: nadie aparece sin haberlo aceptado.
      (u) => u.id !== duenoId && !excluir.includes(u.id) && !["ahorrador", "empresa"].includes(u.rol) && u.verificado && u.disponibleProyectos !== false,
    );
    const tarifaMediana = mediana(
      candidatos.filter((u) => habilidad && u.habilidades.includes(habilidad) && u.tarifaHoraUsd).map((u) => u.tarifaHoraUsd!),
    );

    const resultados: Recomendacion[] = [];
    for (const u of candidatos) {
      const razones: string[] = [];
      let pHab = 0;
      if (!habilidad) pHab = PESOS.habilidad / 2;
      else if (u.habilidades.includes(habilidad)) {
        pHab = PESOS.habilidad;
        razones.push(`Trabaja en ${NOMBRE_HABILIDAD[habilidad].toLowerCase()}`);
      } else if (u.habilidades.some((h) => HABILIDADES_AFINES[habilidad].includes(h))) {
        pHab = 18;
        const afin = u.habilidades.find((h) => HABILIDADES_AFINES[habilidad].includes(h))!;
        razones.push(`Experiencia afín: ${NOMBRE_HABILIDAD[afin].toLowerCase()}`);
      }
      if (pHab === 0) continue;

      let pRed = 0;
      let relacion: Recomendacion["relacion"] = "sin_relacion";
      let conector: string | undefined;
      const fuerza = directos.get(u.id);
      if (fuerza) {
        pRed = fuerza === 3 ? 25 : fuerza === 2 ? 21 : 17;
        relacion = "directo";
        razones.push("Está en tu red de contactos");
      } else if (segundo.has(u.id)) {
        pRed = 12;
        relacion = "segundo_grado";
        conector = porId.get(segundo.get(u.id)!)?.nombre;
        razones.push(`Lo conoce ${conector}, que está en tu red`);
      }

      const pRep = (u.calificacion / 5) * 15 + (Math.min(u.proyectosCompletados, 30) / 30) * 5;
      razones.push(`Calificación ${u.calificacion.toFixed(1)} en ${u.proyectosCompletados} proyectos`);

      let pPres = 5;
      if (u.tarifaHoraUsd && tarifaMediana) {
        if (u.tarifaHoraUsd <= tarifaMediana) {
          pPres = 10;
          razones.push(`Tarifa de US$ ${u.tarifaHoraUsd}/h, dentro del promedio`);
        } else if (u.tarifaHoraUsd <= tarifaMediana * 1.25) pPres = 6;
        else {
          pPres = 2;
          razones.push(`Tarifa de US$ ${u.tarifaHoraUsd}/h, por encima del promedio`);
        }
      }

      const pDisp = u.proyectosActivos <= 1 ? 5 : u.proyectosActivos === 2 ? 3 : 0;
      if (u.proyectosActivos >= 3) razones.push("Tiene varios proyectos activos ahora");
      else if (u.proyectosActivos === 0) razones.push("Disponible para empezar ya");

      const desglose = {
        habilidad: Math.round(pHab),
        red: Math.round(pRed),
        reputacion: Math.round(pRep),
        presupuesto: Math.round(pPres),
        disponibilidad: Math.round(pDisp),
      };
      const puntaje = Math.min(100, Object.values(desglose).reduce((a, b) => a + b, 0));
      resultados.push({ usuario: publico(u), puntaje, relacion, conector, razones, desglose });
    }

    return resultados
      .sort((a, b) => b.puntaje - a.puntaje || b.usuario.calificacion - a.usuario.calificacion)
      .slice(0, limite);
  },
};
