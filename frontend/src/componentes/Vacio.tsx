import type { ReactNode } from "react";
import type { UsuarioPublico } from "../api";
import { useSesion } from "../sesion";

/**
 * Módulo sin datos: en vez de ceros, explica para qué sirve en 3 pasos y ofrece verlo con una cuenta de la demo
 * que sí tiene datos («Ver como…»).
 */
export function VacioConEjemplo({ titulo, texto, pasos, ejemplos, accion }: {
  titulo: string;
  texto: string;
  pasos: [string, string][];
  ejemplos?: UsuarioPublico[];
  accion?: ReactNode;
}) {
  const { cambiar } = useSesion();
  return (
    <section className="tarjeta vacio-explica">
      <h3>{titulo}</h3>
      <p className="muted">{texto}</p>
      <ol className="pasos-lista">
        {pasos.map(([t, d], i) => (
          <li key={t}><span className="num-circulo">{i + 1}</span><div><strong>{t}</strong><small>{d}</small></div></li>
        ))}
      </ol>
      {(accion || !!ejemplos?.length) && (
        <div className="vacio-ejemplo">
          {accion}
          {!!ejemplos?.length && (
            <>
              <span>Míralo con un ejemplo real:</span>
              <div className="botones">
                {ejemplos.map((f, i) => (
                  <button key={f.id} className={`boton${i || accion ? " secundario" : ""}`} onClick={() => cambiar(f.id)}>Ver como {f.nombre}</button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
