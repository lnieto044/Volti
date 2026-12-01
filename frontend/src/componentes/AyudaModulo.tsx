// «Qué ves aquí»: la primera vez que alguien entra a un módulo, una tarjeta corta le dice qué mirar y qué tocar.
// Se cierra con «Entendido» y se vuelve a abrir con el botón «?» junto al título de cada pantalla.
import { Fragment, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { abrirGuia } from "./Guia";
import { Icono } from "./Icono";

interface Modulo {
  patron: RegExp;
  clave: string;
  nombre: string;
  puntos: string[];
}

/** Textos de cada módulo. El orden importa: las rutas más específicas van primero. */
const MODULOS: Modulo[] = [
  { patron: /^\/$/, clave: "inicio", nombre: "Inicio", puntos: [] }, // el inicio tiene su propia guía de 4 pasos
  {
    patron: /^\/mi-cajita(\/|$)/,
    clave: "mi-cajita",
    nombre: "Mi cajita",
    puntos: [
      "Arriba ves tu cuota. Si tienes una por pagar, aparece «Pagar mi cuota» y la confirmas con tu huella. Nada se debita solo.",
      "Toca «Orden de turnos» y luego a una persona: ves su turno, si ya pagó este mes y cuándo recibe el pozo.",
      "¿Qué pasa si alguien no paga? Toca «¿Y si alguien no paga?» y te lleva a la garantía.",
    ],
  },
  {
    patron: /^\/garantia(\/|$)/,
    clave: "garantia",
    nombre: "Garantía solidaria",
    puntos: [
      "Arriba ves cuánto hay en la reserva del grupo y cuánto se ha usado para cubrir atrasos.",
      "Toca «Simular un atraso»: verás cuánto cubre la reserva y que quien tiene el turno cobra completo. Es solo una prueba, no mueve plata.",
      "Abajo están los 6 pasos de la garantía en orden y el caso real de este mes.",
    ],
  },
  {
    patron: /^\/lider(\/|$)/,
    clave: "lider",
    nombre: "Líder",
    puntos: [
      "El puntaje de 0 a 100 es lo que ve el grupo antes de unirse: cajitas cerradas sin mora, cuotas a tiempo, antigüedad y reclamos.",
      "Más abajo están sus cajitas activas y las que ya cerró.",
      "En «Arma una cajita en 1 minuto» creas una nueva y te queda el link para invitar al grupo.",
    ],
  },
  {
    patron: /^\/familia(\/|$)/,
    clave: "familia",
    nombre: "Cajita familiar",
    puntos: [
      "Un familiar que vive en otro país cubre la cuota de alguien de la familia desde su cuenta Belo, como regalo y sin intereses.",
      "El diagrama muestra el camino: del familiar a la cuota y de ahí al pozo de la cajita.",
      "Es una hoja de ruta: adelantar un turno sería un préstamo y necesitaría licencia.",
    ],
  },
  {
    patron: /^\/seguridad(\/|$)/,
    clave: "seguridad",
    nombre: "Seguridad",
    puntos: [
      "Pega en el verificador un mensaje o una invitación que te llegó: te dice si es seguro o si tiene señales de estafa, como pedirte pagar por fuera.",
      "Revisa tus protecciones activas y las alertas en tiempo real.",
      "En «Dispositivos» puedes revocar uno que no reconozcas.",
    ],
  },
  {
    patron: /^\/conexion(\/|$)/,
    clave: "conexion",
    nombre: "Conexión con Belo",
    puntos: [
      "Qué pone Belo (identidad, cuenta en dólares, cambio y transferencias) y qué agrega VOLTI encima.",
      "Cómo funciona en cada país y el checklist mínimo de cumplimiento.",
      "El estado de las integraciones de la plataforma: base de datos, WhatsApp e IA.",
    ],
  },
  {
    patron: /^\/comparacion(\/|$)/,
    clave: "comparacion",
    nombre: "En qué se diferencia VOLTI",
    puntos: [
      "TandaPlus es una app que ya existe para organizar natilleras: toca «Ver TandaPlus» para abrir su página.",
      "En «Lado a lado» ves la natillera de siempre, TandaPlus y VOLTI en cuatro temas: dónde está la plata, si alguien no paga, varios países y confianza.",
    ],
  },
  {
    patron: /^\/proximos-30-dias(\/|$)/,
    clave: "proximos-30-dias",
    nombre: "Próximos 30 días",
    puntos: [
      "Arriba ves las 4 semanas y cuándo va cada paso.",
      "Cada tarjeta dice qué haremos y qué vamos a medir o decidir en ese paso.",
    ],
  },
  {
    patron: /^\/chat(\/|$)/,
    clave: "chat",
    nombre: "Cómo llega por chat",
    puntos: [
      "Así se ven en WhatsApp la invitación a una cajita familiar y el resumen del mes que la líder comparte en el grupo.",
      "Toca «Abrir el link» para ver lo que ve la persona que recibe la invitación.",
    ],
  },
  {
    patron: /^\/ingreso(\/|$)/,
    clave: "ingreso",
    nombre: "Te llegó plata",
    puntos: [
      "Arriba está el último pago que te llegó del exterior a tu cuenta Belo.",
      "Toca «Dirigir mi ingreso» y elige a qué cajita va una parte.",
      "En «Tus propósitos» ves cuánto llevas de cada meta.",
    ],
  },
  {
    patron: /^\/cajitas\/nueva$/,
    clave: "nueva-cajita",
    nombre: "Crear una cajita",
    puntos: [
      "Paso 1: ponle un propósito y define tu plan: cuánto aportar, cada cuánto y en qué plazo. Puedes usar una plantilla o empezar en blanco.",
      "Paso 2: arma la red de nodos: los pagos, compras y ahorros que necesita tu propósito.",
      "Paso 3: revisa todo y crea la cajita.",
    ],
  },
  {
    patron: /^\/cajitas\/[^/]+$/,
    clave: "red-nodos",
    nombre: "Red de nodos",
    puntos: [
      "Cada círculo es un paso de tu propósito: un servicio, una compra, un ahorro o un hito. El color dice en qué estado está.",
      "Toca un nodo para ver su detalle y quién recibe el pago, o «+ Nuevo nodo» para agregar otro.",
      "En «Plan de ahorro» ves tu aporte programado; «Ejecutar aporte programado ahora» lo aparta.",
    ],
  },
  {
    patron: /^\/cajitas$/,
    clave: "cajitas",
    nombre: "Mis metas",
    puntos: [
      "Cada tarjeta es un propósito con su meta, su avance y su plazo.",
      "Toca una para ver sus pasos, o «+ Nueva meta» para crear otra.",
      "¿Todavía no tienes metas? Toca «Ver como…» y mira un ejemplo real.",
    ],
  },
  {
    patron: /^\/nodos\/[^/]+\/vincular$/,
    clave: "vincular",
    nombre: "¿Quién recibe este pago?",
    puntos: [
      "La IA de Belo recomienda personas de tu red con su afinidad; toca «Ver análisis» para saber por qué.",
      "Envíale la propuesta a quien elijas: el pago queda reservado cuando acepte.",
      "Si es alguien que todavía no está en Belo, invítalo por WhatsApp con un mensaje que puedes ajustar.",
    ],
  },
  {
    patron: /^\/nodos\//,
    clave: "nodo",
    nombre: "Detalle del nodo",
    puntos: [
      "Arriba ves el estado del pago: por vincular, reservado, entregado o liberado.",
      "La lista de verificación es el check que tiene que cumplirse para liberar el pago.",
      "En «Acciones» haces el siguiente paso, por ejemplo «Liberar el pago». El historial guarda cada movimiento.",
    ],
  },
  {
    patron: /^\/por-recibir(\/|$)/,
    clave: "por-recibir",
    nombre: "Por recibir",
    puntos: [
      "Arriba ves cuánto te deben por tu trabajo. Lo «asegurado» ya tiene la plata apartada antes de que empieces.",
      "Si alguien te propone un trabajo, aparece en «Propuestas que te llegaron» y lo aceptas o lo rechazas.",
      "¿Todavía no tienes pagos? Toca «Ver como…» y mira un ejemplo real.",
    ],
  },
  {
    patron: /^\/referidos(\/|$)/,
    clave: "referidos",
    nombre: "Referidos",
    puntos: [
      "Cuántas invitaciones enviaste por WhatsApp y cuántas terminaron en una cuenta nueva.",
      "Tu árbol de referidos y quiénes más invitan en toda la red.",
      "¿Todavía no has invitado a nadie? Toca «Ver como…» y mira un ejemplo real.",
    ],
  },
  {
    patron: /^\/proyectos\/[^/]+$/,
    clave: "proyecto",
    nombre: "Proyecto en común",
    puntos: [
      "«Equipo y reparto» muestra cuánto le toca a cada integrante, incluida la coordinación.",
      "Cada hito pasa por fondeo, entrega y aprobación. Los botones cambian según tu rol: cliente o líder.",
      "Si el cliente no responde en 5 días hábiles, el hito se aprueba solo y el aliado le paga al equipo.",
    ],
  },
  {
    patron: /^\/proyectos$/,
    clave: "proyectos",
    nombre: "Proyectos en común",
    puntos: [
      "Proyectos de varios freelancers para una empresa, con reparto e hitos.",
      "El flujo del dinero muestra cómo cada hito fondeado le paga directo a cada integrante.",
      "Toca un proyecto para ver su equipo y sus hitos.",
    ],
  },
  {
    patron: /^\/movimientos(\/|$)/,
    clave: "movimientos",
    nombre: "Movimientos",
    puntos: [
      "Todo lo que entró y salió: ingresos, aportes, cuotas, pozos y pagos.",
      "Filtra por tipo con los botones de arriba y pasa de página al final.",
    ],
  },
  {
    patron: /^\/datos(\/|$)/,
    clave: "datos",
    nombre: "Datos de la plataforma",
    puntos: [
      "Las 17 colecciones de la demo y cuántos registros tiene cada una.",
      "Toca una colección para ver sus registros y buscar dentro de ella.",
    ],
  },
];

const CLAVE = "volti.ayuda";
/** Con ?guia=0 en la URL (grabaciones de la demo) no se abre nada solo durante la visita. */
const sinAyudaAuto = (() => {
  try {
    return new URLSearchParams(window.location.search).get("guia") === "0";
  } catch {
    return false;
  }
})();
const enMemoria = new Set<string>();

function vistos(): Set<string> {
  try {
    return new Set([...(JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as string[]), ...enMemoria]);
  } catch {
    return new Set(enMemoria);
  }
}
function marcarVisto(clave: string) {
  enMemoria.add(clave);
  try {
    localStorage.setItem(CLAVE, JSON.stringify([...vistos()]));
  } catch {
    /* sin almacenamiento: vale por esta visita */
  }
}

const moduloDe = (ruta: string) => MODULOS.find((m) => m.patron.test(ruta));

/** Pone en negrita los nombres de botones que van entre comillas latinas. */
function resaltar(texto: string) {
  return texto.split(/(«[^»]+»)/).map((parte, i) => (parte.startsWith("«") ? <strong key={i}>{parte}</strong> : <Fragment key={i}>{parte}</Fragment>));
}

/** Tarjeta «Qué ves aquí» arriba de cada módulo (va en el Layout, antes de la pantalla). */
export function AyudaModulo() {
  const ruta = useLocation().pathname;
  const modulo = moduloDe(ruta);
  const [abierto, setAbierto] = useState(false);

  // La primera vez que se entra a cada módulo se abre sola.
  useEffect(() => {
    setAbierto(!!modulo && modulo.puntos.length > 0 && !sinAyudaAuto && !vistos().has(modulo.clave));
  }, [modulo]);

  // El botón «?» junto al título la vuelve a abrir (en el inicio abre la guía de 4 pasos).
  useEffect(() => {
    const abrir = () => {
      if (!modulo?.puntos.length) return abrirGuia();
      setAbierto(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("volti:ayuda", abrir);
    return () => window.removeEventListener("volti:ayuda", abrir);
  }, [modulo]);

  if (!abierto || !modulo) return null;
  const cerrar = () => {
    marcarVisto(modulo.clave);
    setAbierto(false);
  };
  return (
    <section className="ayuda-modulo" aria-label={`Qué ves en ${modulo.nombre}`}>
      <span className="ayuda-icono"><Icono nombre="guia" tam={22} /></span>
      <div className="ayuda-cuerpo">
        <p className="ayuda-titulo"><span>Qué ves aquí</span> {modulo.nombre}</p>
        <ol>
          {modulo.puntos.map((p) => (
            <li key={p}>{resaltar(p)}</li>
          ))}
        </ol>
      </div>
      <button type="button" className="boton chico ayuda-entendido" onClick={cerrar}>Entendido</button>
      <button type="button" className="ayuda-cerrar" onClick={cerrar} aria-label="Cerrar la ayuda">
        <Icono nombre="cerrar" tam={16} />
      </button>
    </section>
  );
}

/** Botón «?» que va junto al título de cada pantalla. */
export function BotonAyuda() {
  const inicio = useLocation().pathname === "/";
  const texto = inicio ? "Ver la guía de la app" : "Qué ves aquí";
  return (
    <button type="button" className="boton-ayuda" onClick={() => window.dispatchEvent(new Event("volti:ayuda"))} aria-label={texto} title={texto}>
      <Icono nombre="guia" tam={18} />
    </button>
  );
}
