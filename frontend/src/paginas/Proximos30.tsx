import { BotonAyuda } from "../componentes/AyudaModulo";
import { Icono, type NombreIcono } from "../componentes/Icono";

/** Lo que haría el equipo con VOLTI en los próximos 30 días (reto del hackathon). */
export const PLAN_30: { semanas: string; desde: number; hasta: number; titulo: string; texto: string; medimos: string; icono: NombreIcono }[] = [
  {
    semanas: "Semanas 1 y 2",
    desde: 1,
    hasta: 2,
    titulo: "Probarlo con natilleras reales",
    texto: "Con 3 grupos reales, al menos uno con un familiar en otro país, usando datos de prueba y sin plata real. Partimos de lo que ya aprendimos en la entrevista y en la prueba con usuarios.",
    medimos: "Si entienden la reserva solidaria, si pagan la cuota sin ayuda y si confiarían en dejar la plata en Belo.",
    icono: "familia",
  },
  {
    semanas: "Semanas 2 y 3",
    desde: 2,
    hasta: 3,
    titulo: "Validar con Belo el modelo legal y técnico",
    texto: "Confirmar con su equipo de cumplimiento que el pozo y la reserva quedan siempre en su aliado regulado, para que VOLTI nunca capte dinero.",
    medimos: "Con qué servicios conectarnos en pruebas (identidad, cuenta en dólares y transferencias) y en qué país arrancar.",
    icono: "escudo",
  },
  {
    semanas: "Semanas 3 y 4",
    desde: 3,
    hasta: 4,
    titulo: "Ajustar y lanzar un piloto cerrado",
    texto: "Corregir lo que falle en las pruebas, dejar la invitación por WhatsApp y el pago de la cuota en dos toques, y abrir una lista de espera.",
    medimos: "Meta: que el 90 % de las cuotas del piloto se paguen a tiempo, y cuántas veces hizo falta la reserva.",
    icono: "rayo",
  },
];

export function Proximos30() {
  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Cómo funciona VOLTI · Lo que sigue</span>
        <h1>Lo que haremos en los próximos 30 días<BotonAyuda /></h1>
        <p className="muted">Tres pasos para pasar del prototipo a un piloto con natilleras reales, sin mover plata real hasta tener el visto bueno de Belo.</p>
      </div>

      <section className="tarjeta plan-linea" aria-label="Las 4 semanas">
        <div className="plan-semanas">
          {[1, 2, 3, 4].map((s) => <span key={s}>Semana {s}</span>)}
        </div>
        {PLAN_30.map((p, i) => (
          <div key={p.titulo} className="plan-barra-fila">
            <span className="plan-barra" style={{ gridColumn: `${p.desde} / ${p.hasta + 1}` }}>{i + 1}. {p.titulo}</span>
          </div>
        ))}
      </section>

      <div className="plan-pasos">
        {PLAN_30.map((p, i) => (
          <section key={p.titulo} className="tarjeta plan-paso">
            <div className="plan-cabeza">
              <span className="num-circulo">{i + 1}</span>
              <span className="pildora">{p.semanas}</span>
              <span className="plan-icono"><Icono nombre={p.icono} tam={20} /></span>
            </div>
            <h3>{p.titulo}</h3>
            <p className="muted">{p.texto}</p>
            <p className="plan-medimos"><strong>Qué medimos o decidimos:</strong> {p.medimos}</p>
          </section>
        ))}
      </div>

      <p className="muted chico">Las cifras (3 grupos, 90 % a tiempo) son metas propuestas por el equipo. VOLTI es un prototipo del hackathon «Plata sin fronteras».</p>
    </>
  );
}
