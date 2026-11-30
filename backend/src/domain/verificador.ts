// Verificador de estafas de juntas: reglas de detección que funcionan sin conexión.
// La IA (si hay clave) se suma encima; estas reglas son el respaldo y la base de las pruebas.
// El mensaje analizado no se guarda: solo el resultado (datos mínimos).
import type { RiesgoVerificacion } from "./types";

export interface Senal {
  id: string;
  titulo: string;
  explicacion: string;
  cita: string;
}

export interface ResultadoVerificacion {
  riesgo: RiesgoVerificacion;
  titulo: string;
  resumen: string;
  senales: Senal[];
  recomendaciones: string[];
  pasos: { titulo: string; detalle: string }[];
  motor: "reglas" | "ia";
}

interface Regla {
  id: string;
  titulo: string;
  explicacion: string;
  peso: number;
  patrones: RegExp[];
}

export const REGLAS: Regla[] = [
  {
    id: "pago_por_fuera",
    titulo: "Te piden pagar la cuota por fuera",
    explicacion: "En una cajita real la cuota va al pozo del grupo dentro de la app, nunca a la cuenta de una persona.",
    peso: 3,
    patrones: [/cuenta personal/i, /a mi cuenta/i, /por fuera/i, /\b(yape|plin|nequi|daviplata|mercado ?pago|zelle|western union)\b/i, /transf[ií]er(e|a)me|transferime|dep[oó]s[ií]tame|depositame/i, /mi n[uú]mero de cuenta/i],
  },
  {
    id: "urgencia",
    titulo: "Presión por urgencia",
    explicacion: "La urgencia busca que no te tomes el tiempo de verificar.",
    peso: 2,
    patrones: [/urgente/i, /hoy mismo|ya mismo|antes de las \d/i, /[uú]ltim[oa] (d[ií]a|oportunidad|cupo)/i, /se cierra (hoy|ma[nñ]ana)/i, /quedan pocos cupos/i],
  },
  {
    id: "comprobante",
    titulo: "Comprobante en vez de pago",
    explicacion: "Una captura de pantalla se falsifica en segundos. Lo único que vale es la plata acreditada.",
    peso: 2,
    patrones: [/captura/i, /pantallazo/i, /screenshot/i, /m[aá]ndame el comprobante|env[ií]ame el comprobante/i],
  },
  {
    id: "ganancia",
    titulo: "Promesa de ganancia",
    explicacion: "Una cajita es ahorro entre pares: nadie gana intereses ni multiplica su plata.",
    peso: 3,
    patrones: [/duplic|triplic|multiplic/i, /rentabilidad (garantizada|asegurada|fija)/i, /ganancia (garantizada|asegurada|segura)/i, /(gan[aá]s?|rinde|rendimiento|retorno|inter[eé]s(es)?)[^.]{0,30}\d{2,3} ?%/i, /inversi[oó]n segura/i, /pon[eé]s? (us\$ ?)?\d+[^.]{0,30}(recib[ií]s|recibes|te llevas) (us\$ ?)?\d+/i],
  },
  {
    id: "cobro_entrada",
    titulo: "Cobro para entrar",
    explicacion: "Unirse a una cajita no cuesta nada: solo pagas tu cuota, dentro de la app.",
    peso: 3,
    patrones: [/inscripci[oó]n/i, /cuota de ingreso|derecho de (entrada|ingreso)|matr[ií]cula/i, /pagar para (entrar|unirte)|para entrar (ten[eé]s|tienes|debes) que pagar/i],
  },
  {
    id: "piramide",
    titulo: "Te piden traer gente para cobrar",
    explicacion: "Si lo que recibes depende de sumar personas nuevas, es una pirámide.",
    peso: 3,
    patrones: [/por cada (persona|amig[oa]) que (traigas|invites|sumes)/i, /tra(e|é|er) (a )?\d+ personas/i, /cobras? cuando (entren|sumes)/i],
  },
  {
    id: "datos_sensibles",
    titulo: "Te piden claves o códigos",
    explicacion: "Nadie de Belo ni la líder te va a pedir tu clave, un código que te llegó o tu huella.",
    peso: 3,
    patrones: [/c[oó]digo (de verificaci[oó]n|sms|que te lleg[oó])/i, /contrase[nñ]a|tu clave/i, /\bpin\b/i],
  },
  {
    id: "app_falla",
    titulo: "Excusa de que la app falla",
    explicacion: "Si la app falla, se espera: la cuota nunca se paga por otro lado.",
    peso: 1,
    patrones: [/(la )?app (est[aá] )?(fallando|ca[ií]da|no funciona|no anda)/i],
  },
  {
    id: "link_externo",
    titulo: "Link que no es de VOLTI ni de Belo",
    explicacion: "Las invitaciones reales usan el link verificado de VOLTI y muestran el nombre real de la líder.",
    peso: 2,
    patrones: [/\b(bit\.ly|tinyurl\.com|cutt\.ly|t\.ly)\//i, /https?:\/\/(?![^\s/]*(belo\.app|volti|vercel\.app|localhost))[^\s]+/i],
  },
];

/** Mensajes de ejemplo para probar el verificador («Prueba con»). */
export const EJEMPLOS = {
  falso_lider:
    "Hola, soy de la cajita de Carmen. Este mes la cuota se paga a mi cuenta personal por Yape porque la app está fallando. Es urgente, mándame la captura del pago hoy.",
  promesa_ganancia:
    "¡Entra a la tanda VIP! Pones US$ 100 y en 2 semanas recibes US$ 300. Rentabilidad garantizada del 200%. Solo pagas la inscripción de US$ 20 y por cada amiga que traigas ganas más.",
  invitacion_real:
    "Hola, soy Carmen Huamán. Te invito a la cajita «Diseñadores LATAM» en VOLTI: 8 personas, cuota de US$ 40 al mes y reserva solidaria del 10 %. Todo se paga dentro de la app de Belo; revisa las reglas y mi puntaje antes de unirte.",
};

function cita(texto: string, re: RegExp) {
  const m = re.exec(texto);
  if (!m) return "";
  const i = m.index;
  const desde = Math.max(0, i - 28);
  const hasta = Math.min(texto.length, i + m[0].length + 36);
  return `${desde > 0 ? "…" : ""}${texto.slice(desde, hasta).trim()}${hasta < texto.length ? "…" : ""}`;
}

const PASOS_SEGUROS = [
  { titulo: "Paga la cuota solo dentro de la cajita", detalle: "En VOLTI la cuota va al pozo del grupo, nunca a la cuenta de una persona." },
  { titulo: "Avísale a la líder desde la app", detalle: "Ella confirma si el mensaje es real y alerta al grupo." },
  { titulo: "Bloquea y reporta el número", detalle: "Así proteges a los demás miembros de la cajita." },
];

const PASOS_BAJO = [
  { titulo: "Revisa las reglas y el puntaje de la líder", detalle: "Turnos, cuota, reserva y qué pasa si alguien se atrasa, antes de unirte." },
  { titulo: "Únete solo desde el link de VOLTI", detalle: "Ahí ves el nombre real de la líder y quiénes ya están en la cajita." },
  { titulo: "Confirma cada cuota con tu huella", detalle: "Nada se debita solo: cada pago lo apruebas tú." },
];

/** Caminos seguros para seguir según el riesgo («¿Y ahora qué hago?»). */
export const pasosPara = (riesgo: RiesgoVerificacion) => (riesgo === "bajo" ? PASOS_BAJO : PASOS_SEGUROS);

export function verificarMensaje(texto: string): ResultadoVerificacion {
  const t = texto.trim();
  const senales: Senal[] = [];
  let puntos = 0;
  for (const r of REGLAS) {
    const re = r.patrones.find((p) => p.test(t));
    if (!re) continue;
    puntos += r.peso;
    senales.push({ id: r.id, titulo: r.titulo, explicacion: r.explicacion, cita: cita(t, re) });
  }
  const riesgo: RiesgoVerificacion = puntos >= 4 ? "alto" : puntos >= 2 ? "medio" : "bajo";
  const recomendaciones = new Set<string>();
  if (senales.some((s) => ["pago_por_fuera", "app_falla"].includes(s.id))) recomendaciones.add("Paga solo dentro de la cajita y avísale a la líder desde la app.");
  if (senales.some((s) => s.id === "urgencia")) recomendaciones.add("Tómate tu tiempo. Una cajita seria espera a que verifiques.");
  if (senales.some((s) => s.id === "comprobante")) recomendaciones.add("Confirma el pago en tu propia app, no en una imagen que te mandan.");
  if (senales.some((s) => ["ganancia", "piramide"].includes(s.id))) recomendaciones.add("Desconfía de cualquier ganancia: en una cajita recibes lo que el grupo ahorró, sin intereses.");
  if (senales.some((s) => s.id === "cobro_entrada")) recomendaciones.add("No pagues para entrar: unirse es gratis.");
  if (senales.some((s) => s.id === "datos_sensibles")) recomendaciones.add("No compartas claves ni códigos con nadie.");
  if (senales.some((s) => s.id === "link_externo")) recomendaciones.add("Abre solo links de VOLTI o de Belo.");
  if (!recomendaciones.size) recomendaciones.add("No encontramos señales de estafa. Igual, revisa las reglas antes de unirte.");

  const textos: Record<RiesgoVerificacion, [string, string]> = {
    alto: ["Alto riesgo de estafa", "Este mensaje tiene señales fuertes de estafa. No avances sin verificar."],
    medio: ["Cuidado: hay señales raras", "Hay señales que conviene revisar antes de pagar o compartir datos."],
    bajo: ["Sin señales de estafa", "El mensaje parece una invitación normal. Revisa las reglas de la cajita antes de unirte."],
  };
  return {
    riesgo,
    titulo: textos[riesgo][0],
    resumen: textos[riesgo][1],
    senales,
    recomendaciones: [...recomendaciones],
    pasos: pasosPara(riesgo),
    motor: "reglas",
  };
}
