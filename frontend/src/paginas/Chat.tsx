import { useState } from "react";
import { Link } from "react-router-dom";
import { type Grupo, type ResumenGrupo, type UsuarioPublico } from "../api";
import { Aviso, Cargando } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { iniciales, usd, useApi } from "../util";
import { BotonAyuda } from "../componentes/AyudaModulo";

interface TextosChat {
  invitacion: string;
  resumen: string;
  link: string;
  grupo: Grupo;
  lider: UsuarioPublico;
}

function Copiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="boton secundario chico" onClick={async () => { await navigator.clipboard.writeText(texto).catch(() => undefined); setOk(true); setTimeout(() => setOk(false), 1600); }}>
      <Icono nombre="copiar" tam={16} /> {ok ? "¡Copiado!" : "Copiar"}
    </button>
  );
}

/** Vista 9: cómo se ven los links de VOLTI en un chat de mensajería. */
export function Chat() {
  const grupos = useApi<ResumenGrupo[]>("/grupos");
  const familiar = grupos.datos?.find((g) => g.grupo.tipo === "familia" && g.grupo.estado !== "cerrada");
  const freelancers = grupos.datos?.find((g) => g.grupo.tipo === "freelancers" && g.grupo.estado === "activa");
  const inv = useApi<TextosChat>(familiar ? `/grupos/${familiar.grupo.id}/chat` : null);
  const res = useApi<TextosChat>(freelancers ? `/grupos/${freelancers.grupo.id}/chat` : null);

  if (grupos.error) return <Aviso tipo="error">{grupos.error}</Aviso>;
  if (!grupos.datos) return <Cargando />;

  return (
    <>
      <div className="cabecera-pagina">
        <span className="etiqueta">VOLTI · Cómo llega por chat</span>
        <h1>Los links de VOLTI en una conversación<BotonAyuda /></h1>
        <p className="muted">La invitación a la cajita familiar que recibe Rosa y el resumen del mes que la líder comparte en el grupo de freelancers. Se envían desde tu propio WhatsApp.</p>
      </div>
      {!familiar && !freelancers && <Aviso>Únete o arma una cajita para compartir su invitación y su resumen.</Aviso>}

      <div className="telefonos">
        {inv.datos && (
          <div>
            <h3 style={{ textAlign: "center" }}>Invitación a la cajita familiar</h3>
            <div className="telefono">
              <div className="chat-cabecera">
                <span className="avatar" style={{ background: "#e0679a", width: 36, height: 36 }}>R</span>
                <div><strong>Mamá Rosa</strong><small>en línea</small></div>
              </div>
              <div className="chat-cuerpo">
                <span className="dia-chat">HOY</span>
                <div className="burbuja">
                  <p>Mamá, ¡ya armé la cajita de la familia! 💜 Ahorramos todos juntos y cada mes a alguien le toca el pozo.</p>
                  <span className="hora">19:02 ✓✓</span>
                </div>
                <div className="burbuja">
                  <div className="vista-enlace">
                    <div className="vista-enlace-img">
                      <span><small>Cajita familiar</small><strong>{usd(inv.datos.grupo.cuotaUsd)} al mes</strong></span>
                      <img src="/logo.svg" alt="" width={34} height={34} />
                    </div>
                    <div className="vista-enlace-texto">
                      <b>{inv.datos.lider.nombre.split(" ")[0]} te invita a «{inv.datos.grupo.nombre}»</b>
                      <small>{inv.datos.grupo.personas} personas · sin banco · {inv.datos.link.replace(/^https?:\/\//, "").split("/")[0]}</small>
                    </div>
                  </div>
                  {inv.datos.invitacion.split("\n").filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}
                  <span className="hora">19:03 ✓✓</span>
                </div>
                <div className="burbuja entrante">
                  <p>¿Y si no tengo banco, hija? 🤔</p>
                  <span className="hora" style={{ color: "#8696a0" }}>19:05</span>
                </div>
                <div className="burbuja">
                  <p>No hace falta: te creas la cuenta con tu DNI, una selfie y tu huella en unos minutos. Y cada cuota la confirmas tú. 🙌</p>
                  <span className="hora">19:06 ✓✓</span>
                </div>
              </div>
              <div className="telefono-pie">
                <a className="boton menta chico" href={`https://wa.me/?text=${encodeURIComponent(inv.datos.invitacion)}`} target="_blank" rel="noopener noreferrer"><Icono nombre="chat" tam={16} /> Enviar por WhatsApp</a>
                <Copiar texto={inv.datos.invitacion} />
                <Link className="boton secundario chico" to={`/unirse-cajita/${inv.datos.grupo.codigo}`}>Abrir el link</Link>
              </div>
            </div>
          </div>
        )}

        {res.datos && (
          <div>
            <h3 style={{ textAlign: "center" }}>Resumen en el grupo de freelancers</h3>
            <div className="telefono">
              <div className="chat-cabecera">
                <span className="avatar" style={{ background: "#5b3df5", width: 36, height: 36 }}>{iniciales(res.datos.grupo.nombre)}</span>
                <div><strong>{res.datos.grupo.nombre}</strong><small>{res.datos.grupo.personas} participantes</small></div>
              </div>
              <div className="chat-cuerpo">
                <span className="dia-chat">HOY</span>
                <div className="burbuja entrante">
                  <span className="autor">{res.datos.lider.nombre} · líder</span>
                  {res.datos.resumen.split("\n").filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}
                  <span className="hora" style={{ color: "#8696a0" }}>20:15</span>
                </div>
                <div className="reacciones">👏 💜 🙌</div>
                <div className="burbuja">
                  <p>¡Gracias, {res.datos.lider.nombre.split(" ")[0]}! Ya me llegó el pozo 🎉</p>
                  <span className="hora">20:17 ✓✓</span>
                </div>
              </div>
              <div className="telefono-pie">
                <a className="boton menta chico" href={`https://wa.me/?text=${encodeURIComponent(res.datos.resumen)}`} target="_blank" rel="noopener noreferrer"><Icono nombre="chat" tam={16} /> Compartir en el grupo</a>
                <Copiar texto={res.datos.resumen} />
                <Link className="boton secundario chico" to="/mi-cajita">Ver la cajita</Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
