// Función de Vercel: la misma API de Express del backend.
// Base de datos: PostgreSQL (Neon / Vercel Postgres) con DATABASE_URL o POSTGRES_URL.
// Sin base de datos, los datos viven en memoria y se reinician con cada arranque en frío.
import type { IncomingMessage, ServerResponse } from "http";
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
  claveAdmin: config.claveAdmin,
  push: config.push,
  cronSecret: config.cronSecret,
});

/**
 * vercel.json reescribe /api/:ruta* hacia esta función con ?__ruta=…; si la ruta original
 * no llega en req.url, se reconstruye para que Express la encuentre.
 */
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const u = new URL(req.url ?? "/", "http://volti.local");
  const ruta = u.searchParams.get("__ruta");
  if (ruta !== null) {
    u.searchParams.delete("__ruta");
    if (!u.pathname.startsWith("/api/")) req.url = `/api/${ruta}${u.search}`;
    else req.url = `${u.pathname}${u.search}`;
  }
  return (app as unknown as (rq: IncomingMessage, rs: ServerResponse) => void)(req, res);
}
