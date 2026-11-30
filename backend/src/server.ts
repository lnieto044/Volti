import { crearApp } from "./app";
import { config } from "./config";

const { app, servicios } = crearApp({
  archivoDatos: config.archivoDatos,
  semilla: config.semilla,
  urlPublica: config.urlPublica,
  usuarioDemo: config.usuarioDemo,
  frontend: config.frontend,
  whatsapp: config.whatsapp,
  anthropicKey: config.anthropicKey,
  baseDatosUrl: config.baseDatosUrl,
  claveAdmin: config.claveAdmin,
  push: config.push,
  cronSecret: config.cronSecret,
});

const servidor = app.listen(config.puerto, async () => {
  await servicios.repos.almacen.sincronizar();
  const d = servicios.consultas.resumenDatos();
  console.log(`Base de datos: ${config.baseDatosUrl ? "PostgreSQL" : "archivo JSON (backend/data/db.json)"}`);
  console.log(`VOLTI API escuchando en http://localhost:${config.puerto}/api`);
  console.log(`Datos: ${d.total} registros (${d.colecciones.map((c) => `${c.nombre} ${c.registros}`).join(", ")})`);
  console.log(`WhatsApp: modo «${servicios.whatsapp.modo}»${servicios.whatsapp.modo === "enlace" ? " (configura WHATSAPP_TOKEN y WHATSAPP_PHONE_NUMBER_ID para usar la API de Meta)" : ""}`);
  console.log(`Recordatorios por notificación: ${servicios.recordatorios.pushDisponible ? "activos (revisa cada hora)" : "solo dentro de la app (configura VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY)"}`);
});

// En local no hay cron de Vercel: cada hora se mandan los recordatorios que todavía no se avisaron.
const recordar = () =>
  servicios.repos.almacen
    .sincronizar()
    .then(() => servicios.recordatorios.enviarPendientes())
    .then(() => servicios.repos.almacen.persistir())
    .catch((e) => console.error("Recordatorios:", e));
const reloj = servicios.recordatorios.pushDisponible ? setInterval(recordar, 60 * 60 * 1000) : null;

const cerrar = () => {
  if (reloj) clearInterval(reloj);
  servicios.repos.almacen.guardarYa();
  servidor.close(() => process.exit(0));
};
process.on("SIGINT", cerrar);
process.on("SIGTERM", cerrar);
