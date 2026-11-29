// Redacta la invitación por WhatsApp. Es una plantilla personalizada y determinista:
// así el mensaje siempre dice la verdad sobre cómo funciona el pago.
import type { Cajita, Habilidad, Nodo, Tono } from "./types";
import { NOMBRE_HABILIDAD } from "./reglas";

export interface DatosInvitacion {
  invitador: string;
  nombre: string;
  oficio: Habilidad;
  tono: Tono;
  cajita: Pick<Cajita, "titulo" | "categoria">;
  nodo?: Pick<Nodo, "titulo" | "montoUsd" | "fechaLimite" | "condicion" | "estado">;
  enlace: string;
}

const PROPOSITO: Record<Cajita["categoria"], string> = {
  emprendimiento: "mi emprendimiento",
  educacion: "mis estudios",
  vivienda: "mi vivienda",
  salud: "un tema de salud de mi familia",
  familia: "un proyecto familiar",
  viaje: "un viaje que estoy planeando",
};

const usd = (x: number) => `US$ ${x.toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? n;

export function redactarInvitacion(d: DatosInvitacion): string {
  const quien = primerNombre(d.nombre);
  const yo = primerNombre(d.invitador);
  const oficio = NOMBRE_HABILIDAD[d.oficio].toLowerCase();
  const reservado = d.nodo && ["fondeado", "entregado"].includes(d.nodo.estado);
  const comoPaga = reservado
    ? "El pago ya está reservado en mi cajita"
    : "El pago se reserva en mi cajita antes de que empieces";

  if (d.tono === "profesional") {
    const lineas = [
      `Hola, ${quien}. Le escribe ${d.invitador}.`,
      `Estoy organizando ${PROPOSITO[d.cajita.categoria]} («${d.cajita.titulo}») en Belo y busco a alguien con experiencia en ${oficio}.`,
    ];
    if (d.nodo) {
      lineas.push(
        `Propuesta: ${d.nodo.titulo}.`,
        `Valor: ${usd(d.nodo.montoUsd)}. Fecha de entrega: ${fecha(d.nodo.fechaLimite)}.`,
        `${comoPaga} y se libera cuando se cumpla esta condición: «${d.nodo.condicion}».`,
      );
    }
    lineas.push(
      `Puede ver el detalle y aceptar aquí: ${d.enlace}`,
      "Si todavía no tiene cuenta en Belo, la puede abrir en unos minutos con su documento.",
      "Quedo atento.",
    );
    return lineas.join("\n");
  }

  const lineas = [`¡Hola, ${quien}! 👋 Soy ${yo}.`];
  if (d.nodo) {
    lineas.push(
      `Estoy armando ${PROPOSITO[d.cajita.categoria]} y me encantaría que te encargues de «${d.nodo.titulo}» 🙌`,
      `Son ${usd(d.nodo.montoUsd)} y la entrega sería hasta el ${fecha(d.nodo.fechaLimite)}.`,
      `${comoPaga} en Belo y se libera apenas cumplas lo acordado: ${d.nodo.condicion.charAt(0).toLowerCase()}${d.nodo.condicion.slice(1)}.`,
    );
  } else {
    lineas.push(`Estoy usando Belo para ${PROPOSITO[d.cajita.categoria]} y quiero sumarte a mi red de ${oficio}.`);
  }
  lineas.push(`Mira la propuesta y acepta aquí 👉 ${d.enlace}`, "Si no tienes Belo, te creas la cuenta en minutos. ¿Te animas?");
  return lineas.join("\n");
}
