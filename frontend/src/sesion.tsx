import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { USUARIO_INICIAL, api, cambiarUsuarioSesion, usuarioSesion, type Usuario, type UsuarioPublico } from "./api";

type UsuarioDemo = UsuarioPublico & { saldoUsd: number };

interface Sesion {
  usuario: Usuario | null;
  usuariosDemo: UsuarioDemo[];
  cambiar: (id: string) => void;
  refrescar: () => Promise<void>;
  error: string | null;
  /** Cambia cada vez que cambia el usuario: sirve para recargar las pantallas. */
  version: number;
  /** País donde vive la persona («Vivo en»): define la moneda local que se muestra. */
  pais: string;
  setPais: (p: string) => void;
}

const CLAVE_PAIS = "volti.pais";
const leerPais = () => {
  try {
    return localStorage.getItem(CLAVE_PAIS) || "";
  } catch {
    return "";
  }
};

const Contexto = createContext<Sesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [usuariosDemo, setUsuariosDemo] = useState<UsuarioDemo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [paisElegido, setPaisElegido] = useState(leerPais);
  const setPais = useCallback((p: string) => {
    setPaisElegido(p);
    try {
      localStorage.setItem(CLAVE_PAIS, p);
    } catch {
      /* sin almacenamiento local */
    }
  }, []);

  const refrescar = useCallback(async () => {
    try {
      const r = await api.get<{ usuario: Usuario; usuariosDemo: UsuarioDemo[] }>("/sesion");
      setUsuario(r.usuario);
      setUsuariosDemo(r.usuariosDemo);
      setError(null);
    } catch (e) {
      if (usuarioSesion() !== USUARIO_INICIAL) {
        cambiarUsuarioSesion(USUARIO_INICIAL);
        return refrescar();
      }
      setError(e instanceof Error ? e.message : "Error");
    }
  }, []);

  useEffect(() => {
    refrescar();
  }, [refrescar]);

  const cambiar = useCallback(
    (id: string) => {
      cambiarUsuarioSesion(id);
      setPais("");
      setVersion((v) => v + 1);
      refrescar();
    },
    [refrescar, setPais],
  );

  const pais = paisElegido || usuario?.pais || "pe";
  return <Contexto.Provider value={{ usuario, usuariosDemo, cambiar, refrescar, error, version, pais, setPais }}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const s = useContext(Contexto);
  if (!s) throw new Error("useSesion debe usarse dentro de ProveedorSesion");
  return s;
}
