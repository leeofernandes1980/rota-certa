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
