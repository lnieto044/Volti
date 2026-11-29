import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type EstadoNodo, type IconoNodo, type Invitacion, type ItemChecklist, type UsuarioPublico } from "../api";
import { Avatar, Aviso, Cargando, Estado } from "../componentes/Basicos";
import { Icono } from "../componentes/Icono";
import { Logo } from "../componentes/Layout";
import { useSesion } from "../sesion";
import { CATEGORIA, NOMBRE_HABILIDAD, fecha, usd } from "../util";

interface VistaInvitacion {
  invitacion: Invitacion;
  invitador: UsuarioPublico;
  cajita: { id: string; titulo: string; categoria: keyof typeof CATEGORIA; descripcion: string; color: string; custodio: string };
  nodo?: { id: string; titulo: string; montoUsd: number; fechaLimite: string; condicion: string; estado: EstadoNodo; checklist: ItemChecklist[] };
  red: { id: string; titulo: string; estado: EstadoNodo; icono: IconoNodo; montoUsd: number }[];
  disponible: boolean;
}

/** Lo que ve la persona invitada al abrir el enlace de WhatsApp (sin sesión). */
export function Unirse() {
  const { codigo } = useParams();
  const { cambiar } = useSesion();
  const [v, setV] = useState<VistaInvitacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [creado, setCreado] = useState<UsuarioPublico | null>(null);
  const [enviando, setEnviando] = useState(false);
  const navegar = useNavigate();

  useEffect(() => {
    api
      .post<VistaInvitacion>(`/invitaciones/${codigo}/abrir`)
      .then((r) => {
        setV(r);
        setNombre(r.invitacion.nombre);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Error"));
  }, [codigo]);

  async function aceptar() {
    setEnviando(true);
    setError(null);
    try {
      const r = await api.post<{ usuario: UsuarioPublico }>(`/invitaciones/${codigo}/aceptar`, { nombre, telefono });
      setCreado(r.usuario);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="unirse">
      <header className="unirse-barra">
        <Logo />
        <span className="etiqueta-belo">para Belo</span>
      </header>
      <main className="unirse-contenido">
        {error && <Aviso tipo="error">{error}</Aviso>}
        {!v && !error && <Cargando />}
        {v && !creado && (
          <>
            <section className="tarjeta invitacion-tarjeta" style={{ borderTopColor: v.cajita.color }}>
              <div className="persona">
                <Avatar usuario={v.invitador} tam={48} />
                <div>
                  <small className="muted">Te invitó</small>
                  <strong>{v.invitador.nombre}</strong>
                </div>
              </div>
              <span className="etiqueta">{CATEGORIA[v.cajita.categoria]}</span>
              <h1>{v.cajita.titulo}</h1>
              <p className="muted">{v.cajita.descripcion}</p>

              {v.nodo ? (
                <div className="nodo-invitado">
                  <h2>Te propone: {v.nodo.titulo}</h2>
                  <div className="monto-grande">{usd(v.nodo.montoUsd, true)}</div>
                  <ul className="lineas">
                    <li><span>Entrega hasta</span><span>{fecha(v.nodo.fechaLimite)}</span></li>
                    <li><span>Se paga cuando</span><span className="derecha">{v.nodo.condicion}</span></li>
                    <li><span>Dónde está la plata</span><span className="derecha"><Icono nombre="candado" tam={14} /> Se reserva antes de que empieces · {v.cajita.custodio}</span></li>
                    <li><span>Dónde la recibes</span><span>Tu cuenta Belo</span></li>
                  </ul>
                  {v.nodo.checklist.length > 0 && (
                    <>
                      <h3>Lo que se espera</h3>
                      <ul className="razones">{v.nodo.checklist.map((i) => <li key={i.id}><Icono nombre="check" tam={14} /> {i.texto}</li>)}</ul>
                    </>
                  )}
                </div>
              ) : (
                <Aviso>Te invitan a sumarte a su red en Belo como {NOMBRE_HABILIDAD[v.invitacion.oficio].toLowerCase()}.</Aviso>
              )}

              <h3>El propósito, paso a paso</h3>
              <ul className="lista">
                {v.red.map((n) => (
                  <li key={n.id} className={n.id === v.nodo?.id ? "resaltado" : ""}>
                    <span className="icono-mov"><Icono nombre={n.icono} tam={16} /></span>
                    <div className="lista-texto"><strong>{n.titulo}</strong>{n.montoUsd > 0 && <small>{usd(n.montoUsd)}</small>}</div>
                    <Estado estado={n.estado} />
                  </li>
                ))}
              </ul>
            </section>

            {v.disponible ? (
              <section className="tarjeta form">
                <h2>Crea tu cuenta y acepta</h2>
                <p className="muted chico">Abres tu cuenta Belo en minutos y verificas tu identidad con tu documento.</p>
                <label className="campo"><span>Tu nombre</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} /></label>
                <label className="campo"><span>Celular (opcional)</span><input value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={20} placeholder="+57 300 000 0000" /></label>
                <button className="boton ancho" disabled={enviando || nombre.trim().length < 2} onClick={aceptar}>{enviando ? "Creando cuenta…" : "Crear mi cuenta y aceptar"}</button>
              </section>
            ) : (
              <Aviso tipo="alerta">Esta invitación ya no está disponible ({v.invitacion.estado}).</Aviso>
            )}
          </>
        )}
        {creado && (
          <section className="tarjeta exito">
            <Icono nombre="check" tam={44} />
            <h1>¡Listo, {creado.nombre.split(" ")[0]}!</h1>
            <p>Ya tienes cuenta en Belo y quedaste vinculado {v?.nodo ? `al nodo «${v.nodo.titulo}»` : "a la red"}. Cuando {v?.invitador.nombre.split(" ")[0]} reserve el pago, te avisamos.</p>
            <div className="botones">
              <button className="boton" onClick={() => { cambiar(creado.id); navegar("/por-recibir"); }}>Entrar como {creado.nombre.split(" ")[0]}</button>
              <Link className="boton secundario" to={v?.nodo ? `/nodos/${v.nodo.id}` : "/"}>Volver a la vista de {v?.invitador.nombre.split(" ")[0]}</Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
