import { segmentedColumns } from '@/lib/layout';

// Seletor de motor: 4 opções, 340 pt de largura, 2 pt entre segmentos, 8 pt de preenchimento.
const base = { count: 4, availableWidth: 340, gap: 2, segmentPadding: 8 };
// Cada segmento com 4 colunas: (340 − 3 × 2) ÷ 4 = 83,5 pt → cabe rótulo de até 75,5 pt.
// Com 2 colunas: (340 − 2) ÷ 2 = 169 pt → até 161 pt.

describe('segmentedColumns', () => {
  test('com fonte normal, todas as opções numa linha', () => {
    expect(segmentedColumns({ ...base, widestLabel: 62 })).toBe(4);
  });

  test('no limite exato ainda cabe numa linha', () => {
    expect(segmentedColumns({ ...base, widestLabel: 75.5 })).toBe(4);
  });

  test('rótulo maior que o segmento: 2 × 2', () => {
    expect(segmentedColumns({ ...base, widestLabel: 76 })).toBe(2);
    expect(segmentedColumns({ ...base, widestLabel: 161 })).toBe(2);
  });

  test('nem em 2 colunas cabe: uma opção por linha', () => {
    expect(segmentedColumns({ ...base, widestLabel: 162 })).toBe(1);
  });

  test('3 opções: 3, depois 2, depois 1', () => {
    const tres = { ...base, count: 3 };
    // 3 colunas: (340 − 4) ÷ 3 = 112 → até 104; 2 colunas: até 161.
    expect(segmentedColumns({ ...tres, widestLabel: 104 })).toBe(3);
    expect(segmentedColumns({ ...tres, widestLabel: 105 })).toBe(2);
    expect(segmentedColumns({ ...tres, widestLabel: 200 })).toBe(1);
  });

  test('sem medidas ainda, mantém todas numa linha', () => {
    expect(segmentedColumns({ ...base, widestLabel: 0 })).toBe(4);
    expect(segmentedColumns({ ...base, availableWidth: 0, widestLabel: 62 })).toBe(4);
  });

  test('uma opção só ocupa uma coluna', () => {
    expect(segmentedColumns({ ...base, count: 1, widestLabel: 500 })).toBe(1);
  });
});
