import type { ViagemAnalisada } from '@/lib/insights';
import {
  fraseDaCorrida,
  fraseDaProjecao,
  fraseDoRestante,
  gastoDeAppsDoMes,
  nivelDoOrcamento,
  percentualComCorrida,
  percentualDoOrcamento,
  projecaoDoOrcamento,
  resumirOrcamento,
  type GastoDeApps,
} from '@/lib/orcamento';
import type { AppBudgetSettings } from '@/lib/settings';
import type { TripMode } from '@/lib/trips';

// Datas criadas com o construtor local: os testes valem em qualquer fuso horário.

function viagem(
  data: Date,
  modo: TripMode,
  custoEstimadoCentavos: number,
  custoRealCentavos: number | null = null
): ViagemAnalisada {
  return {
    realizadaEm: data.toISOString(),
    modo,
    custoEstimadoCentavos,
    custoRealCentavos,
    economiaEstimadaCentavos: 0,
  };
}

/** Gasto só com estimativas, para testar a projeção sem montar viagens. */
function gasto(totalCentavos: number, viagens: number): GastoDeApps {
  return {
    totalCentavos,
    pagoCentavos: 0,
    estimadoCentavos: totalCentavos,
    viagens,
    viagensPagas: 0,
    viagensEstimadas: viagens,
  };
}

const LIGADO: AppBudgetSettings = { enabled: true, monthlyCentavos: 30_000 };
const DESLIGADO: AppBudgetSettings = { enabled: false, monthlyCentavos: 30_000 };
const DEZ = { ano: 2026, mes: 11 };
const NOV = { ano: 2026, mes: 10 };
const sem = (texto: string) => texto.replace(/ /g, ' ');

describe('gastoDeAppsDoMes', () => {
  const viagens = [
    viagem(new Date(2026, 11, 2, 8), 'app_carro', 2_000, 2_350),
    viagem(new Date(2026, 11, 3, 18), 'app_moto', 900),
    viagem(new Date(2026, 11, 4, 9), 'app_carro', 1_800),
    viagem(new Date(2026, 11, 4, 12), 'onibus', 500),
    viagem(new Date(2026, 11, 5, 7), 'carro', 1_200, 1_500),
  ];

  test('soma só carro e moto por app, separando o pago do estimado', () => {
    expect(gastoDeAppsDoMes(viagens, DEZ)).toEqual({
      totalCentavos: 2_350 + 900 + 1_800,
      pagoCentavos: 2_350,
      estimadoCentavos: 900 + 1_800,
      viagens: 3,
      viagensPagas: 1,
      viagensEstimadas: 2,
    });
  });

  test('só estimativas: nada pago', () => {
    const estimadas = [
      viagem(new Date(2026, 11, 2), 'app_carro', 2_000),
      viagem(new Date(2026, 11, 3), 'app_moto', 700),
    ];
    expect(gastoDeAppsDoMes(estimadas, DEZ)).toMatchObject({
      totalCentavos: 2_700,
      pagoCentavos: 0,
      estimadoCentavos: 2_700,
      viagensPagas: 0,
      viagensEstimadas: 2,
    });
  });

  test('virada de mês: 30/11 às 23:59 fica em novembro e 01/12 à 00:00, em dezembro', () => {
    const virada = [
      viagem(new Date(2026, 10, 30, 23, 59), 'app_carro', 1_000),
      viagem(new Date(2026, 11, 1, 0, 0), 'app_carro', 3_000),
    ];
    expect(gastoDeAppsDoMes(virada, NOV).totalCentavos).toBe(1_000);
    expect(gastoDeAppsDoMes(virada, DEZ).totalCentavos).toBe(3_000);
  });

  test('sem viagens: tudo zero', () => {
    expect(gastoDeAppsDoMes([], DEZ)).toEqual(gasto(0, 0));
  });
});

describe('nível e percentual (limites de 80% e 100%)', () => {
  test.each([
    [0, 'normal', 0],
    [23_999, 'normal', 79],
    [24_000, 'alerta', 80],
    [29_999, 'alerta', 99],
    [30_000, 'excedido', 100],
    [30_001, 'excedido', 100],
    [45_000, 'excedido', 150],
  ] as const)('gasto de %i centavos num orçamento de R$ 300: %s, %i%%', (valor, nivel, percentual) => {
    expect(nivelDoOrcamento(valor, 30_000)).toBe(nivel);
    expect(percentualDoOrcamento(valor, 30_000)).toBe(percentual);
  });

  test('o percentual arredonda para baixo: 99,6% nunca aparece como 100%', () => {
    expect(percentualDoOrcamento(29_880, 30_000)).toBe(99);
    expect(nivelDoOrcamento(29_880, 30_000)).toBe('alerta');
  });
});

describe('projecaoDoOrcamento', () => {
  test('mês de 31 dias: R$ 120 em 10 dias passa de R$ 300 no dia 26', () => {
    // Ritmo de R$ 12/dia: dia 25 = R$ 300 (ainda não passou), dia 26 = R$ 312.
    expect(projecaoDoOrcamento(gasto(12_000, 6), 30_000, DEZ, new Date(2026, 11, 10, 20))).toEqual({
      tipo: 'estoura',
      dia: 26,
      fechamentoCentavos: 37_200,
    });
  });

  test('mês de 30 dias: fechar exatamente no orçamento não é passar', () => {
    const abril = { ano: 2026, mes: 3 };
    expect(projecaoDoOrcamento(gasto(15_000, 8), 30_000, abril, new Date(2026, 3, 15))).toEqual({
      tipo: 'fecha',
      fechamentoCentavos: 30_000,
    });
  });

  test('fevereiro de 28 e de 29 dias: o mesmo ritmo estoura só no ano bissexto', () => {
    // R$ 10/dia num orçamento de R$ 285: 28 dias = R$ 280; 29 dias = R$ 290, passa no dia 29.
    const fev2026 = { ano: 2026, mes: 1 };
    const fev2028 = { ano: 2028, mes: 1 };
    expect(projecaoDoOrcamento(gasto(14_000, 7), 28_500, fev2026, new Date(2026, 1, 14))).toEqual({
      tipo: 'fecha',
      fechamentoCentavos: 28_000,
    });
    expect(projecaoDoOrcamento(gasto(14_000, 7), 28_500, fev2028, new Date(2028, 1, 14))).toEqual({
      tipo: 'estoura',
      dia: 29,
      fechamentoCentavos: 29_000,
    });
  });

  test('dia 1: só com 3 corridas de app', () => {
    const dia1 = new Date(2026, 11, 1, 19);
    expect(projecaoDoOrcamento(gasto(2_000, 2), 30_000, DEZ, dia1)).toBeNull();
    // R$ 30 no primeiro dia: passa de R$ 300 no dia 11.
    expect(projecaoDoOrcamento(gasto(3_000, 3), 30_000, DEZ, dia1)).toEqual({
      tipo: 'estoura',
      dia: 11,
      fechamentoCentavos: 93_000,
    });
  });

  test('regra mínima: a partir do 5º dia OU com 3 corridas no mês', () => {
    expect(projecaoDoOrcamento(gasto(2_000, 2), 30_000, DEZ, new Date(2026, 11, 4, 23, 59))).toBeNull();
    expect(projecaoDoOrcamento(gasto(2_000, 2), 30_000, DEZ, new Date(2026, 11, 5, 0, 0))).not.toBeNull();
    expect(projecaoDoOrcamento(gasto(2_000, 1), 30_000, DEZ, new Date(2026, 11, 5))).not.toBeNull();
    expect(projecaoDoOrcamento(gasto(3_000, 3), 30_000, DEZ, new Date(2026, 11, 4))).not.toBeNull();
  });

  test('último dia do mês: o fechamento é o próprio gasto', () => {
    expect(projecaoDoOrcamento(gasto(25_000, 12), 30_000, DEZ, new Date(2026, 11, 31, 22))).toEqual({
      tipo: 'fecha',
      fechamentoCentavos: 25_000,
    });
  });

  test('orçamento já atingido: diz em quanto o mês fecha', () => {
    expect(projecaoDoOrcamento(gasto(31_000, 15), 30_000, DEZ, new Date(2026, 11, 20))).toEqual({
      tipo: 'fecha',
      fechamentoCentavos: Math.round((31_000 / 20) * 31),
    });
  });

  test('sem corridas de app ou fora do mês em andamento: sem projeção', () => {
    expect(projecaoDoOrcamento(gasto(0, 0), 30_000, DEZ, new Date(2026, 11, 20))).toBeNull();
    expect(projecaoDoOrcamento(gasto(12_000, 6), 30_000, NOV, new Date(2026, 11, 10))).toBeNull();
  });
});

describe('resumirOrcamento', () => {
  test('desligado: nada a mostrar', () => {
    const viagens = [viagem(new Date(2026, 11, 2), 'app_carro', 2_000)];
    expect(resumirOrcamento(viagens, DESLIGADO, new Date(2026, 11, 10))).toBeNull();
  });

  test('gasto zero: 0%, normal, orçamento inteiro restante e sem projeção', () => {
    const viagens = [viagem(new Date(2026, 11, 2), 'onibus', 500)];
    expect(resumirOrcamento(viagens, LIGADO, new Date(2026, 11, 20))).toEqual({
      mes: DEZ,
      orcamentoCentavos: 30_000,
      gasto: gasto(0, 0),
      percentual: 0,
      nivel: 'normal',
      restanteCentavos: 30_000,
      projecao: null,
    });
  });

  test('usa o mês de hoje e soma pago e estimado', () => {
    const viagens = [
      viagem(new Date(2026, 10, 29), 'app_carro', 9_000), // novembro: fica de fora
      viagem(new Date(2026, 11, 2), 'app_carro', 10_000, 12_000),
      viagem(new Date(2026, 11, 6), 'app_moto', 12_000),
    ];
    const resumo = resumirOrcamento(viagens, LIGADO, new Date(2026, 11, 8, 9));
    expect(resumo).toMatchObject({
      percentual: 80,
      nivel: 'alerta',
      restanteCentavos: 6_000,
      gasto: { pagoCentavos: 12_000, estimadoCentavos: 12_000, totalCentavos: 24_000 },
      projecao: { tipo: 'estoura', dia: 11 },
    });
  });
});

describe('percentualComCorrida', () => {
  test('soma a corrida ao gasto do mês', () => {
    expect(percentualComCorrida(12_000, 2_500, LIGADO)).toBe(48);
    expect(percentualComCorrida(0, 2_500, LIGADO)).toBe(8);
    expect(percentualComCorrida(29_000, 2_500, LIGADO)).toBe(105);
  });

  test('desligado: nada', () => {
    expect(percentualComCorrida(12_000, 2_500, DESLIGADO)).toBeNull();
  });
});

describe('frases', () => {
  test('projeção', () => {
    expect(fraseDaProjecao({ tipo: 'estoura', dia: 26, fechamentoCentavos: 37_200 })).toBe(
      'No ritmo atual, você passa do orçamento no dia 26.'
    );
    expect(sem(fraseDaProjecao({ tipo: 'fecha', fechamentoCentavos: 25_000 }))).toBe(
      'No ritmo atual, você fecha o mês em R$ 250,00.'
    );
  });

  test('restante, atingido e passou', () => {
    const base = resumirOrcamento([], LIGADO, new Date(2026, 11, 10))!;
    expect(sem(fraseDoRestante(base))).toBe('Faltam R$ 300,00.');
    expect(fraseDoRestante({ ...base, restanteCentavos: 0 })).toBe('Você atingiu o orçamento.');
    expect(sem(fraseDoRestante({ ...base, restanteCentavos: -1_230 }))).toBe(
      'Passou R$ 12,30 do orçamento.'
    );
  });

  test('corrida na Comparar', () => {
    expect(fraseDaCorrida(48)).toBe('Esta corrida leva você a 48% do orçamento do mês.');
  });
});
