/** Cálculos de layout que não dependem de React. Lógica pura. */

export type SegmentedColumnsInput = {
  /** Quantidade de opções. */
  count: number;
  /** Largura interna disponível para os segmentos, em pontos. */
  availableWidth: number;
  /** Espaço entre segmentos, em pontos. */
  gap: number;
  /** Preenchimento horizontal de cada segmento (os dois lados somados), em pontos. */
  segmentPadding: number;
  /** Largura natural do maior rótulo, em pontos (0 se ainda não foi medida). */
  widestLabel: number;
};

/**
 * Quantas colunas um seletor segmentado pode ter sem cortar nenhum rótulo: todas as opções
 * numa linha; se não couber, metade por linha (ex.: 2 × 2); se ainda não couber, uma por
 * linha. Sem medidas ainda, mantém todas numa linha.
 */
export function segmentedColumns({
  count,
  availableWidth,
  gap,
  segmentPadding,
  widestLabel,
}: SegmentedColumnsInput): number {
  if (count <= 1) return 1;
  if (availableWidth <= 0 || widestLabel <= 0) return count;

  const candidates = [...new Set([count, Math.ceil(count / 2), 1])];
  for (const columns of candidates) {
    const segmentWidth = (availableWidth - gap * (columns - 1)) / columns;
    if (widestLabel <= segmentWidth - segmentPadding) return columns;
  }
  return 1;
}

export type RolagemAteCampoInput = {
  /** Topo do campo em foco na janela, em pontos. */
  campoTopo: number;
  campoAltura: number;
  /** Topo do teclado na janela (onde ele começa). */
  tecladoTopo: number;
  /** Topo visível da área rolável na janela (abaixo do cabeçalho). */
  areaTopo: number;
  /**
   * Base visível da área rolável na janela. Pode ficar acima do teclado: numa aba, a barra de
   * abas pode subir junto com ele e cobrir o fim da área.
   */
  areaBase: number;
  /** Deslocamento atual da rolagem. */
  rolagemAtual: number;
  /** Espaço mínimo entre o campo e o teclado (e entre o campo e o topo da área). */
  folga: number;
};

/**
 * Para onde rolar para o campo em foco ficar visível entre o topo da área e o teclado, com
 * folga dos dois lados. Retorna o novo deslocamento, ou `null` se o campo já está visível.
 *
 * O limite de baixo é o que vier primeiro: o topo do teclado ou a base visível da área.
 *
 * - Campo atrás do teclado (base + folga passa do limite): rola para baixo o que falta.
 * - Se o campo não cabe inteiro no espaço livre, o topo dele tem prioridade: a rolagem nunca
 *   esconde o topo do campo sob o topo da área.
 * - Campo acima da área (sob o cabeçalho): rola para cima, sem passar do início.
 */
export function rolagemAteCampo({
  campoTopo,
  campoAltura,
  tecladoTopo,
  areaTopo,
  areaBase,
  rolagemAtual,
  folga,
}: RolagemAteCampoInput): number | null {
  const limite = Math.min(tecladoTopo, areaBase);
  const excessoEmBaixo = campoTopo + campoAltura + folga - limite;
  if (excessoEmBaixo > 0) {
    const maximo = Math.max(0, campoTopo - (areaTopo + folga));
    const descer = Math.min(excessoEmBaixo, maximo);
    return descer > 0 ? rolagemAtual + descer : null;
  }

  const faltaEmCima = areaTopo + folga - campoTopo;
  if (faltaEmCima > 0 && rolagemAtual > 0) {
    return Math.max(0, rolagemAtual - faltaEmCima);
  }
  return null;
}
