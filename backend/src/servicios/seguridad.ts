// Centro de seguridad: protecciones, alertas, dispositivos y verificador de estafas.
import { verificarMensaje, type ResultadoVerificacion } from "../domain/verificador";
import type { AjustesSeguridad, EstadoSeguridad, Verificacion } from "../domain/types";
import type { Repos } from "../repositorios/repositorio";
import { invalido, noEncontrado, prohibido } from "./errores";

/** Analizador opcional con IA. Si no hay clave o falla, se usan las reglas. */
export type AnalizadorIA = (texto: string, base: ResultadoVerificacion) => Promise<ResultadoVerificacion | null>;

const DIA = 86400000;

export function nivelProteccion(a: AjustesSeguridad) {
  return 60 + (a.passkey ? 10 : 0) + (a.biometria ? 10 : 0) + (a.cuarentena ? 8 : 0) + (a.antiphishing ? 7 : 0);
}

const POR_DEFECTO: AjustesSeguridad = { passkey: true, biometria: true, cuarentena: true, antiphishing: false, modoViaje: false, limiteUsd: 500 };

export function crearServicioSeguridad(repos: Repos, opciones: { ia?: AnalizadorIA } = {}) {
  const usuario = (id: string) => {
    const u = repos.usuarios.buscar(id);
    if (!u) throw noEncontrado("La persona");
    return u;
  };

  return {
    estado(usuarioId: string): EstadoSeguridad {
      const u = usuario(usuarioId);
      const ajustes = u.seguridad ?? POR_DEFECTO;
      const desde = Date.now() - 30 * DIA;
      const alertas = repos.alertas.donde((a) => a.usuarioId === u.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
      const dispositivos = repos.dispositivos.donde((d) => d.usuarioId === u.id).sort((a, b) => b.ultimoAcceso.localeCompare(a.ultimoAcceso));
      const amenazas =
        alertas.filter((a) => a.nivel === "bloqueado" && !a.verificacionId && new Date(a.fecha).getTime() >= desde).length +
        repos.verificaciones.donde((v) => v.usuarioId === u.id && v.riesgo === "alto" && new Date(v.fecha).getTime() >= desde).length;
      return {
        ajustes,
        nivel: nivelProteccion(ajustes),
        amenazas30d: amenazas,
        dispositivosConfianza: dispositivos.filter((d) => d.estado === "confianza").length,
        alertas: alertas.slice(0, 8),
        dispositivos,
      };
    },

    ajustar(usuarioId: string, cambios: Partial<AjustesSeguridad>) {
      const u = usuario(usuarioId);
      const actual = u.seguridad ?? POR_DEFECTO;
      if (cambios.limiteUsd !== undefined && (cambios.limiteUsd < 50 || cambios.limiteUsd > 5000)) throw invalido("El límite por operación va de US$ 50 a US$ 5.000.");
      const nuevo = { ...actual, ...cambios };
      repos.usuarios.actualizar(u.id, { seguridad: nuevo });
      if (cambios.limiteUsd !== undefined && cambios.limiteUsd !== actual.limiteUsd) {
        repos.alertas.insertar({
          id: repos.alertas.nuevoId(),
          usuarioId: u.id,
          tipo: "limite",
          titulo: "Cambio de límite confirmado",
          detalle: `Nuevo límite por operación: US$ ${cambios.limiteUsd} · confirmado con biometría`,
          accion: "No tienes que hacer nada.",
          nivel: "ok",
          fecha: new Date().toISOString(),
        });
      }
      return this.estado(u.id);
    },

    revocar(usuarioId: string, dispositivoId: string) {
      const d = repos.dispositivos.buscar(dispositivoId);
      if (!d) throw noEncontrado("El dispositivo");
      if (d.usuarioId !== usuarioId) throw prohibido("Ese dispositivo no es tuyo.");
      repos.dispositivos.actualizar(d.id, { estado: "revocado" });
      return this.estado(usuarioId);
    },

    /** Analiza un mensaje o invitación. El texto no se guarda: solo el resultado. */
    async verificar(usuarioId: string, texto: string, origen: Verificacion["origen"] = "verificador") {
      usuario(usuarioId);
      const base = verificarMensaje(texto);
      let resultado = base;
      if (opciones.ia) {
        try {
          resultado = (await opciones.ia(texto, base)) ?? base;
        } catch {
          resultado = base;
        }
      }
      const fecha = new Date().toISOString();
      const verificacionId = repos.verificaciones.nuevoId();
      repos.verificaciones.insertar({ id: verificacionId, usuarioId, riesgo: resultado.riesgo, senales: resultado.senales.map((s) => s.id), motor: resultado.motor, origen, fecha });
      if (resultado.riesgo === "alto") {
        repos.alertas.insertar({
          id: repos.alertas.nuevoId(),
          usuarioId,
          tipo: "phishing",
          titulo: "Mensaje sospechoso bloqueado",
          detalle: resultado.senales[0]?.titulo ?? "Señales fuertes de estafa",
          accion: "No pagues fuera de la cajita y avísale a la líder desde la app.",
          nivel: "bloqueado",
          fecha,
          verificacionId,
        });
      }
      return resultado;
    },
  };
}

export type ServicioSeguridad = ReturnType<typeof crearServicioSeguridad>;
