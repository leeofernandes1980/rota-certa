import {
  agruparPorDia,
  compararComMesAnterior,
  frasesDeInsight,
  projecaoDoMes,
  resumirMes,
  serieMensal,
  variacaoPercentual,
  type ViagemAnalisada,
} from '@/lib/insights';
import type { TripMode } from '@/lib/trips';

// Datas criadas com o construtor local: os testes valem em qualquer fuso horário.

function viagem(
  data: Date,
  modo: TripMode,
  custoEstimadoCentavos: number,
  extra: Partial<ViagemAnalisada> = {}
): ViagemAnalisada {
  return {
    realizadaEm: data.toISOString(),
    modo,
    custoEstimadoCentavos,
    custoRealCentavos: null,
    economiaEstimadaCentavos: 0,
    ...extra,
  };
}

const DEZ = { ano: 2026, mes: 11 };
const NOV = { ano: 2026, mes: 10 };
const sem = (texto: string) => texto.replace(/ /g, ' ');

describe('resumirMes', () => {
  const viagens = [
    viagem(new Date(2026, 11, 1, 8), 'onibus', 500, { economiaEstimadaCentavos: 1_700 }),
    viagem(new Date(2026, 11, 1, 18), 'onibus', 500, { economiaEstimadaCentavos: 1_700 }),
    viagem(new Date(2026, 11, 3, 9), 'app_carro', 2_225, { custoRealCentavos: 2_480 }),
    viagem(new Date(2026, 11, 4, 9), 'carro', 650, { economiaEstimadaCentavos: 1_575 }),
    viagem(new Date(2026, 10, 28, 9), 'carro', 99_999), // novembro: fica de fora
  ];

  test('total usa o valor pago quando houver; senão, o estimado', () => {
    const resumo = resumirMes(viagens, DEZ);
    expect(resumo.totalCentavos).toBe(500 + 500 + 2_480 + 650);
    expect(resumo.viagens).toBe(4);
    expect(resumo.mediaCentavos).toBe(Math.round(4_130 / 4));
    expect(resumo.economiaCentavos).toBe(1_700 + 1_700 + 1_575);
  });

  test('gasto por modo com percentual, do maior para o menor', () => {
    const { porModo } = resumirMes(viagens, DEZ);
    expect(porModo.map((item) => item.modo)).toEqual(['app_carro', 'onibus', 'carro']);
    expect(porModo[0]).toMatchObject({ totalCentavos: 2_480, viagens: 1 });
    expect(porModo[0].percentual).toBeCloseTo((2_480 / 4_130) * 100);
    expect(porModo.reduce((soma, item) => soma + item.percentual, 0)).toBeCloseTo(100);
  });

  test('modo mais usado é o de mais viagens', () => {
    expect(resumirMes(viagens, DEZ).modosMaisUsados).toEqual(['onibus']);
  });

  test('empate de viagens: todos os empatados, do maior gasto para o menor', () => {
    const empate = [
      viagem(new Date(2026, 11, 2), 'onibus', 500),
      viagem(new Date(2026, 11, 3), 'app_moto', 1_500),
    ];
    expect(resumirMes(empate, DEZ).modosMaisUsados).toEqual(['app_moto', 'onibus']);

    // Mesmo gasto: a ordem dos modos desempata a ordem da lista.
    const empateTotal = [
      viagem(new Date(2026, 11, 2), 'app_moto', 1_000),
      viagem(new Date(2026, 11, 3), 'carro', 1_000),
    ];
    expect(resumirMes(empateTotal, DEZ).modosMaisUsados).toEqual(['carro', 'app_moto']);
  });

  test('quem tem menos viagens não entra no empate', () => {
    const lista = [
      viagem(new Date(2026, 11, 2), 'carro', 650),
      viagem(new Date(2026, 11, 3), 'carro', 650),
      viagem(new Date(2026, 11, 4), 'app_carro', 2_000),
      viagem(new Date(2026, 11, 5), 'app_carro', 2_000),
      viagem(new Date(2026, 11, 6), 'onibus', 500),
    ];
    expect(resumirMes(lista, DEZ).modosMaisUsados).toEqual(['app_carro', 'carro']);
  });

  test('mês vazio', () => {
    expect(resumirMes([], DEZ)).toEqual({
      mes: DEZ,
      totalCentavos: 0,
      viagens: 0,
      mediaCentavos: null,
      economiaCentavos: 0,
      porModo: [],
      modosMaisUsados: [],
    });
  });

  test('mês com uma única viagem', () => {
    const resumo = resumirMes([viagem(new Date(2026, 11, 9), 'app_moto', 1_518)], DEZ);
    expect(resumo).toMatchObject({ totalCentavos: 1_518, viagens: 1, mediaCentavos: 1_518 });
    expect(resumo.porModo).toEqual([
      { modo: 'app_moto', totalCentavos: 1_518, percentual: 100, viagens: 1 },
    ]);
  });
});

describe('variacaoPercentual', () => {
  test('mais, menos e igual', () => {
    expect(variacaoPercentual(820, 1_000)).toBeCloseTo(-18);
    expect(variacaoPercentual(1_250, 1_000)).toBeCloseTo(25);
    expect(variacaoPercentual(1_000, 1_000)).toBe(0);
  });

  test('mês anterior vazio não tem variação', () => {
    expect(variacaoPercentual(1_000, 0)).toBeNull();
    expect(variacaoPercentual(0, 0)).toBeNull();
  });
});

describe('compararComMesAnterior', () => {
  const viagens = [
    viagem(new Date(2026, 10, 5), 'carro', 1_000),
    viagem(new Date(2026, 10, 25), 'carro', 1_000), // depois do dia 10 de novembro
    viagem(new Date(2026, 11, 3), 'carro', 820),
  ];

  test('mês fechado: compara os meses inteiros', () => {
    const comparacao = compararComMesAnterior(viagens, DEZ, new Date(2027, 0, 10));
    expect(comparacao).toMatchObject({
      mesAnterior: NOV,
      atualCentavos: 820,
      anteriorCentavos: 2_000,
      parcial: false,
    });
    expect(comparacao.variacao).toBeCloseTo(-59);
  });

  test('mês em andamento: compara até o mesmo dia do mês anterior', () => {
    const comparacao = compararComMesAnterior(viagens, DEZ, new Date(2026, 11, 10, 12));
    expect(comparacao).toMatchObject({ atualCentavos: 820, anteriorCentavos: 1_000, parcial: true });
    expect(comparacao.variacao).toBeCloseTo(-18);
  });

  test('virada de ano: janeiro compara com dezembro do ano anterior', () => {
    const anoNovo = [
      viagem(new Date(2026, 11, 20), 'onibus', 1_000),
      viagem(new Date(2027, 0, 15), 'onibus', 1_500),
    ];
    const comparacao = compararComMesAnterior(anoNovo, { ano: 2027, mes: 0 }, new Date(2027, 1, 1));
    expect(comparacao.mesAnterior).toEqual(DEZ);
    expect(comparacao.variacao).toBeCloseTo(50);
  });

  test('março em andamento no dia 31 compara com fevereiro inteiro (mês mais curto)', () => {
    const marco = [
      viagem(new Date(2026, 1, 28), 'carro', 1_000),
      viagem(new Date(2026, 2, 31, 8), 'carro', 1_000),
    ];
    const comparacao = compararComMesAnterior(marco, { ano: 2026, mes: 2 }, new Date(2026, 2, 31, 9));
    expect(comparacao.anteriorCentavos).toBe(1_000);
    expect(comparacao.variacao).toBe(0);
  });

  test('mês anterior vazio', () => {
    const comparacao = compararComMesAnterior(
      [viagem(new Date(2026, 11, 3), 'carro', 820)],
      DEZ,
      new Date(2027, 0, 5)
    );
    expect(comparacao.anteriorCentavos).toBe(0);
    expect(comparacao.variacao).toBeNull();
  });
});

describe('projecaoDoMes', () => {
  const dezembro = [viagem(new Date(2026, 11, 1), 'onibus', 1_000)];

  test('gasto até hoje ÷ dias decorridos × dias do mês', () => {
    // R$ 10,00 em 5 dias → R$ 2,00/dia × 31 dias
    expect(projecaoDoMes(dezembro, DEZ, new Date(2026, 11, 5, 20))).toBe(6_200);
  });

  test('só a partir do 5º dia', () => {
    expect(projecaoDoMes(dezembro, DEZ, new Date(2026, 11, 4, 23, 59))).toBeNull();
    expect(projecaoDoMes(dezembro, DEZ, new Date(2026, 11, 5, 0, 0))).not.toBeNull();
  });

  test('mês com um único dia de dados usa os dias decorridos, não os dias com viagem', () => {
    const umDia = [
      viagem(new Date(2026, 11, 10, 8), 'carro', 650),
      viagem(new Date(2026, 11, 10, 18), 'carro', 650),
    ];
    expect(projecaoDoMes(umDia, DEZ, new Date(2026, 11, 20))).toBe(Math.round((1_300 / 20) * 31));
  });

  test('fevereiro: 28 dias, e 29 no ano bissexto', () => {
    const fev = (ano: number) => [viagem(new Date(ano, 1, 3), 'onibus', 1_400)];
    expect(projecaoDoMes(fev(2026), { ano: 2026, mes: 1 }, new Date(2026, 1, 14))).toBe(2_800);
    expect(projecaoDoMes(fev(2028), { ano: 2028, mes: 1 }, new Date(2028, 1, 14))).toBe(2_900);
  });

  test('mês fechado, futuro ou vazio não tem projeção', () => {
    expect(projecaoDoMes(dezembro, DEZ, new Date(2027, 0, 10))).toBeNull();
    expect(projecaoDoMes(dezembro, NOV, new Date(2026, 11, 10))).toBeNull();
    expect(projecaoDoMes([], DEZ, new Date(2026, 11, 10))).toBeNull();
  });
});

describe('serieMensal', () => {
  test('6 meses do mais antigo ao mais novo, atravessando o ano e com meses vazios', () => {
    const viagens = [
      viagem(new Date(2026, 9, 10), 'onibus', 500),
      viagem(new Date(2027, 0, 5), 'onibus', 500),
      viagem(new Date(2027, 0, 6), 'carro', 650),
      viagem(new Date(2026, 5, 1), 'carro', 99_999), // fora da janela
    ];
    const serie = serieMensal(viagens, { ano: 2027, mes: 1 }, new Date(2027, 5, 1));

    expect(serie.map((ponto) => ponto.mes)).toEqual([
      { ano: 2026, mes: 8 },
      { ano: 2026, mes: 9 },
      { ano: 2026, mes: 10 },
      { ano: 2026, mes: 11 },
      { ano: 2027, mes: 0 },
      { ano: 2027, mes: 1 },
    ]);
    expect(serie.map((ponto) => ponto.totalCentavos)).toEqual([0, 500, 0, 0, 1_150, 0]);
    expect(serie.map((ponto) => ponto.viagens)).toEqual([0, 1, 0, 0, 2, 0]);
  });

  test('sem viagens: todos os meses zerados', () => {
    expect(
      serieMensal([], DEZ, new Date(2027, 0, 10), 3).every((ponto) => ponto.totalCentavos === 0)
    ).toBe(true);
  });

  test('mês em andamento vem marcado como parcial, com a projeção a partir do dia 5', () => {
    const viagens = [
      viagem(new Date(2026, 10, 10), 'carro', 63_480),
      viagem(new Date(2026, 11, 1), 'onibus', 7_446),
    ];
    const noDia10 = serieMensal(viagens, DEZ, new Date(2026, 11, 10, 12), 2);
    expect(noDia10).toEqual([
      { mes: NOV, totalCentavos: 63_480, viagens: 1, parcial: false, projecaoCentavos: null },
      {
        mes: DEZ,
        totalCentavos: 7_446,
        viagens: 1,
        parcial: true,
        projecaoCentavos: Math.round((7_446 / 10) * 31),
      },
    ]);

    // Antes do 5º dia: parcial, mas ainda sem projeção.
    expect(serieMensal(viagens, DEZ, new Date(2026, 11, 3), 1)[0]).toMatchObject({
      parcial: true,
      projecaoCentavos: null,
    });

    // Mês já fechado não é parcial.
    expect(serieMensal(viagens, DEZ, new Date(2027, 0, 2), 1)[0].parcial).toBe(false);
  });
});

describe('agruparPorDia', () => {
  test('dias do mais recente ao mais antigo, com rótulo e total do dia', () => {
    const hoje = new Date(2026, 11, 2, 20);
    const grupos = agruparPorDia(
      [
        viagem(new Date(2026, 10, 30, 8), 'carro', 650),
        viagem(new Date(2026, 11, 2, 7, 30), 'onibus', 500),
        viagem(new Date(2026, 11, 2, 18), 'app_carro', 2_225, { custoRealCentavos: 2_480 }),
        viagem(new Date(2026, 11, 1, 9), 'onibus', 500),
      ],
      hoje
    );

    expect(grupos.map((g) => [g.chave, g.rotulo, g.totalCentavos])).toEqual([
      ['2026-12-02', 'Hoje', 500 + 2_480],
      ['2026-12-01', 'Ontem', 500],
      ['2026-11-30', 'Segunda-feira, 30 de novembro', 650],
    ]);
    // Dentro do dia, a mais recente primeiro.
    expect(grupos[0].viagens.map((v) => v.modo)).toEqual(['app_carro', 'onibus']);
  });

  test('sem viagens', () => {
    expect(agruparPorDia([], new Date())).toEqual([]);
  });
});

describe('frasesDeInsight', () => {
  test('mês em andamento: comparação parcial, projeção, modo mais usado e economia', () => {
    const viagens = [
      viagem(new Date(2026, 10, 3), 'onibus', 1_000),
      viagem(new Date(2026, 11, 2), 'onibus', 410, { economiaEstimadaCentavos: 1_200 }),
      viagem(new Date(2026, 11, 3), 'onibus', 410, { economiaEstimadaCentavos: 1_200 }),
    ];
    expect(frasesDeInsight(viagens, DEZ, new Date(2026, 11, 10, 12)).map(sem)).toEqual([
      'Até agora, você gastou 18% menos que no mesmo período de novembro.',
      'No ritmo atual, o mês deve fechar em R$ 25,42.',
      'Seu modo mais usado neste mês é o ônibus (2 viagens).',
      'Suas escolhas economizaram cerca de R$ 24,00 em relação à opção mais cara de cada viagem.',
    ]);
  });

  test('mês fechado: comparação inteira, sem projeção, verbo no passado', () => {
    const viagens = [
      viagem(new Date(2026, 9, 3), 'app_moto', 1_000),
      viagem(new Date(2026, 10, 3), 'app_moto', 1_250),
    ];
    expect(frasesDeInsight(viagens, NOV, new Date(2026, 11, 10)).map(sem)).toEqual([
      'Você gastou 25% mais que em outubro.',
      'Seu modo mais usado em novembro foi a moto por app (1 viagem).',
    ]);
  });

  test('mês anterior vazio e gasto igual', () => {
    const sozinho = [viagem(new Date(2026, 10, 3), 'carro', 650)];
    expect(frasesDeInsight(sozinho, NOV, new Date(2026, 11, 10))[0]).toBe(
      'Sem gastos registrados em outubro para comparar.'
    );

    const iguais = [
      viagem(new Date(2026, 9, 3), 'carro', 650),
      viagem(new Date(2026, 10, 3), 'carro', 650),
    ];
    expect(frasesDeInsight(iguais, NOV, new Date(2026, 11, 10))[0]).toBe(
      'Você gastou o mesmo que em outubro.'
    );
  });

  test('empate de 2 modos: cita os dois, com "cada"', () => {
    const viagens = [
      viagem(new Date(2026, 11, 2), 'app_carro', 2_000),
      viagem(new Date(2026, 11, 3), 'app_carro', 2_000),
      viagem(new Date(2026, 11, 4), 'carro', 650),
      viagem(new Date(2026, 11, 5), 'carro', 650),
    ];
    expect(frasesDeInsight(viagens, DEZ, new Date(2027, 0, 10))).toContain(
      'Seus modos mais usados em dezembro foram o carro por app e o carro próprio (2 viagens cada).'
    );
    expect(frasesDeInsight(viagens, DEZ, new Date(2026, 11, 10))).toContain(
      'Seus modos mais usados neste mês são o carro por app e o carro próprio (2 viagens cada).'
    );
  });

  test('empate de 3 modos: "a, b e c"', () => {
    const viagens = [
      viagem(new Date(2026, 11, 2), 'app_moto', 1_500),
      viagem(new Date(2026, 11, 3), 'onibus', 500),
      viagem(new Date(2026, 11, 4), 'carro', 650),
    ];
    expect(frasesDeInsight(viagens, DEZ, new Date(2027, 0, 10))).toContain(
      'Seus modos mais usados em dezembro foram a moto por app, o carro próprio e o ônibus (1 viagem cada).'
    );
  });

  test('mês sem viagens não tem frases', () => {
    expect(frasesDeInsight([viagem(new Date(2026, 9, 3), 'carro', 650)], DEZ, new Date(2026, 11, 10))).toEqual(
      []
    );
  });
});
