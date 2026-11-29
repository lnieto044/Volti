// Generador pseudoaleatorio con semilla (mulberry32): los mismos datos en cada ejecución.
export interface Aleatorio {
  num(): number;
  entero(min: number, max: number): number;
  uno<T>(xs: readonly T[]): T;
  varios<T>(xs: readonly T[], n: number): T[];
  prob(p: number): boolean;
  monto(min: number, max: number, paso?: number): number;
}

export function crearAleatorio(semilla: number): Aleatorio {
  let a = semilla >>> 0;
  const num = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entero = (min: number, max: number) => Math.floor(num() * (max - min + 1)) + min;
  return {
    num,
    entero,
    uno: (xs) => xs[Math.floor(num() * xs.length)],
    varios: (xs, n) => {
      const copia = [...xs];
      for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(num() * (i + 1));
        [copia[i], copia[j]] = [copia[j], copia[i]];
      }
      return copia.slice(0, n);
    },
    prob: (p) => num() < p,
    monto: (min, max, paso = 10) => Math.round(entero(min, max) / paso) * paso,
  };
}
