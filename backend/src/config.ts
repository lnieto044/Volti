import fs from "fs";
import path from "path";

/**
 * Lee backend/.env (CLAVE=valor por línea) sin dependencias. Las variables que ya
 * existan en el sistema tienen prioridad. El archivo .env nunca se sube al repositorio.
 */
export function cargarEnv(archivo = path.join(__dirname, "..", ".env")) {
  if (!fs.existsSync(archivo)) return;
  for (const linea of fs.readFileSync(archivo, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(linea);
    if (!m || linea.trim().startsWith("#")) continue;
    const valor = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[m[1]] === undefined && valor !== "") process.env[m[1]] = valor;
  }
}

cargarEnv();
const env = process.env;

export const config = {
  puerto: Number(env.PORT ?? 4000),
  archivoDatos: env.VOLTI_DATOS ?? path.join(__dirname, "..", "data", "db.json"),
  semilla: Number(env.VOLTI_SEMILLA ?? 2026),
  // Dirección pública que va en los enlaces de invitación (en producción, el dominio real).
  urlPublica: env.VOLTI_URL_PUBLICA ?? "http://localhost:5173",
  // Usuario por defecto cuando no llega el encabezado x-usuario-id.
  usuarioDemo: env.VOLTI_USUARIO_DEMO ?? "usr_201",
  // Carpeta del frontend compilado (npm run build) para servirlo desde la API.
  frontend: path.join(__dirname, "..", "..", "frontend", "dist"),
  // PostgreSQL (Neon / Vercel Postgres). Sin URL, los datos van en backend/data/db.json.
  baseDatosUrl: env.DATABASE_URL ?? env.POSTGRES_URL,
  // Verificador con IA (Claude). Sin clave, el verificador usa las reglas.
  anthropicKey: env.ANTHROPIC_API_KEY,
  // Clave para acciones de administración (restaurar datos). Recomendada en un despliegue público.
  claveAdmin: env.VOLTI_CLAVE_ADMIN,
  // Notificaciones push (Web Push con claves VAPID): sin claves, los avisos se ven solo dentro de la app.
  push: {
    clavePublica: env.VAPID_PUBLIC_KEY,
    clavePrivada: env.VAPID_PRIVATE_KEY,
    sujeto: env.VAPID_SUBJECT,
  },
  // Protege el envío automático diario de recordatorios (Vercel lo manda en el encabezado Authorization).
  cronSecret: env.CRON_SECRET,
  // WhatsApp Business Platform (Cloud API de Meta). Sin token y phone number id, se usa el modo «enlace».
  whatsapp: {
    token: env.WHATSAPP_TOKEN,
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
    version: env.WHATSAPP_API_VERSION ?? "v27.0",
    plantilla: env.WHATSAPP_PLANTILLA ?? "invitacion_volti",
    idioma: env.WHATSAPP_IDIOMA ?? "es",
    verifyToken: env.WHATSAPP_VERIFY_TOKEN,
    appSecret: env.WHATSAPP_APP_SECRET,
    limiteDia: Number(env.WHATSAPP_LIMITE_DIA ?? 50),
    destinosPermitidos: env.WHATSAPP_DESTINOS_PERMITIDOS ? env.WHATSAPP_DESTINOS_PERMITIDOS.split(",").map((x) => x.trim()).filter(Boolean) : undefined,
  },
};
