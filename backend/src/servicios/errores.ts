export class ErrorNegocio extends Error {
  constructor(public readonly estado: number, mensaje: string, public readonly detalles?: unknown) {
    super(mensaje);
    this.name = "ErrorNegocio";
  }
}

export const noEncontrado = (que: string) => new ErrorNegocio(404, `${que} no existe.`);
export const prohibido = (mensaje: string) => new ErrorNegocio(403, mensaje);
export const conflicto = (mensaje: string, detalles?: unknown) => new ErrorNegocio(409, mensaje, detalles);
export const invalido = (mensaje: string, detalles?: unknown) => new ErrorNegocio(400, mensaje, detalles);
