import { useState } from "react";
import { usuarioSesion, type Coleccion, type Pagina, type ResumenDatos } from "../api";
import { Aviso, Cargando } from "../componentes/Basicos";
import { useSesion } from "../sesion";
import { fecha, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const COLUMNAS: Record<Coleccion, string[]> = {
  usuarios: ["id", "nombre", "rol", "ciudad", "pais", "habilidades", "calificacion", "saldoUsd", "invitadoPor"],
  contactos: ["id", "usuarioId", "contactoId", "origen", "fuerza"],
  cajitas: ["id", "duenoId", "titulo", "categoria", "metaUsd", "depositadoUsd", "fechaObjetivo", "estado"],
  nodos: ["id", "cajitaId", "titulo", "tipo", "habilidad", "montoUsd", "estado", "beneficiarioId", "dependeDe"],
  propuestas: ["id", "nodoId", "freelancerId", "montoUsd", "puntaje", "estado", "creadaEn"],
  invitaciones: ["id", "codigo", "invitadorId", "nombre", "oficio", "tono", "estado", "creadaEn"],
  movimientos: ["id", "usuarioId", "tipo", "montoUsd", "fecha", "descripcion"],
  grupos: ["id", "nombre", "tipo", "liderId", "cuotaUsd", "reservaPct", "personas", "estado", "turnoActual"],
  miembros: ["id", "grupoId", "usuarioId", "turno", "moneda", "estado", "unidoEn"],
  cuotas: ["id", "grupoId", "usuarioId", "periodo", "montoUsd", "reservaUsd", "estado", "moneda", "vence"],
  entregas: ["id", "grupoId", "periodo", "usuarioId", "montoUsd", "descuentoUsd", "fecha"],
  alertas: ["id", "usuarioId", "titulo", "detalle", "nivel", "fecha"],
  dispositivos: ["id", "usuarioId", "nombre", "lugar", "estado", "ultimoAcceso"],
  verificaciones: ["id", "usuarioId", "riesgo", "senales", "motor", "origen", "fecha"],
  pools: ["id", "nombre", "clienteId", "liderId", "presupuestoCop", "duracionMeses", "estado", "comisionPct"],
  integrantes: ["id", "poolId", "usuarioId", "rol", "porcentaje", "coordinacionPct", "llaveBreB", "aceptado"],
  hitos: ["id", "poolId", "numero", "titulo", "montoCop", "estado", "comisionCop", "fechaLimite"],
};

const celda = (v: unknown) => {
  if (v === undefined || v === null || v === "") return "—";
  if (Array.isArray(v)) return v.join(", ") || "—";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fecha(v);
  if (typeof v === "number") return v.toLocaleString("es-CO");
  return String(v);
};

export function Datos() {
  const { refrescar } = useSesion();
  const resumen = useApi<ResumenDatos>("/datos");
  const [coleccion, setColeccion] = useState<Coleccion>("nodos");
  const [pagina, setPagina] = useState(1);
  const [q, setQ] = useState("");
  const tabla = useApi<Pagina<Record<string, unknown>>>(`/datos/${coleccion}?pagina=${pagina}&tam=12${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const [reiniciando, setReiniciando] = useState(false);

  if (resumen.error) return <Aviso tipo="error">{resumen.error}</Aviso>;
  if (!resumen.datos) return <Cargando />;
  const paginas = tabla.datos ? Math.max(1, Math.ceil(tabla.datos.total / tabla.datos.tam)) : 1;

  async function reiniciar() {
    if (!window.confirm("¿Restaurar los datos iniciales? Se pierden los cambios hechos desde entonces.")) return;
    setReiniciando(true);
    const intentar = (clave?: string) =>
      fetch("/api/datos/reiniciar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-usuario-id": usuarioSesion(), ...(clave ? { "x-clave-admin": clave } : {}) },
        body: "{}",
      });
    let r = await intentar();
    if (r.status === 403) {
      const clave = window.prompt("Clave de administración para restaurar los datos:") ?? "";
      r = clave ? await intentar(clave) : r;
    }
    if (!r.ok) window.alert((await r.json().catch(() => ({}))).error ?? "No se pudieron restaurar los datos.");
    await Promise.all([resumen.recargar(), tabla.recargar(), refrescar()]);
    setReiniciando(false);
  }
  return (
    <>
      <div className="cabecera-pagina fila-entre">
        <div>
          <span className="etiqueta">Base de datos · {resumen.datos.colecciones.length} colecciones</span>
          <h1>Datos de la plataforma<BotonAyuda /></h1>
          <p className="muted">{resumen.datos.total.toLocaleString("es-CO")} registros: personas, contactos, cajitas, nodos, propuestas, invitaciones y movimientos. Actualizado el {fecha(resumen.datos.meta.generadoEn)}.</p>
        </div>
        <button className="boton secundario" onClick={reiniciar} disabled={reiniciando}>{reiniciando ? "Restaurando…" : "Restaurar datos"}</button>
      </div>

      <div className="grilla-colecciones">
        {resumen.datos.colecciones.map((c) => (
          <button key={c.nombre} className={"tarjeta coleccion" + (coleccion === c.nombre ? " activa" : "")} onClick={() => { setColeccion(c.nombre); setPagina(1); setQ(""); }}>
            <strong>{c.registros}</strong>
            <span>{c.nombre}</span>
            <small>{c.descripcion}</small>
          </button>
        ))}
      </div>

      <section className="tarjeta">
        <div className="fila-entre">
          <h3>{coleccion}</h3>
          <input className="buscador" placeholder="Buscar…" value={q} onChange={(e) => { setQ(e.target.value); setPagina(1); }} />
        </div>
        {tabla.error && <Aviso tipo="error">{tabla.error}</Aviso>}
        {!tabla.datos ? (
          <Cargando />
        ) : (
          <>
            <div className="tabla-envoltura">
              <table className="tabla compacta">
                <thead><tr>{COLUMNAS[coleccion].map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>
                  {tabla.datos.items.map((f, i) => (
                    <tr key={String(f.id ?? i)}>
                      {COLUMNAS[coleccion].map((c) => <td key={c} data-l={c}>{celda(f[c])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="paginacion">
              <span className="muted chico">{tabla.datos.total} registros</span>
              <div className="botones">
                <button className="boton secundario chico" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
                <span className="chico">{pagina} de {paginas}</span>
                <button className="boton secundario chico" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
              </div>
            </div>
          </>
        )}
        <p className="muted chico">Exportables en CSV (backend/data/csv).</p>
      </section>
    </>
  );
}
