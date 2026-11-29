// Envío de invitaciones por WhatsApp.
// - Sin credenciales: modo «enlace» (wa.me), la persona elige el contacto y envía desde su WhatsApp.
// - Con credenciales de Meta: modo «meta», envía una plantilla aprobada por la API oficial
//   (WhatsApp Business Platform, Cloud API). Ver docs/WHATSAPP_META.md, paso a paso.
import crypto from "crypto";
import https from "https";

export interface ConfigWhatsapp {
  token?: string; // token de acceso (usuario del sistema en producción)
  phoneNumberId?: string; // id del número de WhatsApp Business
  version: string; // versión de la Graph API, por ejemplo v27.0
  plantilla: string; // nombre de la plantilla aprobada
  idioma: string; // código de idioma de la plantilla aprobada, por ejemplo es
  verifyToken?: string; // texto que se escribe en la configuración del webhook
  appSecret?: string; // para validar la firma X-Hub-Signature-256
}

export interface DatosPlantilla {
  telefono: string;
  nombre: string;
  invitador: string;
  nodo: string;
  montoUsd: number;
  fechaLimite: string;
  codigo: string; // va al final de la URL del botón: https://.../unirse/{{1}}
}

export type ModoWhatsapp = "enlace" | "meta";

/** +57 315 000 0000 → +573150000000 (formato que acepta la API). */
export function normalizarTelefono(t: string): string {
  const limpio = t.replace(/[^\d+]/g, "");
  return limpio.startsWith("+") ? limpio : `+${limpio}`;
}

/** Cuerpo del mensaje de plantilla, con el formato de la documentación de Meta. */
export function cuerpoPlantilla(c: Pick<ConfigWhatsapp, "plantilla" | "idioma">, d: DatosPlantilla) {
  const fecha = new Date(d.fechaLimite).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: normalizarTelefono(d.telefono),
    type: "template",
    template: {
      name: c.plantilla,
      language: { code: c.idioma },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: d.nombre.split(" ")[0] },
            { type: "text", text: d.invitador },
            { type: "text", text: d.nodo },
            { type: "text", text: d.montoUsd.toLocaleString("es-CO", { maximumFractionDigits: 2 }) },
            { type: "text", text: fecha },
          ],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: encodeURIComponent(d.codigo) }],
        },
      ],
    },
  };
}

export function crearWhatsapp(config: ConfigWhatsapp) {
  const modo: ModoWhatsapp = config.token && config.phoneNumberId ? "meta" : "enlace";

  function post(cuerpo: unknown): Promise<{ id: string }> {
    const datos = JSON.stringify(cuerpo);
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: "graph.facebook.com",
          path: `/${config.version}/${config.phoneNumberId}/messages`,
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.token}`,
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(datos),
          },
          timeout: 15000,
        },
        (res) => {
          let texto = "";
          res.on("data", (c) => (texto += c));
          res.on("end", () => {
            let json: { messages?: { id: string }[]; error?: { message?: string } } = {};
            try {
              json = JSON.parse(texto);
            } catch {
              /* respuesta no JSON */
            }
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300 && json.messages?.[0]?.id) {
              resolve({ id: json.messages[0].id });
            } else {
              reject(new Error(json.error?.message ?? `Meta respondió ${res.statusCode}`));
            }
          });
        },
      );
      req.on("timeout", () => req.destroy(new Error("Meta no respondió a tiempo")));
      req.on("error", reject);
      req.write(datos);
      req.end();
    });
  }

  return {
    modo,
    estado() {
      return { modo, plantilla: modo === "meta" ? config.plantilla : undefined, idioma: modo === "meta" ? config.idioma : undefined };
    },
    /** Envía la plantilla aprobada. Meta acepta el pedido; la entrega llega después por webhook. */
    enviarPlantilla(d: DatosPlantilla) {
      if (modo !== "meta") return Promise.reject(new Error("WhatsApp de Meta no está configurado."));
      return post(cuerpoPlantilla(config, d));
    },
    /** Verificación del webhook (GET): Meta envía hub.mode, hub.verify_token y hub.challenge. */
    verificarWebhook(q: Record<string, unknown>): string | null {
      return q["hub.mode"] === "subscribe" && !!config.verifyToken && q["hub.verify_token"] === config.verifyToken
        ? String(q["hub.challenge"] ?? "")
        : null;
    },
    /** Firma X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(cuerpo crudo, App Secret). */
    firmaValida(cuerpoCrudo: Buffer | undefined, firma: string | undefined): boolean {
      if (!config.appSecret) return true; // sin secreto configurado no se valida (solo para pruebas locales)
      if (!cuerpoCrudo || !firma) return false;
      const esperada = "sha256=" + crypto.createHmac("sha256", config.appSecret).update(cuerpoCrudo).digest("hex");
      const a = Buffer.from(esperada);
      const b = Buffer.from(firma);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    },
  };
}

export type ServicioWhatsapp = ReturnType<typeof crearWhatsapp>;

/** Extrae los cambios de estado (sent, delivered, read, failed) del webhook de «messages». */
export function estadosDelWebhook(cuerpo: unknown): { id: string; estado: string }[] {
  const salida: { id: string; estado: string }[] = [];
  const entradas = (cuerpo as { entry?: { changes?: { field?: string; value?: { statuses?: { id: string; status: string }[] } }[] }[] })?.entry ?? [];
  for (const e of entradas) for (const c of e.changes ?? []) {
    if (c.field !== "messages") continue;
    for (const s of c.value?.statuses ?? []) salida.push({ id: s.id, estado: s.status });
  }
  return salida;
}
