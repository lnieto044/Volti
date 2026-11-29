import { Link } from "react-router-dom";
import type { EstadoNodo } from "../api";

/** El recorrido de punta a punta de una cajita con intención (8 pasos del documento). */
export const PASOS_RECORRIDO = ["Ingreso", "Intención", "Red", "Vincular", "Aceptación", "Ahorro", "Check", "Liberación"] as const;

/** En qué paso del recorrido está un nodo según su estado. */
export function pasoDeNodo(estado: EstadoNodo): number {
  if (estado === "liberado" || estado === "cumplido") return 8;
  if (estado === "entregado") return 7;
  if (estado === "fondeado") return 6;
  if (estado === "vinculado") return 5;
  return 4;
}

interface Props {
  paso: number; // 1 a 8
  cajitaId?: string;
  nodoId?: string;
}

export function Recorrido({ paso, cajitaId, nodoId }: Props) {
  const destino = (i: number): string | null => {
    switch (i) {
      case 1: return "/ingreso";
      case 2: return cajitaId ? "/cajitas" : "/cajitas/nueva";
      case 3: return cajitaId ? `/cajitas/${cajitaId}` : "/cajitas";
      case 4: return nodoId ? `/nodos/${nodoId}/vincular` : null;
      default: return nodoId ? `/nodos/${nodoId}` : null;
    }
  };
  return (
    <nav className="recorrido" aria-label="Recorrido de la cajita con intención">
      {PASOS_RECORRIDO.map((p, k) => {
        const i = k + 1;
        const clase = "paso-recorrido" + (i === paso ? " actual" : i < paso ? " hecho" : "");
        const a = destino(i);
        const contenido = (
          <>
            <span className="num">{i}</span>
            {p}
          </>
        );
        return a ? (
          <Link key={p} to={a} className={clase} aria-current={i === paso ? "step" : undefined}>{contenido}</Link>
        ) : (
          <span key={p} className={clase}>{contenido}</span>
        );
      })}
    </nav>
  );
}
