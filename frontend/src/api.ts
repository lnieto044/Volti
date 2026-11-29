// Cliente de la API. La sesión viaja en el encabezado x-usuario-id (en producción, el inicio de sesión de Belo).
export type * from "../../backend/src/domain/types";

const CLAVE = "volti.usuario";
export const USUARIO_INICIAL = "usr_201"; // Lucía, la historia principal del documento

function leerUsuario(): string {
  try {
    return localStorage.getItem(CLAVE) || USUARIO_INICIAL;
  } catch {
    return USUARIO_INICIAL;
  }
}

/** ?perfil=usr_001 en la URL abre la app con esa persona (útil para compartir la demo por persona). */
function perfilDeLaUrl(): string | null {
  try {
    const p = new URLSearchParams(window.location.search).get("perfil");
    if (p && /^usr_\w+$/.test(p)) {
      localStorage.setItem(CLAVE, p);
      return p;
    }
  } catch {
    /* sin URL ni almacenamiento: se usa el perfil guardado */
  }
  return null;
}

let usuarioActual = perfilDeLaUrl() ?? leerUsuario();

export function usuarioSesion() {
  return usuarioActual;
}

export function cambiarUsuarioSesion(id: string) {
  usuarioActual = id;
  try {
    localStorage.setItem(CLAVE, id);
  } catch {
    /* sin almacenamiento local: la sesión dura hasta recargar */
  }
}

export class ErrorApi extends Error {
  constructor(mensaje: string, public estado: number, public detalles?: unknown) {
    super(mensaje);
  }
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown, comoUsuario?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: { "Content-Type": "application/json", "x-usuario-id": comoUsuario ?? usuarioActual },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("No hay conexión con la API. ¿Está corriendo el backend en el puerto 4000?", 0);
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new ErrorApi(datos.error ?? `Error ${res.status}`, res.status, datos.detalles);
  return datos as T;
}

export const api = {
  get: <T>(ruta: string, como?: string) => pedir<T>("GET", ruta, undefined, como),
  post: <T>(ruta: string, cuerpo?: unknown, como?: string) => pedir<T>("POST", ruta, cuerpo ?? {}, como),
  patch: <T>(ruta: string, cuerpo?: unknown, como?: string) => pedir<T>("PATCH", ruta, cuerpo ?? {}, como),
  del: <T>(ruta: string, como?: string) => pedir<T>("DELETE", ruta, undefined, como),
};
