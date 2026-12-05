import { rolagemAteCampo, segmentedColumns } from '@/lib/layout';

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

describe('rolagemAteCampo', () => {
  // Medidas do moto g84 (960 pt de altura): teclado a partir de 624 pt, cabeçalho até 98 pt e
  // área rolável até a barra do sistema (912 pt), por trás do teclado.
  const tela = { tecladoTopo: 624, areaTopo: 98, areaBase: 912, folga: 24 };

  test('campo atrás do teclado: rola o que falta para ficar a 24 pt acima dele', () => {
    // "Orçamento por mês" logo após ligar o orçamento: 672 a 711 pt, todo coberto.
    expect(rolagemAteCampo({ ...tela, campoTopo: 672, campoAltura: 39, rolagemAtual: 1_200 })).toBe(
      1_200 + (672 + 39 + 24 - 624)
    );
  });

  test('campo só com a borda de cima à mostra também rola', () => {
    // "Quanto você pagou" tocado perto do teclado: 622 a 661 pt.
    expect(rolagemAteCampo({ ...tela, campoTopo: 622, campoAltura: 39, rolagemAtual: 500 })).toBe(
      500 + (622 + 39 + 24 - 624)
    );
  });

  test('campo visível com folga: não rola', () => {
    expect(rolagemAteCampo({ ...tela, campoTopo: 528, campoAltura: 39, rolagemAtual: 500 })).toBeNull();
    // Exatamente na folga.
    expect(rolagemAteCampo({ ...tela, campoTopo: 561, campoAltura: 39, rolagemAtual: 500 })).toBeNull();
  });

  test('campo mais alto que o espaço livre: o topo dele fica visível', () => {
    // Observação de várias linhas: 400 a 900 pt. Só dá para subir até o topo encostar na folga.
    expect(rolagemAteCampo({ ...tela, campoTopo: 400, campoAltura: 500, rolagemAtual: 300 })).toBe(
      300 + (400 - (98 + 24))
    );
  });

  test('campo sob o cabeçalho: rola para cima, sem passar do início', () => {
    expect(rolagemAteCampo({ ...tela, campoTopo: 80, campoAltura: 39, rolagemAtual: 300 })).toBe(
      300 - (98 + 24 - 80)
    );
    expect(rolagemAteCampo({ ...tela, campoTopo: 80, campoAltura: 39, rolagemAtual: 10 })).toBe(0);
    expect(rolagemAteCampo({ ...tela, campoTopo: 80, campoAltura: 39, rolagemAtual: 0 })).toBeNull();
  });

  test('barra de abas acima do teclado: o limite é a base da área, não o teclado', () => {
    // A barra de abas subiu com o teclado e a área visível termina em 544 pt.
    expect(
      rolagemAteCampo({ ...tela, areaBase: 544, campoTopo: 558, campoAltura: 39, rolagemAtual: 1_000 })
    ).toBe(1_000 + (558 + 39 + 24 - 544));
    // Acima da barra de abas, com folga: não rola.
    expect(
      rolagemAteCampo({ ...tela, areaBase: 544, campoTopo: 450, campoAltura: 39, rolagemAtual: 1_000 })
    ).toBeNull();
  });
});
