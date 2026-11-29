import type { Almacen } from "./almacen";
import type { BaseDatos, Coleccion } from "../domain/types";

type Registro<K extends Coleccion> = BaseDatos[K][number];

/** Repositorio genérico sobre una colección. */
export class Repositorio<K extends Coleccion> {
  constructor(private readonly almacen: Almacen, private readonly nombre: K, private readonly prefijo: string) {}

  private get filas(): Registro<K>[] {
    return this.almacen.coleccion(this.nombre) as Registro<K>[];
  }

  todos(): Registro<K>[] {
    return this.filas;
  }

  buscar(id: string): Registro<K> | undefined {
    return this.filas.find((f) => f.id === id);
  }

  donde(pred: (f: Registro<K>) => boolean): Registro<K>[] {
    return this.filas.filter(pred);
  }

  primero(pred: (f: Registro<K>) => boolean): Registro<K> | undefined {
    return this.filas.find(pred);
  }

  nuevoId(): string {
    const max = this.filas.reduce((m, f) => {
      const n = Number(String(f.id).split("_")[1]);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    return `${this.prefijo}_${String(max + 1).padStart(3, "0")}`;
  }

  insertar(fila: Registro<K>): Registro<K> {
    this.filas.push(fila);
    this.almacen.guardar();
    return fila;
  }

  actualizar(id: string, cambios: Partial<Registro<K>>): Registro<K> | undefined {
    const fila = this.buscar(id);
    if (!fila) return undefined;
    Object.assign(fila, cambios);
    this.almacen.guardar();
    return fila;
  }

  eliminar(id: string): boolean {
    const i = this.filas.findIndex((f) => f.id === id);
    if (i < 0) return false;
    this.filas.splice(i, 1);
    this.almacen.guardar();
    return true;
  }

  contar(): number {
    return this.filas.length;
  }
}

export function crearRepositorios(almacen: Almacen) {
  return {
    almacen,
    usuarios: new Repositorio(almacen, "usuarios", "usr"),
    contactos: new Repositorio(almacen, "contactos", "con"),
    cajitas: new Repositorio(almacen, "cajitas", "caj"),
    nodos: new Repositorio(almacen, "nodos", "nod"),
    propuestas: new Repositorio(almacen, "propuestas", "pro"),
    invitaciones: new Repositorio(almacen, "invitaciones", "inv"),
    movimientos: new Repositorio(almacen, "movimientos", "mov"),
    grupos: new Repositorio(almacen, "grupos", "grp"),
    miembros: new Repositorio(almacen, "miembros", "mie"),
    cuotas: new Repositorio(almacen, "cuotas", "cuo"),
    entregas: new Repositorio(almacen, "entregas", "ent"),
    alertas: new Repositorio(almacen, "alertas", "ale"),
    dispositivos: new Repositorio(almacen, "dispositivos", "dis"),
    verificaciones: new Repositorio(almacen, "verificaciones", "ver"),
    pools: new Repositorio(almacen, "pools", "pol"),
    integrantes: new Repositorio(almacen, "integrantes", "int"),
    hitos: new Repositorio(almacen, "hitos", "hit"),
  };
}

export type Repos = ReturnType<typeof crearRepositorios>;
