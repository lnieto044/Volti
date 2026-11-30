import fs from "fs";
import path from "path";
import cors from "cors";
import express from "express";
import { Almacen, AlmacenPostgres } from "./repositorios/almacen";
import { crearRepositorios } from "./repositorios/repositorio";
import { crearServicioCajitas } from "./servicios/cajitas";
import { crearServicioNodos } from "./servicios/nodos";
import { crearServicioVinculos } from "./servicios/vinculos";
import { crearServicioConsultas } from "./servicios/consultas";
import { crearWhatsapp, type ConfigWhatsapp } from "./servicios/whatsapp";
import { crearServicioGrupos } from "./servicios/grupos";
import { crearServicioSeguridad } from "./servicios/seguridad";
import { crearServicioPools } from "./servicios/pools";
import { crearAnalizadorIA } from "./servicios/ia";
import { crearServicioRecordatorios, type ConfigPush, type EnviarPush } from "./servicios/recordatorios";
import { manejarErrores, sesion } from "./api/middleware";
import { rutasPrivadas, rutasPublicas } from "./api/rutas";
import { paginaInvitacion } from "./api/paginas";

export interface OpcionesApp {
  archivoDatos: string | null; // null = solo en memoria (pruebas)
  semilla?: number;
  urlPublica: string;
  usuarioDemo: string;
  frontend?: string;
  whatsapp?: ConfigWhatsapp;
  anthropicKey?: string; // activa el verificador con IA (si no, reglas)
  baseDatosUrl?: string; // PostgreSQL (Neon / Vercel Postgres); si no, archivo JSON
  almacen?: Almacen; // para pruebas: un almacén ya armado
  claveAdmin?: string; // protege acciones de administración (restaurar datos) en un despliegue público
  push?: ConfigPush; // claves VAPID para mandar notificaciones push
  enviarPush?: EnviarPush; // para pruebas: reemplaza el envío real
  cronSecret?: string; // protege el envío automático diario de recordatorios
}

export function crearServicios(opciones: OpcionesApp) {
  const almacen =
    opciones.almacen ??
    (opciones.baseDatosUrl ? AlmacenPostgres.desdeUrl(opciones.baseDatosUrl, opciones.semilla) : new Almacen(opciones.archivoDatos, opciones.semilla));
  const repos = crearRepositorios(almacen);
  const whatsapp = crearWhatsapp(opciones.whatsapp ?? { version: "v27.0", plantilla: "invitacion_volti", idioma: "es" });
  const cajitas = crearServicioCajitas(repos);
  const nodos = crearServicioNodos(repos, cajitas);
  const vinculos = crearServicioVinculos(repos, cajitas, nodos, { urlPublica: opciones.urlPublica, whatsapp });
  const grupos = crearServicioGrupos(repos);
  const ia = crearAnalizadorIA(opciones.anthropicKey);
  const seguridad = crearServicioSeguridad(repos, { ia });
  const pools = crearServicioPools(repos);
  const consultas = crearServicioConsultas(repos, cajitas, grupos);
  const sujeto = opciones.push?.sujeto || (opciones.urlPublica.startsWith("https://") ? opciones.urlPublica : undefined);
  const recordatorios = crearServicioRecordatorios(repos, grupos, { ...opciones.push, sujeto }, opciones.enviarPush);
  return {
    repos, cajitas, nodos, vinculos, consultas, whatsapp, grupos, seguridad, pools, recordatorios,
    urlPublica: opciones.urlPublica, iaActiva: !!ia, claveAdmin: opciones.claveAdmin, cronSecret: opciones.cronSecret,
  };
}

export type Servicios = ReturnType<typeof crearServicios>;

export function crearApp(opciones: OpcionesApp) {
  const servicios = crearServicios(opciones);
  const app = express();
  app.disable("x-powered-by");
  // Los dispositivos con notificaciones de cada persona nunca salen en las respuestas (tampoco en «Datos»).
  app.set("json replacer", (clave: string, valor: unknown) => (clave === "suscripciones" ? undefined : valor));
  app.use(cors());
  // Se guarda el cuerpo crudo para validar la firma del webhook de Meta.
  app.use(express.json({ limit: "100kb", verify: (req, _res, buf) => ((req as unknown as { cuerpoCrudo: Buffer }).cuerpoCrudo = buf) }));

  // Base de datos: antes de cada petición se traen los cambios; al responder se guardan (ver api/middleware.ts).
  app.locals.persistir = () => servicios.repos.almacen.persistir();
  app.use("/api", (_req, _res, next) => {
    servicios.repos.almacen.sincronizar().then(() => next(), next);
  });
  // Links de invitación con vista previa propia (WhatsApp muestra quién invita y por cuánto).
  const carpetasWeb = [opciones.frontend, path.join(process.cwd(), "frontend", "dist")].filter((x): x is string => !!x);
  const pagina = paginaInvitacion(servicios, carpetasWeb);
  const conDatos = (req: express.Request, res: express.Response, next: express.NextFunction) =>
    servicios.repos.almacen.sincronizar().then(() => pagina(req, res, next), next);
  app.get(["/unirse/:codigo", "/unirse-cajita/:codigo"], conDatos);
  app.get("/api", (req, res, next) => (req.query.pagina ? conDatos(req, res, next) : next()));

  app.use("/api", rutasPublicas(servicios));
  app.use("/api", sesion(servicios.repos, opciones.usuarioDemo), rutasPrivadas(servicios));
  app.use("/api", (_req, res) => res.status(404).json({ error: "Ruta no encontrada." }));

  // En producción, la misma API sirve el frontend compilado.
  if (opciones.frontend && fs.existsSync(path.join(opciones.frontend, "index.html"))) {
    app.use(express.static(opciones.frontend));
    app.get("*", (_req, res) => res.sendFile(path.join(opciones.frontend!, "index.html")));
  }

  app.use(manejarErrores);
  return { app, servicios };
}
