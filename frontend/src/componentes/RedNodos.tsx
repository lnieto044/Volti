import type { NodoConVinculo, ResumenCajita } from "../api";
import { ESTADO, completo, iniciales, usd, useEsMovil, useFlotar } from "../util";
import { IconoSvg } from "./Icono";

interface Props {
  resumen: ResumenCajita;
  nodos: NodoConVinculo[];
  seleccionado?: string | null;
  onSeleccionar?: (id: string) => void;
  onNuevo?: () => void;
  compacto?: boolean;
}

const recortar = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

/** Parte un título en dos líneas cortas (para el celular): sin cortar palabras si se puede. */
function enDosLineas(t: string, max: number): string[] {
  if (t.length <= max) return [t];
  const palabras = t.split(" ");
  let primera = "";
  while (palabras.length && (primera ? primera.length + 1 : 0) + palabras[0].length <= max) primera = primera ? `${primera} ${palabras.shift()}` : palabras.shift()!;
  if (!primera) return [recortar(t, max)];
  return [primera, recortar(palabras.join(" "), max)];
}

/** Red de la cajita: el propósito en el centro y cada nodo como un paso conectado. */
export function RedNodos({ resumen, nodos, seleccionado, onSeleccionar, onNuevo, compacto }: Props) {
  const visibles = nodos.filter((n) => n.estado !== "cancelado");
  const total = visibles.length + (onNuevo ? 1 : 0);
  const mov = useFlotar(total, compacto ? 3 : 4);
  // En el celular la red es más alta que ancha: así los nodos y los textos se leen.
  const movil = useEsMovil();
  const W = movil ? 420 : 760;
  const H = movil ? 660 : 540;
  const CX = W / 2;
  const CY = H / 2;
  const rx = movil ? 140 : compacto ? 270 : 285;
  const ry = movil ? 228 : compacto ? 185 : 195;
  const anchoEtiqueta = movil ? 136 : 156;
  const corte = movil ? 16 : 20;
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(total, 1);
    return { x: CX + rx * Math.cos(a) + (mov[i]?.dx ?? 0), y: CY + ry * Math.sin(a) + (mov[i]?.dy ?? 0) };
  };
  const posPorId = new Map(visibles.map((n, i) => [n.id, pos(i)]));
  const R = movil ? 66 : 78;
  const circ = 2 * Math.PI * R;
  const avance = resumen.avancePct / 100;
  const fuente = movil ? 15.5 : total > 9 ? 12 : 13.5;

  return (
    <svg className="red-nodos" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Red de nodos de ${resumen.cajita.titulo}`}>
      <defs>
        <marker id="flecha-dep" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="var(--gris-claro)" />
        </marker>
        <radialGradient id="halo-centro">
          <stop offset="0" stopColor="var(--violeta-suave)" />
          <stop offset="1" stopColor="var(--violeta-suave)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={CX} cy={CY} rx={rx} ry={ry} fill="none" stroke="var(--linea)" strokeDasharray="3 8" strokeWidth="1.5" />

      {/* Conexiones del propósito a cada nodo */}
      {visibles.map((n, i) => {
        const p = pos(i);
        const dx = p.x - CX;
        const dy = p.y - CY;
        const L = Math.hypot(dx, dy) || 1;
        const x1 = CX + (dx / L) * (R + 12);
        const y1 = CY + (dy / L) * (R + 12);
        const x2 = p.x - (dx / L) * 38;
        const y2 = p.y - (dy / L) * 38;
        const e = ESTADO[n.estado];
        const activo = completo(n.estado) || n.estado === "fondeado" || n.estado === "entregado";
        return (
          <g key={`l-${n.id}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={e.color} strokeWidth={activo ? 2.6 : 1.8} strokeOpacity={activo ? 0.85 : 0.5} strokeDasharray={activo ? undefined : "5 6"} />
            {activo && <line className="flujo" x1={x2} y1={y2} x2={x1} y2={y1} stroke="#fff" strokeWidth={1.6} strokeDasharray="3 15" strokeLinecap="round" />}
          </g>
        );
      })}

      {/* Dependencias entre nodos */}
      {visibles.flatMap((n) =>
        n.dependeDe
          .filter((d) => posPorId.has(d))
          .map((d) => {
            const a = posPorId.get(d)!;
            const b = posPorId.get(n.id)!;
            const mx = (a.x + b.x) / 2 + (CX - (a.x + b.x) / 2) * 0.35;
            const my = (a.y + b.y) / 2 + (CY - (a.y + b.y) / 2) * 0.35;
            const ang = Math.atan2(b.y - my, b.x - mx);
            const fin = { x: b.x - Math.cos(ang) * 40, y: b.y - Math.sin(ang) * 40 };
            const angIni = Math.atan2(my - a.y, mx - a.x);
            const ini = { x: a.x + Math.cos(angIni) * 38, y: a.y + Math.sin(angIni) * 38 };
            return <path key={`d-${d}-${n.id}`} d={`M${ini.x} ${ini.y} Q${mx} ${my} ${fin.x} ${fin.y}`} fill="none" stroke="var(--gris-claro)" strokeWidth="1.5" markerEnd="url(#flecha-dep)" />;
          }),
      )}

      {/* Propósito en el centro */}
      <circle cx={CX} cy={CY} r={R + 34} fill="url(#halo-centro)" className="respira" style={{ transformOrigin: `${CX}px ${CY}px` }} />
      <circle cx={CX} cy={CY} r={R} fill="var(--tarjeta)" stroke="var(--linea)" strokeWidth="10" />
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={resumen.cajita.color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${circ * avance} ${circ}`} transform={`rotate(-90 ${CX} ${CY})`} />
      <text x={CX} y={CY - 30} textAnchor="middle" className="red-centro-et">{recortar(resumen.cajita.titulo, movil ? 17 : 22)}</text>
      <text x={CX} y={CY + 2} textAnchor="middle" className="red-centro-monto" style={movil ? { fontSize: 23 } : undefined}>{usd(resumen.depositadoUsd)}</text>
      <text x={CX} y={CY + 22} textAnchor="middle" className="red-centro-sub">de {usd(Math.max(resumen.cajita.metaUsd, resumen.totalNodosUsd))}</text>
      <text x={CX} y={CY + 42} textAnchor="middle" className="red-centro-sub fuerte">{resumen.nodosCompletos} de {resumen.nodosTotal} nodos</text>

      {/* Nodos */}
      {visibles.map((n, i) => {
        const p = pos(i);
        const e = ESTADO[n.estado];
        const sel = seleccionado === n.id;
        const abajo = p.y > CY + 20;
        // En el celular el título va en dos líneas, más grande, en vez de cortarse.
        const lineas = movil ? enDosLineas(n.titulo, 15) : [recortar(n.titulo, corte)];
        const extra = (lineas.length - 1) * 18;
        const yTexto = abajo ? p.y + 56 : p.y - 60 - extra;
        const pendiente = ["por_vincular", "entregado"].includes(n.estado);
        return (
          <g
            key={n.id}
            className={"red-nodo aparece" + (onSeleccionar ? " clic" : "")}
            style={{ animationDelay: `${0.15 + i * 0.07}s` }}
            onClick={() => onSeleccionar?.(n.id)}
            role={onSeleccionar ? "button" : undefined}
            tabIndex={onSeleccionar ? 0 : undefined}
            aria-label={`${n.titulo}: ${e.texto}`}
            onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && onSeleccionar?.(n.id)}
          >
            {sel && <circle cx={p.x} cy={p.y} r={44} fill="none" stroke={e.color} strokeWidth="2" strokeDasharray="4 4" className="gira" style={{ transformOrigin: `${p.x}px ${p.y}px` }} />}
            {pendiente && <circle cx={p.x} cy={p.y} r={34} fill="none" stroke={e.color} strokeWidth="2" className="onda" style={{ animationDelay: `${(i % 4) * 0.5}s` }} />}
            <circle className="burbuja-nodo" cx={p.x} cy={p.y} r={34} fill="var(--tarjeta)" stroke={e.color} strokeWidth={sel ? 4 : 3} />
            <circle cx={p.x} cy={p.y} r={26} fill={n.color} opacity="0.13" />
            <IconoSvg nombre={n.icono} x={p.x} y={p.y} tam={24} color={n.color} />
            {completo(n.estado) && (
              <g>
                <circle cx={p.x + 24} cy={p.y - 24} r={10} fill="var(--menta)" />
                <path d={`M${p.x + 19.5} ${p.y - 24} l3 3 l5.5 -6`} stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </g>
            )}
            {n.beneficiario && (
              <g>
                <circle cx={p.x + 25} cy={p.y + 23} r={12} fill={n.beneficiario.color} stroke="var(--tarjeta)" strokeWidth="2.5" />
                <text x={p.x + 25} y={p.y + 27} textAnchor="middle" className="red-iniciales">{iniciales(n.beneficiario.nombre)}</text>
              </g>
            )}
            <rect x={p.x - anchoEtiqueta / 2} y={yTexto - 16} width={anchoEtiqueta} height={40 + extra} rx={10} fill="var(--tarjeta)" opacity="0.9" />
            <text x={p.x} y={yTexto} textAnchor="middle" className="red-nodo-titulo" style={{ fontSize: fuente }}>
              {lineas.map((l, k) => (
                <tspan key={k} x={p.x} dy={k === 0 ? 0 : 18}>{l}</tspan>
              ))}
            </text>
            <text x={p.x} y={yTexto + 18 + extra} textAnchor="middle" className="red-nodo-sub" fill={e.color} style={movil ? { fontSize: 13 } : undefined}>
              {n.montoUsd > 0 ? `${usd(n.montoUsd)} · ` : ""}{e.texto.split(" ·")[0]}
            </text>
          </g>
        );
      })}

      {/* Nodo para crear uno nuevo desde la red */}
      {onNuevo && (() => {
        const p = pos(visibles.length);
        return (
          <g className="red-nodo aparece clic nuevo" style={{ animationDelay: `${0.15 + visibles.length * 0.07}s` }} onClick={onNuevo} role="button" tabIndex={0} aria-label="Crear un nodo nuevo" onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && onNuevo()}>
            <circle cx={p.x} cy={p.y} r={30} fill="var(--violeta-suave)" stroke="var(--violeta)" strokeWidth="2" strokeDasharray="5 5" />
            <path d={`M${p.x - 9} ${p.y} H${p.x + 9} M${p.x} ${p.y - 9} V${p.y + 9}`} stroke="var(--violeta)" strokeWidth="2.6" strokeLinecap="round" />
            <text x={p.x} y={p.y > CY + 20 ? p.y + 50 : p.y - 44} textAnchor="middle" className="red-nodo-titulo" fill="var(--violeta)" style={movil ? { fontSize: 15.5 } : undefined}>Nuevo nodo</text>
          </g>
        );
      })()}
    </svg>
  );
}
