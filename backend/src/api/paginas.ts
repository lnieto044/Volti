// Páginas de invitación con vista previa propia: cuando el link se comparte por WhatsApp,
// la tarjeta muestra quién invita, a qué y por cuánto. Es el mismo index.html de la web
// con las etiquetas de título y descripción cambiadas; la app carga igual que siempre.
import fs from "fs";
import path from "path";
import type { NextFunction, Request, Response } from "express";
import type { Servicios } from "../app";

let plantilla: string | null = null;

async function leerIndex(req: Request, carpetas: string[]): Promise<string | null> {
  if (plantilla) return plantilla;
  for (const c of carpetas) {
    const f = path.join(c, "index.html");
    if (fs.existsSync(f)) return (plantilla = fs.readFileSync(f, "utf8"));
  }
  // En Vercel la web compilada vive en la CDN: se pide una vez y se guarda en memoria.
  const pedir = (globalThis as { fetch?: (u: string) => Promise<{ ok: boolean; text(): Promise<string> }> }).fetch;
  const host = req.headers["x-forwarded-host"] ?? req.headers.host;
  if (pedir && host) {
    try {
      const r = await pedir(`https://${host}/index.html`);
      if (r.ok) return (plantilla = await r.text());
    } catch {
      /* sin la plantilla se sirve la web normal */
    }
  }
  return null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function conMeta(html: string, m: { titulo: string; descripcion: string; url: string }) {
  const titulo = esc(m.titulo);
  const descripcion = esc(m.descripcion);
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${titulo}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${descripcion}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${titulo}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${descripcion}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${esc(m.url)}$2`);
}

/** Sirve /unirse/:codigo y /unirse-cajita/:codigo con su vista previa. */
export function paginaInvitacion(s: Servicios, carpetas: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const cajita = req.path.startsWith("/unirse-cajita") || req.query.pagina === "unirse-cajita";
    const codigo = String(req.params.codigo ?? req.query.codigo ?? "");
    let titulo = "VOLTI · Te invitaron en Belo";
    let descripcion = "Abre tu invitación en VOLTI, dentro de Belo.";
    try {
      if (cajita) {
        const v = s.grupos.verInvitacion(codigo);
        titulo = `${v.lider.nombre.split(" ")[0]} te invitó a «${v.grupo.nombre}»`;
        descripcion = `Cajita de ahorro en grupo en Belo: ${v.grupo.personas} personas, cuota de US$ ${v.grupo.cuotaUsd} al mes y una reserva que cubre si alguien se atrasa. No necesitas banco.`;
      } else {
        const v = s.vinculos.verInvitacion(codigo);
        titulo = `${v.invitador.nombre.split(" ")[0]} te invita a «${v.nodo?.titulo ?? v.cajita.titulo}»`;
        descripcion = v.nodo
          ? `Pago de US$ ${v.nodo.montoUsd.toLocaleString("es-CO")} reservado en su cajita de Belo; se libera al cumplir la entrega. Revisa la propuesta y acepta.`
          : `Te invitan a la cajita «${v.cajita.titulo}» en Belo.`;
      }
    } catch {
      /* invitación inexistente: se muestra la vista previa general */
    }
    const html = await leerIndex(req, carpetas);
    if (!html) return next();
    const base = s.urlPublica.replace(/\/$/, "");
    res
      .status(200)
      .set("Content-Type", "text/html; charset=utf-8")
      .set("Cache-Control", "public, max-age=0, s-maxage=300")
      .send(conMeta(html, { titulo, descripcion, url: `${base}${cajita ? "/unirse-cajita/" : "/unirse/"}${encodeURIComponent(codigo)}` }));
  };
}
