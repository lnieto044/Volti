// Verificador con IA (Claude) sobre las reglas de respaldo.
// Solo se activa con ANTHROPIC_API_KEY. El SDK oficial requiere Node 20 (el de Vercel):
// se carga al usarse; si no está disponible o falla, el verificador sigue con las reglas.
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { pasosPara, type ResultadoVerificacion } from "../domain/verificador";
import type { AnalizadorIA } from "./seguridad";

const MODELO = "claude-opus-5-5";

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["riesgo", "titulo", "resumen", "senales", "recomendaciones"],
  properties: {
    riesgo: { type: "string", enum: ["alto", "medio", "bajo"] },
    titulo: { type: "string" },
    resumen: { type: "string" },
    senales: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "titulo", "explicacion", "cita"],
        properties: {
          id: { type: "string" },
          titulo: { type: "string" },
          explicacion: { type: "string" },
          cita: { type: "string" },
        },
      },
    },
    recomendaciones: { type: "array", items: { type: "string" } },
  },
} as const;

// Se valida otra vez del lado de VOLTI antes de mostrarlo.
const Respuesta = z.object({
  riesgo: z.enum(["alto", "medio", "bajo"]),
  titulo: z.string().min(3).max(80),
  resumen: z.string().min(3).max(300),
  senales: z.array(z.object({ id: z.string(), titulo: z.string(), explicacion: z.string(), cita: z.string() })).max(8),
  recomendaciones: z.array(z.string()).min(1).max(5),
});

const SISTEMA = `Eres el verificador de estafas de VOLTI, un módulo de cajitas de ahorro en grupo (juntas, tandas, natilleras, pasanakus) dentro de la app de Belo.
Analizas un mensaje o invitación que alguien recibió y dices si es de fiar antes de pagar una cuota.
Reglas del producto que sirven de referencia: la cuota siempre se paga dentro de la app, al pozo del grupo, nunca a la cuenta de una persona; unirse no cuesta nada; no hay intereses ni ganancias; nadie de Belo ni la líder pide claves, códigos ni la huella; las invitaciones reales usan el link de VOLTI.
Señales conocidas (usa estos ids cuando apliquen): pago_por_fuera, urgencia, comprobante, ganancia, cobro_entrada, piramide, datos_sensibles, app_falla, link_externo. Puedes agregar otra con un id corto en minúsculas.
Escribe en español claro y cálido, sin tecnicismos. "cita" es el fragmento textual del mensaje que muestra la señal. Es una guía, no una garantía: no afirmes certezas.`;

export function crearAnalizadorIA(apiKey: string | undefined): AnalizadorIA | undefined {
  if (!apiKey) return undefined;
  let cliente: Anthropic | null = null;

  return async (texto: string, base: ResultadoVerificacion) => {
    if (!cliente) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Sdk = require("@anthropic-ai/sdk").default as typeof Anthropic;
      cliente = new Sdk({ apiKey, timeout: 20_000, maxRetries: 1 });
    }
    const respuesta = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA as unknown as Record<string, unknown> } },
      system: SISTEMA,
      messages: [
        {
          role: "user",
          content:
            `Mensaje recibido:\n"""\n${texto.slice(0, 4000)}\n"""\n\n` +
            `Las reglas automáticas encontraron: ${base.senales.map((s) => s.id).join(", ") || "ninguna señal"} (riesgo ${base.riesgo}).`,
        },
      ],
    });
    if (respuesta.stop_reason === "refusal") return null;
    const bloque = respuesta.content.find((b) => b.type === "text");
    if (!bloque || bloque.type !== "text") return null;
    const r = Respuesta.safeParse(JSON.parse(bloque.text));
    if (!r.success) return null;
    return { ...r.data, pasos: pasosPara(r.data.riesgo), motor: "ia" };
  };
}
