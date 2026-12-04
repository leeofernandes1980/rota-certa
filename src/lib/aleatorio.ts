/** Gerador pseudoaleatório pequeno e determinístico (mulberry32), para os dados de exemplo. */
export function criarAleatorio(semente: number): () => number {
  let estado = semente >>> 0;
  return function aleatorio(): number {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
