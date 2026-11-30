import { useEffect, useState } from "react";
import { api, type AjustesSeguridad, type EstadoSeguridad } from "../api";
import { Aviso, Cargando, Cifra, Stat } from "../componentes/Basicos";
import { Verificador } from "../componentes/Social";
import { hace, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

const PROTECCIONES: { clave: keyof Omit<AjustesSeguridad, "limiteUsd">; titulo: string; texto: (a: AjustesSeguridad) => string }[] = [
  { clave: "passkey", titulo: "Llave de acceso (passkey)", texto: () => "Entras sin contraseña: no se puede robar con phishing." },
  { clave: "biometria", titulo: "Confirmación biométrica", texto: (a) => `Pedida en operaciones mayores a ${usd(a.limiteUsd, true)}.` },
  { clave: "cuarentena", titulo: "Cuarentena de destinatarios nuevos", texto: () => "Tope de US$ 200 las primeras 24 h." },
  { clave: "antiphishing", titulo: "Palabra antiphishing", texto: () => "Aparece en todo correo real; si no está, es falso." },
  { clave: "modoViaje", titulo: "Modo viaje", texto: () => "Avisas antes de viajar para no bloquear tus pagos." },
];

const CAPAS = [
  ["Identidad", "Llaves de acceso (passkeys) y biometría en lugar de contraseñas y códigos SMS, que se pueden robar o interceptar."],
  ["Dispositivos", "Cada dispositivo nuevo necesita aprobación desde uno de confianza; los accesos desde lugares raros se bloquean."],
  ["Transacciones", "Límites por monto, confirmación biométrica sobre ese monto y cuarentena de 24 h para destinatarios nuevos."],
  ["Verificación del destinatario", "Antes de enviar ves el nombre real del titular del belotag o cuenta, para evitar errores y suplantaciones."],
  ["Detección de fraude", "Reglas e IA analizan mensajes, montos y comportamiento en tiempo real; ante una anomalía, se frena y se avisa."],
  ["Datos", "Cifrado en tránsito y en reposo, datos mínimos, y los mensajes que analizas no se guardan."],
  ["Control humano", "La IA alerta y explica, pero nunca mueve plata: cada operación la confirma la persona."],
  ["Auditoría y cumplimiento", "Registro inmutable de cada operación, monitoreo antilavado y estándares del socio regulado (Belo)."],
];

const NIVEL: Record<string, [string, string]> = { bloqueado: ["Bloqueado", "rojo"], atencion: ["Atención", "ambar"], ok: ["OK", "verde"] };

export function Seguridad() {
  const { datos, error, setDatos } = useApi<EstadoSeguridad>("/seguridad");
  const [limite, setLimite] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    if (datos && limite === null) setLimite(datos.ajustes.limiteUsd);
  }, [datos, limite]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const a = datos.ajustes;

  async function ajustar(cambios: Partial<AjustesSeguridad>) {
    try {
      setDatos(await api.patch<EstadoSeguridad>("/seguridad", cambios));
      setAviso(null);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Error");
    }
  }
  async function revocar(id: string) {
    if (!window.confirm("¿Revocar este dispositivo? Tendrá que aprobarse otra vez desde uno de confianza.")) return;
    setDatos(await api.post<EstadoSeguridad>(`/seguridad/dispositivos/${id}/revocar`));
  }

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">Ciberseguridad avanzada</span>
        <h1>Centro de seguridad<BotonAyuda /></h1>
        <p className="muted">Protección en capas para tu cuenta, tus dispositivos y cada cuota, más un verificador de invitaciones con IA.</p>
      </div>
      {aviso && <Aviso tipo="error">{aviso}</Aviso>}

      <div className="stats-cuatro">
        <Stat destacado etiqueta="Nivel de protección" valor={<><Cifra valor={datos.nivel} formato={(v) => String(Math.round(v))} />/100</>} />
        <Stat etiqueta="Amenazas bloqueadas (30 días)" valor={datos.amenazas30d} color="var(--menta)" />
        <Stat etiqueta="Dispositivos de confianza" valor={datos.dispositivosConfianza} />
        <Stat etiqueta="Límite por operación" valor={usd(a.limiteUsd, true)} />
      </div>

      <div className="seguridad-grid">
        <div className="columna">
          <section className="tarjeta">
            <h3>Protecciones activas</h3>
            {PROTECCIONES.map((p) => (
              <label key={p.clave} className="proteccion">
                <div><strong>{p.titulo}</strong><small>{p.texto(a)}</small></div>
                <span className="interruptor-v">
                  <input type="checkbox" checked={a[p.clave]} onChange={(e) => ajustar({ [p.clave]: e.target.checked })} />
                  <span />
                </span>
              </label>
            ))}
            <label className="campo rango" style={{ marginTop: 10 }}>
              <span>Límite por operación sin confirmación extra: {usd(limite ?? a.limiteUsd, true)}</span>
              <input type="range" min={100} max={3000} step={50} value={limite ?? a.limiteUsd} onChange={(e) => setLimite(Number(e.target.value))} onMouseUp={() => limite !== null && limite !== a.limiteUsd && ajustar({ limiteUsd: limite })} onTouchEnd={() => limite !== null && limite !== a.limiteUsd && ajustar({ limiteUsd: limite })} onKeyUp={() => limite !== null && limite !== a.limiteUsd && ajustar({ limiteUsd: limite })} />
            </label>
          </section>
        </div>
        <div className="columna">
          <section className="tarjeta">
            <h3>Alertas en tiempo real</h3>
            {datos.alertas.length ? (
              datos.alertas.slice(0, 5).map((x) => (
                <div key={x.id} className="alerta-item">
                  <div><strong>{x.titulo}</strong><br /><small>{x.detalle} · {hace(x.fecha)}</small></div>
                  <span className={`pildora ${NIVEL[x.nivel][1]}`}>{NIVEL[x.nivel][0]}</span>
                  <div className="que-hacer"><strong>Qué puedes hacer:</strong> {x.accion}</div>
                </div>
              ))
            ) : (
              <p className="muted">Sin alertas. Te avisamos al instante si pasa algo raro.</p>
            )}
          </section>
          <section className="tarjeta">
            <h3>Dispositivos</h3>
            <ul className="lista">
              {datos.dispositivos.map((d) => (
                <li key={d.id}>
                  <div className="lista-texto">
                    <strong>{d.nombre}</strong>
                    <small>{d.lugar} · {hace(d.ultimoAcceso) === "hace un momento" ? "Ahora" : hace(d.ultimoAcceso)}{d.estado === "bloqueado" ? " · bloqueado" : ""}</small>
                  </div>
                  {d.estado === "confianza" ? (
                    <button className="boton secundario chico" onClick={() => revocar(d.id)}>Revocar</button>
                  ) : (
                    <span className="pildora rojo">{d.estado === "revocado" ? "Revocado" : "Sin acceso"}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <details className="tarjeta plegable">
        <summary>Cómo protegemos tu plata <small>8 capas</small></summary>
        <p className="muted">La ciberseguridad es fundamental en una app que mueve dinero entre países: cada capa frena un tipo de ataque distinto.</p>
        <div className="capas">
          {CAPAS.map(([t, x], i) => (
            <div key={t} className="capa">
              <span className="num-circulo">{i + 1}</span>
              <div><strong>{t}</strong><small>{x}</small></div>
            </div>
          ))}
        </div>
      </details>

      <div className="seccion-titulo" id="verificador">
        <div>
          <h2>Verificador de juntas y mensajes con IA</h2>
          <p className="muted" style={{ margin: 0 }}>Pega la invitación o el mensaje que te llegó y te decimos si es de fiar antes de pagar una cuota.</p>
        </div>
      </div>
      <Verificador />
    </>
  );
}
