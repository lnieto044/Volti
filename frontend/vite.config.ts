import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Dirección pública para las etiquetas de vista previa (WhatsApp y redes necesitan la URL completa de la imagen).
 * En Vercel sale de VERCEL_PROJECT_PRODUCTION_URL; también se puede fijar con VOLTI_URL_PUBLICA.
 */
function urlPublica() {
  if (process.env.VOLTI_URL_PUBLICA) return process.env.VOLTI_URL_PUBLICA.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "";
}

const etiquetasPublicas = (): Plugin => ({
  name: "volti-url-publica",
  transformIndexHtml: (html) => html.replace(/%VOLTI_URL%/g, urlPublica()),
});

export default defineConfig({
  plugins: [react(), etiquetasPublicas()],
  server: {
    port: 5173,
    // La API corre en el puerto 4000; Vite le reenvía todo lo que empieza con /api.
    proxy: { "/api": "http://localhost:4000" },
    fs: { allow: [".."] },
  },
});
