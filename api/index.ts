// Función de Vercel: la misma API de Express del backend.
// Base de datos: PostgreSQL (Neon / Vercel Postgres) con DATABASE_URL o POSTGRES_URL.
// Sin base de datos, los datos viven en memoria y se reinician con cada arranque en frío.
import { crearApp } from "../backend/src/app";
import { config } from "../backend/src/config";

const urlPublica =
  process.env.VOLTI_URL_PUBLICA ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : config.urlPublica);

const { app } = crearApp({
  archivoDatos: null, // en Vercel el disco es de solo lectura
  semilla: config.semilla,
  urlPublica,
  usuarioDemo: config.usuarioDemo,
  baseDatosUrl: config.baseDatosUrl,
  whatsapp: config.whatsapp,
  anthropicKey: config.anthropicKey,
});

export default app;
