import type { NextFunction, Request, Response } from "express";
import type { ZodType, ZodTypeDef } from "zod";
import { ErrorNegocio, invalido } from "../servicios/errores";
import type { Repos } from "../repositorios/repositorio";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuarioId: string;
    }
  }
}

/**
 * Sesión simulada: el frontend dice quién es con el encabezado x-usuario-id
 * (selector «Ver como»). En producción vendría del inicio de sesión de Belo.
 */
export function sesion(repos: Repos, usuarioDemo: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const id = (req.header("x-usuario-id") || usuarioDemo).trim();
    if (!repos.usuarios.buscar(id)) return next(new ErrorNegocio(401, "La sesión no es válida: ese usuario no existe."));
    req.usuarioId = id;
    next();
  };
}

export function leer<T>(esquema: ZodType<T, ZodTypeDef, unknown>, datos: unknown): T {
  const r = esquema.safeParse(datos);
  if (!r.success) {
    const campos = r.error.flatten().fieldErrors as Record<string, string[] | undefined>;
    const primero = Object.values(campos).flat()[0] ?? r.error.issues[0]?.message ?? "Datos inválidos";
    throw invalido(primero, campos);
  }
  return r.data;
}

/** Guarda lo que cambió en la petición antes de responder (en PostgreSQL; con archivo no hace nada). */
export const persistir = (req: Request): Promise<void> =>
  (req.app.locals.persistir as (() => Promise<void>) | undefined)?.() ?? Promise.resolve();

/** Envuelve un manejador síncrono y manda su resultado como JSON. */
export const json =
  (fn: (req: Request) => unknown, estado = 200) =>
  (req: Request, res: Response, next: NextFunction) => {
    let resultado: unknown;
    try {
      resultado = fn(req);
    } catch (e) {
      persistir(req).then(() => next(e), () => next(e));
      return;
    }
    persistir(req).then(() => res.status(estado).json(resultado)).catch(next);
  };

/** Igual que json, para manejadores asíncronos (por ejemplo, el envío a Meta o el verificador con IA). */
export const jsonAsync =
  (fn: (req: Request) => Promise<unknown>, estado = 200) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req)
      .then(async (r) => {
        await persistir(req);
        res.status(estado).json(r);
      })
      .catch((e) => persistir(req).then(() => next(e), () => next(e)));
  };

export function manejarErrores(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ErrorNegocio) {
    return res.status(err.estado).json({ error: err.message, detalles: err.detalles });
  }
  if (err instanceof SyntaxError) return res.status(400).json({ error: "El cuerpo de la solicitud no es JSON válido." });
  console.error(err);
  return res.status(500).json({ error: "Error inesperado en el servidor." });
}

export const numero = (v: unknown) => (v === undefined || v === "" ? undefined : Number(v));
