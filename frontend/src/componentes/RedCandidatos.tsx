import type { Nodo, Recomendacion } from "../api";
import { iniciales, usd, useEsMovil } from "../util";
import { IconoSvg } from "./Icono";

interface Props {
  nodo: Nodo;
  candidatos: Recomendacion[];
  elegido?: string | null;
  onElegir: (id: string) => void;
  onInvitar: () => void;
}

const nombreCorto = (n: string) => {
  const [a, b] = n.split(" ");
  return b ? `${a} ${b[0]}.` : a;
};

/** El nodo en el centro y, alrededor, las personas que la IA de Belo recomienda; un último punto para invitar por WhatsApp. */
export function RedCandidatos({ nodo, candidatos, elegido, onElegir, onInvitar }: Props) {
  // En el celular la red se hace más alta que ancha para que los nombres no se pisen.
  const movil = useEsMovil();
  const W = movil ? 420 : 640;
  const H = movil ? 500 : 430;
  const CX = W / 2;
  const CY = H / 2 - 4;
  const RX = movil ? 142 : 225;
  const RY = movil ? 172 : 150;
  const lista = candidatos.slice(0, 5);
  const total = lista.length + 1;
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / total;
    return { x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a) };
  };
  const wa = pos(lista.length);

  return (
    <svg className="red-nodos" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Personas recomendadas para ${nodo.titulo}`}>
      <defs>
        <linearGradient id="grad-centro" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a1f86" />
          <stop offset="1" stopColor="#5b3df5" />
        </linearGradient>
        <radialGradient id="halo-cand">
          <stop offset="0" stopColor="#efebff" />
          <stop offset="1" stopColor="#efebff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={CX} cy={CY} rx={RX} ry={RY} fill="none" stroke="var(--linea)" strokeDasharray="3 8" strokeWidth="1.5" />

      {lista.map((r, i) => {
        const p = pos(i);
        const sel = elegido === r.usuario.id;
        return (
          <g key={`l-${r.usuario.id}`}>
            <line x1={CX} y1={CY} x2={p.x} y2={p.y} stroke={sel ? "var(--violeta)" : "#cfc6fb"} strokeWidth={sel ? 3 : 1.6} strokeDasharray={sel ? undefined : "5 6"} />
            {sel && <line className="flujo" x1={CX} y1={CY} x2={p.x} y2={p.y} stroke="#fff" strokeWidth={1.6} strokeDasharray="3 15" strokeLinecap="round" />}
          </g>
        );
      })}
      <line x1={CX} y1={CY} x2={wa.x} y2={wa.y} stroke="var(--menta)" strokeOpacity="0.55" strokeWidth={1.6} strokeDasharray="5 6" />

      {/* Nodo a vincular */}
      <circle cx={CX} cy={CY} r={movil ? 84 : 96} fill="url(#halo-cand)" className="respira" style={{ transformOrigin: `${CX}px ${CY}px` }} />
      <circle cx={CX} cy={CY} r={movil ? 58 : 64} fill="url(#grad-centro)" />
      <IconoSvg nombre={nodo.icono} x={CX} y={CY - 22} tam={24} color="#ffffff" />
      <text x={CX} y={CY + 10} textAnchor="middle" fill="#fff" style={{ fontSize: 20, fontWeight: 800 }}>{usd(nodo.montoUsd)}</text>
      <text x={CX} y={CY + 30} textAnchor="middle" fill="rgba(255,255,255,0.8)" style={{ fontSize: 11, fontWeight: 700 }}>¿Quién lo recibe?</text>

      {lista.map((r, i) => {
        const p = pos(i);
        const sel = elegido === r.usuario.id;
        const abajo = p.y > CY + 10;
        const yTexto = abajo ? p.y + 52 : p.y - 64; // arriba se deja espacio para la insignia del puntaje
        return (
          <g
            key={r.usuario.id}
            className="red-nodo aparece clic"
            style={{ animationDelay: `${0.1 + i * 0.08}s` }}
            role="button"
            tabIndex={0}
            aria-label={`${r.usuario.nombre}, afinidad ${r.puntaje} de 100`}
            onClick={() => onElegir(r.usuario.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onElegir(r.usuario.id)}
          >
            {sel && <circle cx={p.x} cy={p.y} r={40} fill="none" stroke="var(--violeta)" strokeWidth="2" strokeDasharray="4 4" className="gira" style={{ transformOrigin: `${p.x}px ${p.y}px` }} />}
            {i === 0 && !sel && <circle cx={p.x} cy={p.y} r={31} fill="none" stroke="var(--violeta)" strokeWidth="2" className="onda" />}
            <circle className="burbuja-nodo" cx={p.x} cy={p.y} r={31} fill={r.usuario.color} stroke="#fff" strokeWidth="4" />
            <text x={p.x} y={p.y + 6} textAnchor="middle" fill="#fff" style={{ fontSize: 17, fontWeight: 800 }}>{iniciales(r.usuario.nombre)}</text>
            <g>
              <rect x={p.x + 14} y={p.y - 36} width={34} height={20} rx={10} fill={sel || i === 0 ? "var(--violeta)" : "#fff"} stroke="var(--violeta)" strokeWidth="1.5" />
              <text x={p.x + 31} y={p.y - 22} textAnchor="middle" fill={sel || i === 0 ? "#fff" : "var(--violeta)"} style={{ fontSize: 11.5, fontWeight: 800 }}>{r.puntaje}</text>
            </g>
            <text x={p.x} y={yTexto} textAnchor="middle" className="red-nodo-titulo" style={{ fontSize: 13.5 }}>{movil ? r.usuario.nombre.split(" ")[0] : nombreCorto(r.usuario.nombre)}</text>
            <text x={p.x} y={yTexto + 16} textAnchor="middle" className="red-nodo-sub" fill={r.relacion === "directo" ? "var(--menta)" : r.relacion === "segundo_grado" ? "var(--violeta)" : "var(--muted)"}>
              {r.relacion === "directo" ? "En tu red" : r.relacion === "segundo_grado" ? "2.º grado" : "Fuera de tu red"}
            </text>
          </g>
        );
      })}

      {/* Invitar a alguien que no está en Belo */}
      <g
        className="red-nodo aparece clic"
        style={{ animationDelay: `${0.1 + lista.length * 0.08}s` }}
        role="button"
        tabIndex={0}
        aria-label="Invitar por WhatsApp"
        onClick={onInvitar}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onInvitar()}
      >
        <circle className="burbuja-nodo" cx={wa.x} cy={wa.y} r={29} fill="var(--menta-suave)" stroke="var(--menta)" strokeWidth="2" strokeDasharray="5 5" />
        <IconoSvg nombre="chat" x={wa.x} y={wa.y} tam={22} color="#0f9f74" />
        <text x={wa.x} y={wa.y > CY + 10 ? wa.y + 50 : wa.y - 46} textAnchor="middle" className="red-nodo-titulo" style={{ fontSize: 13, fill: "var(--menta)" }}>{movil ? "Invitar" : "Invitar por WhatsApp"}</text>
      </g>
    </svg>
  );
}
