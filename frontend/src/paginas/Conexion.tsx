import { Aviso, Bandera, Cargando } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { PAISES, PAISES_BELO, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

interface Integraciones {
  conexiones: { belo: string; volti: string; estado: "conectado" | "propuesta" | "se_usa_en_belo" }[];
  whatsapp: { modo: "enlace" | "meta" };
  ia: { activa: boolean };
  baseDatos: "postgres" | "archivo";
}

const ESTADO: Record<string, [string, string]> = {
  conectado: ["Conectado", "verde"],
  propuesta: ["Propuesta", "ambar"],
  se_usa_en_belo: ["Se usa en Belo", ""],
};

/** Checklist mínimo de cumplimiento: qué controla la app y qué queda por validar con Belo. */
const CHECKLIST: [string, boolean][] = [
  ["KYC completo de Belo para cada miembro, incluida la líder, antes de la primera cuota.", true],
  ["Sin miembros anónimos; máximo 12 personas por cajita.", true],
  ["Límites por cuota y por pozo según el perfil de riesgo de Belo en cada país.", true],
  ["Monitoreo AML del origen de los fondos y de patrones raros (muchas cajitas por persona, montos que no cuadran).", true],
  ["Fondos siempre bajo la custodia de Belo: la líder no puede retirar el pozo ni la reserva.", true],
  ["Sin intereses, sin préstamos y sin colectas públicas: solo grupos cerrados por invitación.", true],
  ["Reglas claras antes de unirse: turnos, cascada de atraso y devolución de la reserva.", true],
  ["Consentimiento: cada cuota la confirma la persona; nada se debita solo.", true],
  ["Datos mínimos: el grupo solo ve el nombre y el estado de pago de cada miembro.", true],
  ["Registro inmutable de cada movimiento para auditoría.", true],
  ["Validar con el equipo legal de Belo, país por país, que la cajita no se considere captación de ahorro del público ni financiamiento participativo.", false],
];

interface Diagnostico {
  ok: boolean;
  numero?: string;
  nombreVerificado?: string;
  calidad?: string;
  verificacion?: string;
  estado?: string;
  error?: string;
}

const CALIDAD: Record<string, [string, string]> = { GREEN: ["Calidad alta", "verde"], YELLOW: ["Calidad media", "ambar"], RED: ["Calidad baja", "rojo"] };

export function Conexion() {
  const { datos, error } = useApi<Integraciones>("/integraciones");
  const diag = useApi<Diagnostico>(datos?.whatsapp.modo === "meta" ? "/integraciones/whatsapp/diagnostico" : null);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">VOLTI · Conexión con Belo</span>
        <h1>VOLTI no repite a Belo: se conecta<BotonAyuda /></h1>
        <p className="muted">Belo ya mueve, cambia y protege tu plata. VOLTI agrega encima lo único que falta: ahorrar en grupo con turnos, garantía y reputación.</p>
      </div>

      <section className="tarjeta">
        <div className="conexion-grid">
          <div>
            <span className="opcion-numero">Lo pone Belo</span>
            <div style={{ marginTop: 10 }}>
              {datos.conexiones.map((c) => <div key={c.belo} className="capacidad">{c.belo}</div>)}
            </div>
          </div>
          <div className="volti-centro">
            <img src="/logo.svg" alt="" />
            VOLTI
          </div>
          <div>
            <span className="opcion-numero">Lo agrega VOLTI</span>
            <div style={{ marginTop: 10 }}>
              {datos.conexiones.map((c) => (
                <div key={c.volti} className="agrega">
                  <span>{c.volti}</span>
                  <span className={`pildora ${ESTADO[c.estado][1]}`}>{ESTADO[c.estado][0]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="dos-tarjetas">
        <section className="tarjeta">
          <h3>Lo que VOLTI no hace (ya lo hace Belo)</h3>
          <ul className="lista-puntos">
            <li>Enviar plata, pagar con QR o Pix, usar la tarjeta y comprar dólares digitales: se hacen en la app de Belo.</li>
            <li>Abrir cuentas y verificar identidad: VOLTI usa el KYC de Belo, no pide datos de nuevo.</li>
            <li>Custodiar fondos: la plata de la cajita nunca sale de Belo; la líder no la puede mover.</li>
          </ul>
        </section>
        <section className="tarjeta">
          <h3>Lo nuevo que agrega VOLTI</h3>
          <ul className="lista-puntos">
            <li>Cajitas de 5 a 12 personas con líder, meta y turnos visibles.</li>
            <li>Reserva solidaria y cascada cuando alguien se atrasa.</li>
            <li>Puntaje de la líder e historial de cumplimiento de cada miembro.</li>
            <li>Verificador de estafas de juntas con IA.</li>
            <li>Alta de familiares sin banco desde un link.</li>
            <li>Cajitas con intención y Project Pool para proyectos de freelancers.</li>
          </ul>
        </section>
      </div>

      <div className="dos-tarjetas" style={{ marginTop: 18 }}>
        <section className="tarjeta">
          <h3>Checklist mínimo de cumplimiento</h3>
          <p className="muted chico">Sin duplicar los procesos de Belo, la cajita exige como mínimo:</p>
          <ul className="check-cumplimiento">
            {CHECKLIST.map(([t, ok]) => (
              <li key={t}>
                <span className={ok ? "ok" : "pend"}><Icono nombre={ok ? "check" : "reloj"} tam={16} /></span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="tarjeta">
          <h3>Integraciones de la plataforma</h3>
          <ul className="lista">
            <li>
              <span className="icono-mov entra"><Icono nombre="chat" tam={18} /></span>
              <div className="lista-texto">
                <strong>WhatsApp</strong>
                <small>
                  {datos.whatsapp.modo !== "meta"
                    ? "Enlace directo: la persona elige el contacto y envía desde su WhatsApp"
                    : !diag.datos
                      ? "API de WhatsApp Business (Meta) · comprobando la conexión…"
                      : diag.datos.ok
                        ? `WhatsApp Business ${diag.datos.numero ?? ""}${diag.datos.nombreVerificado ? ` · ${diag.datos.nombreVerificado}` : ""} · plantilla aprobada e invitaciones automáticas`
                        : `No se pudo conectar con Meta: ${diag.datos.error}`}
                </small>
              </div>
              {datos.whatsapp.modo === "meta" && diag.datos?.ok && diag.datos.calidad && CALIDAD[diag.datos.calidad] && (
                <span className={`pildora ${CALIDAD[diag.datos.calidad][1]}`}>{CALIDAD[diag.datos.calidad][0]}</span>
              )}
              <span className={`pildora ${datos.whatsapp.modo === "meta" ? (diag.datos?.ok === false ? "rojo" : "verde") : ""}`}>
                {datos.whatsapp.modo === "meta" ? (diag.datos?.ok === false ? "Revisar" : "Meta conectado") : "Enlace"}
              </span>
            </li>
            <li>
              <span className="icono-mov entra"><Icono nombre="ia" tam={18} /></span>
              <div className="lista-texto"><strong>Verificador de estafas</strong><small>{datos.ia.activa ? "IA (Claude) con reglas de respaldo" : "Reglas de detección (se suma la IA al cargar la clave)"}</small></div>
              <span className={`pildora ${datos.ia.activa ? "verde" : ""}`}>{datos.ia.activa ? "IA + reglas" : "Reglas"}</span>
            </li>
            <li>
              <span className="icono-mov entra"><Icono nombre="datos" tam={18} /></span>
              <div className="lista-texto"><strong>Base de datos</strong><small>{datos.baseDatos === "postgres" ? "PostgreSQL en la nube, con registro de cada cambio" : "Archivo local del servidor"}</small></div>
              <span className={`pildora ${datos.baseDatos === "postgres" ? "verde" : ""}`}>{datos.baseDatos === "postgres" ? "PostgreSQL" : "Local"}</span>
            </li>
          </ul>
          <p className="muted chico" style={{ marginTop: 10 }}>Las capacidades de Belo se integran por sus servicios; los nombres de los endpoints son ilustrativos porque Belo no publicó una API.</p>
        </section>
      </div>

      <section className="tarjeta" style={{ marginTop: 18 }}>
        <h3>Cómo funciona en cada país</h3>
        <div className="tabla-envoltura">
          <table className="tabla">
            <thead><tr><th>País</th><th>Moneda</th><th>Nombre local</th><th>Cómo aporta en Belo</th><th>A confirmar con Belo</th></tr></thead>
            <tbody>
              {PAISES_BELO.map((p) => (
                <tr key={p}>
                  <td data-l="País"><Bandera pais={p} /> {PAISES[p].nombre}</td>
                  <td data-l="Moneda">{PAISES[p].moneda}</td>
                  <td data-l="Nombre local">{PAISES[p].local}</td>
                  <td data-l="Cómo aporta">{PAISES[p].aporta}</td>
                  <td data-l="A confirmar">{PAISES[p].confirmar}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
