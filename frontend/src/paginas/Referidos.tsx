import { Link } from "react-router-dom";
import type { NodoReferido, Referidos as DatosReferidos, UsuarioPublico } from "../api";
import { Avatar, Aviso, Cargando, Stat } from "../componentes/Basicos";
import { NOMBRE_HABILIDAD, fecha, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";
import { VacioConEjemplo } from "../componentes/Vacio";
import { useSesion } from "../sesion";

function Arbol({ nodo, nivel = 0 }: { nodo: NodoReferido; nivel?: number }) {
  return (
    <li>
      <div className={"arbol-persona" + (nivel === 0 ? " raiz" : "")}>
        <Avatar usuario={nodo.usuario} tam={nivel === 0 ? 40 : 32} />
        <div>
          <strong>{nodo.usuario.nombre}</strong>
          <small>{nodo.usuario.habilidades.length ? nodo.usuario.habilidades.map((h) => NOMBRE_HABILIDAD[h]).join(", ") : "Ahorrador"} · {nodo.invitados.length} invitados</small>
        </div>
      </div>
      {nodo.invitados.length > 0 && (
        <ul>
          {nodo.invitados.map((h) => <Arbol key={h.usuario.id} nodo={h} nivel={nivel + 1} />)}
        </ul>
      )}
    </li>
  );
}

export function Referidos() {
  const { datos, error } = useApi<DatosReferidos>("/referidos");
  const { usuario } = useSesion();
  const vacio = !!datos && datos.resumen.enviadas === 0;
  const ejemplos = useApi<UsuarioPublico[]>(vacio ? "/ejemplos/referidos" : null);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { resumen, arbol, ranking, invitaciones } = datos;

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Red de referidos</span>
        <h1>Personas que sumaste a Belo<BotonAyuda /></h1>
        <p className="muted">Cada invitación por WhatsApp que termina en una cuenta nueva hace crecer la red. Belo puede premiar las invitaciones aceptadas con sus recompensas.</p>
      </div>

      {vacio ? (
        <VacioConEjemplo
          titulo={`${usuario?.nombre.split(" ")[0] ?? "Hola"}, todavía no has invitado a nadie`}
          texto="Cuando invitas a alguien por WhatsApp a cobrar o ahorrar contigo y abre su cuenta Belo, aparece aquí. Así ves a quién sumaste."
          pasos={[
            ["Invitas desde un pago", "En un paso de tu meta toca «¿Quién recibe este pago?» y luego «Invitar por WhatsApp»."],
            ["La persona abre su cuenta", "Con el link entra a Belo sin banco y queda conectada contigo."],
            ["Ves crecer tu red", "Aquí aparecen tus invitaciones, quién aceptó y a quién invitó cada persona."],
          ]}
          ejemplos={ejemplos.datos ?? []}
        />
      ) : (
        <div className="stats-grid cuatro">
          <Stat destacado etiqueta="Invitaciones enviadas" valor={resumen.enviadas} />
          <Stat etiqueta="Aceptadas" valor={resumen.aceptadas} color="var(--menta)" sub={`${resumen.conversionPct}% de conversión`} />
          <Stat etiqueta="Abiertas, sin aceptar" valor={resumen.abiertas} />
          <Stat etiqueta="Vencidas" valor={resumen.vencidas} />
        </div>
      )}

      <div className={vacio ? "" : "dos-columnas"}>
        {!vacio && <section className="tarjeta">
          <h3>Tu árbol de referidos</h3>
          {arbol.invitados.length ? (
            <ul className="arbol"><Arbol nodo={arbol} /></ul>
          ) : (
            <p className="muted">Todavía nadie aceptó tus invitaciones. Invita desde un nodo: «¿Quién recibe este pago?» → «Invitar por WhatsApp».</p>
          )}
        </section>}
        <section className="tarjeta">
          <h3>Quiénes más invitan (toda la red)</h3>
          <ol className="ranking">
            {ranking.map((r, i) => (
              <li key={r.usuario.id}>
                <span className="posicion">{i + 1}</span>
                <Avatar usuario={r.usuario} tam={32} />
                <div className="lista-texto"><strong>{r.usuario.nombre}</strong><small>{r.enviadas} enviadas</small></div>
                <span className="pildora verde">{r.aceptadas} aceptadas</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {invitaciones.length > 0 && (
        <section className="tarjeta">
          <h3>Tus invitaciones</h3>
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead><tr><th>Persona</th><th>Oficio</th><th>Fecha</th><th>Código</th><th>Estado</th></tr></thead>
              <tbody>
                {invitaciones.map((i) => (
                  <tr key={i.id}>
                    <td data-l="Persona"><strong>{i.nombre}</strong></td>
                    <td data-l="Oficio">{NOMBRE_HABILIDAD[i.oficio]}</td>
                    <td data-l="Fecha">{fecha(i.creadaEn)}</td>
                    <td data-l="Código"><Link to={`/unirse/${i.codigo}`}>{i.codigo}</Link></td>
                    <td data-l="Estado"><span className={"pildora " + (i.estado === "aceptada" ? "verde" : i.estado === "vencida" ? "gris" : "")}>{i.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
