import { Icono } from "../componentes/Icono";
import { BotonAyuda } from "../componentes/AyudaModulo";

/** Una fila de la comparación: la natillera de siempre, TandaPlus y VOLTI. */
const FILAS: { tema: string; cuaderno: string; tandaplus: string; volti: string }[] = [
  {
    tema: "¿Dónde está la plata?",
    cuaderno: "En manos de quien recoge, en efectivo o en su cuenta.",
    tandaplus: "Fuera de la app: «la plata se mueve entre los socios y la app nunca la recibe ni la guarda».",
    volti: "Dentro de Belo y su aliado regulado. Ni la líder puede sacarla por fuera.",
  },
  {
    tema: "Si alguien no paga",
    cuaderno: "El grupo pierde o alguien pone de su bolsillo.",
    tandaplus: "Multa automática (plan Pro). Si alguien se sale, «lo decide el grupo»: el organizador pone, los demás aportan más o la tanda se acorta.",
    volti: "La reserva solidaria cubre la cuota y quien tiene el turno recibe el pozo completo. Sin multas ni intereses.",
  },
  {
    tema: "Personas en varios países",
    cuaderno: "Difícil: cada uno manda plata por su lado.",
    tandaplus: "Sí, con familia en otro país, pero la app no mueve ni convierte la plata: «quien vive en otro país hace su conversión por su lado» y paga la comisión del envío.",
    volti: "Cada persona paga desde su país y en su moneda; Belo convierte una sola vez y la cuota queda fija en dólares digitales.",
  },
  {
    tema: "Confianza antes de unirte",
    cuaderno: "De palabra.",
    tandaplus: "Comprobantes y página pública con números y reglas. No menciona verificación de identidad.",
    volti: "Identidad verificada por Belo, puntaje visible de la líder y un verificador con IA para invitaciones falsas.",
  },
];

export function Comparacion() {
  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Cómo funciona VOLTI · Lo que ya existe</span>
        <h1>En qué se diferencia VOLTI<BotonAyuda /></h1>
        <p className="muted">
          Para organizar una natillera ya existen apps. Comparamos VOLTI con <strong>TandaPlus</strong>, la más parecida que encontramos en Colombia, usando lo que dice su propia página.
        </p>
      </div>

      <section className="tarjeta comparacion-existe">
        <div className="fila-entre">
          <div>
            <span className="opcion-numero">La solución que ya existe</span>
            <h3>TandaPlus · natilleras y tandas sin libreta ni Excel</h3>
          </div>
          <a className="boton secundario" href="https://tandaplus.com/tandas-en-colombia/" target="_blank" rel="noopener noreferrer">
            Ver TandaPlus <Icono nombre="flecha" tam={16} />
          </a>
        </div>
        <p className="muted">Registra los pagos con su comprobante, manda recordatorios por WhatsApp y, en el plan Pro, calcula multas. Es gratis hasta 10 personas.</p>
        <blockquote className="cita-fuente">
          «La plataforma no maneja dinero ni actúa como intermediario financiero.»
          <small>tandaplus.com/tandas-en-colombia</small>
        </blockquote>
        <p className="comparacion-conclusion">
          <Icono nombre="alerta" tam={18} />
          <span>Ordena las cuentas, pero el riesgo de fondo sigue igual: la plata pasa por manos de quien recoge, y si alguien no paga el grupo tiene que resolverlo por su cuenta.</span>
        </p>
      </section>

      <section className="tarjeta">
        <h3>Lado a lado</h3>
        <div className="tabla-envoltura">
          <table className="tabla tabla-comparacion">
            <thead>
              <tr><th>Tema</th><th>Natillera de siempre</th><th>TandaPlus</th><th className="col-volti">VOLTI</th></tr>
            </thead>
            <tbody>
              {FILAS.map((f) => (
                <tr key={f.tema}>
                  <td data-l="Tema"><strong>{f.tema}</strong></td>
                  <td data-l="Natillera de siempre">{f.cuaderno}</td>
                  <td data-l="TandaPlus">{f.tandaplus}</td>
                  <td data-l="VOLTI" className="col-volti">{f.volti}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dos-tarjetas">
        <section className="tarjeta">
          <h3>Lo que TandaPlus hace bien</h3>
          <p className="muted">Ya resuelve el orden: recordatorios, comprobantes y una página que todos pueden ver. Y es gratis para empezar. VOLTI se enfoca en lo que queda pendiente: dónde está la plata y qué pasa cuando alguien falla.</p>
        </section>
        <section className="tarjeta">
          <h3>Otras que encontramos</h3>
          <ul className="lineas">
            <li><a href="https://natillerapp.com/" target="_blank" rel="noopener noreferrer">Natillerapp</a><span>Lleva las cuentas y presta entre socios con interés.</span></li>
            <li><a href="https://natillera.com.co/" target="_blank" rel="noopener noreferrer">Natillera.com.co</a><span>«NO manejamos dinero»: solo registro.</span></li>
          </ul>
        </section>
      </div>

      <p className="muted chico">
        Fuentes de TandaPlus:{" "}
        <a href="https://tandaplus.com/tandas-en-colombia/" target="_blank" rel="noopener noreferrer">natilleras en Colombia</a>,{" "}
        <a href="https://tandaplus.com/tanda-a-distancia/" target="_blank" rel="noopener noreferrer">tanda a distancia</a> y{" "}
        <a href="https://tandaplus.com/que-pasa-si-alguien-se-sale-de-la-tanda/" target="_blank" rel="noopener noreferrer">si alguien se sale de la tanda</a>.
        Revisado el 1 de diciembre de 2026. VOLTI es un prototipo del hackathon «Plata sin fronteras».
      </p>
    </>
  );
}
