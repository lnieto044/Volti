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
});

const servidor = app.listen(config.puerto, async () => {
  await servicios.repos.almacen.sincronizar();
  const d = servicios.consultas.resumenDatos();
  console.log(`Base de datos: ${config.baseDatosUrl ? "PostgreSQL" : "archivo JSON (backend/data/db.json)"}`);
  console.log(`VOLTI API escuchando en http://localhost:${config.puerto}/api`);
  console.log(`Datos: ${d.total} registros (${d.colecciones.map((c) => `${c.nombre} ${c.registros}`).join(", ")})`);
  console.log(`WhatsApp: modo «${servicios.whatsapp.modo}»${servicios.whatsapp.modo === "enlace" ? " (configura WHATSAPP_TOKEN y WHATSAPP_PHONE_NUMBER_ID para usar la API de Meta)" : ""}`);
});

const cerrar = () => {
  servicios.repos.almacen.guardarYa();
  servidor.close(() => process.exit(0));
};
process.on("SIGINT", cerrar);
process.on("SIGTERM", cerrar);
