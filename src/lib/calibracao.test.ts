import {
  aplicarModelo,
  calibrarTarifa,
  CHAVE_TARIFAS_ANTERIORES,
  comparativoPorApp,
  CONDICAO_MAXIMA,
  explicacaoDoNivel,
  formatarPercentual,
  fraseDaCalibracao,
  fraseDoComparativo,
  guardarTarifasAnteriores,
  lerTarifasAnteriores,
  MELHORA_MINIMA_RELATIVA,
  fraseDoPico,
  MIN_COTACOES_NIVEL_1,
  normalizarPorApp,
  rotuloDaBase,
  patchDasTarifas,
  outliersDasCotacoes,
  pontosDoModo,
  semTarifasAnteriores,
  variedadeDosDados,
} from '@/lib/calibracao';
import type { AppDeCorridaId } from '@/lib/apps-de-corrida';
import type { Quote, QuoteMode } from '@/lib/cotacoes';
import { minimosQuadradosNaoNegativos } from '@/lib/estatistica';
import { DEFAULT_SETTINGS, type RideAppRates } from '@/lib/settings';

/** Ajustes atuais: os padrões do carro por app (2,50 + 1,40/km + 0,25/min, mínima 7,00). */
const TARIFAS: RideAppRates = DEFAULT_SETTINGS.rideCar;
/** Picos padrão: 07:00–09:00 e 17:00–19:00. As cotações sintéticas são das 10:00 (fora do pico). */
const TRANSITO = DEFAULT_SETTINGS.traffic;

/** Tarifa "real" dos dados sintéticos. */
const REAL = { bandeirada: 3.2, porKm: 1.62, porMinuto: 0.21 };

let proximoId = 1;

function cotacao(
  km: number,
  minutos: number,
  valor: number,
  extra: { app?: AppDeCorridaId; modo?: QuoteMode; viagemS?: number | null; horario?: number } = {}
): Quote {
  return {
    id: proximoId++,
    criadoEm: '2026-12-01T12:00:00.000Z',
    app: extra.app ?? 'uber',
    modo: extra.modo ?? 'app_carro',
    distanciaM: Math.round(km * 1000),
    duracaoS: Math.round(minutos * 60 * 0.7),
    horario: extra.horario ?? 600,
    valorCentavos: Math.round(valor * 100),
    estimativaCentavos: 1_000,
    viagemS: extra.viagemS === undefined ? Math.round(minutos * 60) : extra.viagemS,
    exemplo: false,
  };
}

/** Preço pela tarifa real, com um ruído determinístico pequeno (±`ruido`). */
function precoReal(km: number, minutos: number, i: number, ruido: number): number {
  const sinal = [1, -1, 0.5, -0.5, 0][i % 5];
  return (REAL.bandeirada + REAL.porKm * km + REAL.porMinuto * minutos) * (1 + sinal * ruido);
}

/** Corridas variadas: de 2,5 a 22 km, com o ritmo (min/km) mudando pelo trânsito. */
const VARIADAS: readonly [number, number][] = [
  [2.5, 8],
  [4, 14],
  [5.5, 11],
  [7, 21],
  [9, 18],
  [11, 33],
  [12.5, 24],
  [14, 39],
  [16, 30],
  [18, 50],
  [20, 38],
  [22, 58],
];

function sinteticas(ruido = 0.005): Quote[] {
  return VARIADAS.map(([km, min], i) => cotacao(km, min, precoReal(km, min, i, ruido)));
}

beforeEach(() => {
  proximoId = 1;
});

describe('pontos da calibração', () => {
  test('exclui as sem tempo de viagem e as que caem na corrida mínima; filtra o modo', () => {
    const quotes = [
      cotacao(10, 25, 30),
      cotacao(10, 25, 30, { viagemS: null }),
      // 2,50 + 1,40 × 1 + 0,25 × 4 = 4,90 < 7,00 (mínima)
      cotacao(1, 4, 8),
      cotacao(10, 25, 20, { modo: 'app_moto' }),
    ];
    const { validos, excluidos } = pontosDoModo(quotes, 'app_carro', TARIFAS, TRANSITO);

    expect(validos.map((p) => p.id)).toEqual([1]);
    expect(validos[0]).toMatchObject({ km: 10, minutos: 25, valor: 30, bruto: 2.5 + 14 + 6.25 });
    expect(excluidos).toEqual([
      { id: 2, motivo: 'sem-tempo' },
      { id: 3, motivo: 'tarifa-minima' },
    ]);
  });
});

describe('nível 2: regressão', () => {
  test('recupera os coeficientes com ruído pequeno', () => {
    const resultado = calibrarTarifa(sinteticas(), 'app_carro', TARIFAS, TRANSITO);

    expect(resultado.nivel).toBe(2);
    expect(resultado.variedade.suficiente).toBe(true);
    expect(resultado.variedade.condicao).toBeLessThan(CONDICAO_MAXIMA);
    expect(resultado.modelo).toEqual({
      nivel: 2,
      bandeirada: expect.closeTo(REAL.bandeirada, 0),
      porKm: expect.closeTo(REAL.porKm, 1),
      porMinuto: expect.closeTo(REAL.porMinuto, 1),
    });
    expect(resultado.outliers).toEqual([]);
    // Os ajustes padrão ficam bem abaixo da tarifa real; o modelo erra muito menos.
    expect(resultado.mapeCalibrado).toBeLessThan(2);
    expect(resultado.mapeAtual).toBeGreaterThan(5);
    expect(resultado.sugerir).toBe(true);
  });

  test('sem ruído, os coeficientes são exatos (salvo o arredondamento dos centavos)', () => {
    const quotes = VARIADAS.map(([km, min], i) => cotacao(km, min, precoReal(km, min, i, 0)));
    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.tarifasSugeridas).toEqual({
      ...TARIFAS,
      baseFare: 3.2,
      perKm: 1.62,
      perMinute: 0.21,
    });
  });

  test('um outlier (valor × 10) é marcado e não desloca o ajuste', () => {
    const quotes = sinteticas();
    const outlier = cotacao(9, 18, precoReal(9, 18, 0, 0) * 10);
    const sem = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    const com = calibrarTarifa([...quotes, outlier], 'app_carro', TARIFAS, TRANSITO);

    expect(com.outliers).toEqual([outlier.id]);
    expect(com.usadas).toBe(quotes.length);
    expect(com.nivel).toBe(2);
    if (com.modelo?.nivel !== 2 || sem.modelo?.nivel !== 2) throw new Error('esperava nível 2');
    expect(com.modelo.bandeirada).toBeCloseTo(sem.modelo.bandeirada, 6);
    expect(com.modelo.porKm).toBeCloseTo(sem.modelo.porKm, 6);
    expect(com.modelo.porMinuto).toBeCloseTo(sem.modelo.porMinuto, 6);
  });

  test('coeficientes nunca negativos', () => {
    // Preço que cai com os minutos: sem restrição, R$/min sairia negativo.
    const quotes = VARIADAS.map(([km, min], i) => cotacao(km, min, 4 + 2 * km - 0.05 * min + (i % 2) * 0.01));
    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    if (resultado.modelo?.nivel !== 2) throw new Error('esperava nível 2');
    expect(resultado.modelo.porMinuto).toBe(0);
    expect(resultado.modelo.bandeirada).toBeGreaterThanOrEqual(0);
    expect(resultado.modelo.porKm).toBeGreaterThan(0);
  });

  test('sem preço por km (R$/km zero) não há nível 2: os Ajustes exigem R$/km > 0', () => {
    const quotes = VARIADAS.map(([km, min]) => cotacao(km, min, 5 + 0.6 * min));
    expect(calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO).nivel).toBe(1);
  });
});

describe('dados sem variedade ficam no nível 1', () => {
  test('distâncias parecidas (amplitude abaixo de 5 km)', () => {
    const quotes = [4, 5, 6, 7, 8, 4.5, 5.5, 8.9].map((km, i) => cotacao(km, km * (2 + (i % 3) * 0.6), 20 + i));
    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.variedade.amplitudeKm).toBeLessThan(5);
    expect(resultado.nivel).toBe(1);
  });

  test('ritmo sempre igual: minutos proporcionais aos km (condição alta)', () => {
    const quotes = VARIADAS.map(([km], i) => cotacao(km, km * 2.2, precoReal(km, km * 2.2, i, 0.005)));
    const variedade = variedadeDosDados(pontosDoModo(quotes, 'app_carro', TARIFAS, TRANSITO).validos);
    expect(variedade.amplitudeKm).toBeGreaterThanOrEqual(5);
    expect(variedade.condicao).toBeGreaterThan(CONDICAO_MAXIMA);
    expect(calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO).nivel).toBe(1);
  });

  test('poucas cotações (menos de 8) ficam no nível 1', () => {
    expect(calibrarTarifa(sinteticas().slice(0, 7), 'app_carro', TARIFAS, TRANSITO).nivel).toBe(1);
  });

  test('menos de 5 válidas: nível 0, sem sugestão', () => {
    const quotes = [...sinteticas().slice(0, MIN_COTACOES_NIVEL_1 - 1), cotacao(5, 10, 20, { viagemS: null })];
    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado).toMatchObject({
      nivel: 0,
      totalCotacoes: 5,
      semTempo: 1,
      modelo: null,
      sugerir: false,
      tarifasSugeridas: null,
    });
    expect(fraseDaCalibracao(resultado)).toBeNull();
  });
});

describe('nível 1 e validação leave-one-out', () => {
  // Distâncias parecidas (nível 1) e razões valor ÷ estimativa de 1,1 a 1,5.
  const RAZOES = [1.1, 1.2, 1.3, 1.4, 1.5];
  function casoAMao(): Quote[] {
    return RAZOES.map((razao, i) => {
      const km = 10 + i * 0.5;
      const bruto = TARIFAS.baseFare + TARIFAS.perKm * km + TARIFAS.perMinute * 20;
      return cotacao(km, 20, razao * bruto);
    });
  }

  test('fator = mediana das razões', () => {
    const resultado = calibrarTarifa(casoAMao(), 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.nivel).toBe(1);
    expect(resultado.modelo).toEqual({ nivel: 1, fator: expect.closeTo(1.3, 3) });
    expect(resultado.diferencaPercentual).toBeCloseTo(30, 1);
    expect(fraseDaCalibracao(resultado)).toBe(
      'Pelas suas 5 corridas, a tarifa real fica 30% acima dos seus ajustes.'
    );
  });

  test('MAPE leave-one-out conferido à mão', () => {
    // Sem a 1ª (1,1), a mediana das outras é 1,35: erro |1,35 − 1,1| / 1,1 = 22,73%.
    // 2ª: 1,35 → 12,50%; 3ª: 1,30 → 0%; 4ª: 1,25 → 10,71%; 5ª: 1,25 → 16,67%.
    // Média: 12,52%. Atual (fator 1): 9,09; 16,67; 23,08; 28,57; 33,33 → 22,15%.
    const resultado = calibrarTarifa(casoAMao(), 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.mapeCalibrado).toBeCloseTo(12.52, 1);
    expect(resultado.mapeAtual).toBeCloseTo(22.15, 1);
    expect(resultado.sugerir).toBe(true);
  });

  test('nível 1 multiplica bandeirada, R$/km e R$/min; mínima e espera não mudam', () => {
    expect(aplicarModelo(TARIFAS, { nivel: 1, fator: 1.2 })).toEqual({
      ...TARIFAS,
      baseFare: 3,
      perKm: 1.68,
      perMinute: 0.3,
    });
    expect(
      aplicarModelo(TARIFAS, { nivel: 2, bandeirada: 3.204, porKm: 1.6249, porMinuto: 0.2051 })
    ).toEqual({ ...TARIFAS, baseFare: 3.2, perKm: 1.62, perMinute: 0.21 });
  });

  test('sem melhora de 10%, não sugere', () => {
    expect(MELHORA_MINIMA_RELATIVA).toBe(0.1);
    // Os ajustes já acertam em cheio: não há o que melhorar.
    const exatas = VARIADAS.slice(0, 6).map(([km, min]) =>
      cotacao(km, min, TARIFAS.baseFare + TARIFAS.perKm * km + TARIFAS.perMinute * min)
    );
    const resultado = calibrarTarifa(exatas, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.mapeAtual).toBeCloseTo(0, 1);
    expect(resultado.sugerir).toBe(false);
    expect(fraseDaCalibracao(resultado)).toBe('Pelas suas 6 corridas, a tarifa real bate com os seus ajustes.');
  });

  test('tarifa real abaixo dos ajustes', () => {
    const quotes = RAZOES.map((_, i) => {
      const km = 10 + i * 0.5;
      return cotacao(km, 20, 0.85 * (TARIFAS.baseFare + TARIFAS.perKm * km + TARIFAS.perMinute * 20));
    });
    expect(fraseDaCalibracao(calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO))).toBe(
      'Pelas suas 5 corridas, a tarifa real fica 15% abaixo dos seus ajustes.'
    );
  });
});

describe('comparativo por app', () => {
  function corridas(app: AppDeCorridaId, razao: number, quantidade: number): Quote[] {
    return Array.from({ length: quantidade }, (_, i) => {
      const km = 6 + i;
      return cotacao(km, 2.5 * km, razao * (TARIFAS.baseFare + TARIFAS.perKm * km + TARIFAS.perMinute * 2.5 * km), {
        app,
      });
    });
  }

  test('a 99 saiu em média X% abaixo do Uber', () => {
    const itens = comparativoPorApp([...corridas('uber', 1.2, 5), ...corridas('99', 1.1, 5)], 'app_carro', TARIFAS, TRANSITO);
    expect(itens).toEqual([
      {
        app: '99',
        referencia: 'uber',
        diferencaPercentual: expect.closeTo(-8.33, 1),
        cotacoes: 5,
        cotacoesReferencia: 5,
      },
    ]);
    expect(fraseDoComparativo(itens[0])).toBe('Nas suas corridas, a 99 saiu em média 8% abaixo do Uber.');
  });

  test('um app 10% mais barato não vira outlier (piso da dispersão)', () => {
    const quotes = [...corridas('uber', 1.0, 8), ...corridas('99', 0.9, 5)];
    expect(calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO).outliers).toEqual([]);
  });

  test('sem 5 cotações de cada app, não compara', () => {
    expect(comparativoPorApp([...corridas('uber', 1.2, 5), ...corridas('99', 1.1, 4)], 'app_carro', TARIFAS, TRANSITO)).toEqual([]);
  });

  test('sem o Uber, compara com o próximo app; frase com artigo certo', () => {
    const itens = comparativoPorApp([...corridas('99', 1.0, 5), ...corridas('indrive', 1.1, 6)], 'app_carro', TARIFAS, TRANSITO);
    expect(itens).toMatchObject([{ app: 'indrive', referencia: '99' }]);
    expect(fraseDoComparativo(itens[0])).toBe('Nas suas corridas, o inDrive saiu em média 10% acima da 99.');
    expect(fraseDoComparativo({ ...itens[0], diferencaPercentual: 0.2 })).toBe(
      'Nas suas corridas, o inDrive saiu em média pelo mesmo preço da 99.'
    );
  });
});

describe('desfazer a atualização', () => {
  test('guarda, lê e remove as tarifas anteriores por modo', () => {
    expect(CHAVE_TARIFAS_ANTERIORES).toBe('calibracao-tarifas-anteriores.v1');
    const texto = guardarTarifasAnteriores({}, 'app_carro', TARIFAS);
    const lidas = lerTarifasAnteriores(texto);
    expect(lidas).toEqual({ app_carro: { baseFare: 2.5, perKm: 1.4, perMinute: 0.25 } });
    expect(lerTarifasAnteriores(semTarifasAnteriores(lidas, 'app_carro'))).toEqual({});
  });

  test('ignora dados corrompidos', () => {
    expect(lerTarifasAnteriores(null)).toEqual({});
    expect(lerTarifasAnteriores('{')).toEqual({});
    expect(lerTarifasAnteriores('[1]')).toEqual({});
    expect(lerTarifasAnteriores('{"app_carro":{"baseFare":-1,"perKm":1,"perMinute":1}}')).toEqual({});
  });
});

describe('outliers para a lista de cotações', () => {
  test('junta os outliers dos dois modos, cada um com os seus ajustes', () => {
    const carro = sinteticas();
    const outlierCarro = cotacao(9, 18, precoReal(9, 18, 0, 0) * 10);
    const moto = VARIADAS.map(([km, min], i) =>
      cotacao(km, min, precoReal(km, min, i, 0.005) * 0.6, { modo: 'app_moto' })
    );
    const outlierMoto = cotacao(12.5, 24, precoReal(12.5, 24, 0, 0) * 0.6 * 8, { modo: 'app_moto' });
    const ids = outliersDasCotacoes([...carro, outlierCarro, ...moto, outlierMoto], {
      app_carro: TARIFAS,
      app_moto: DEFAULT_SETTINGS.rideMoto,
    }, TRANSITO);
    expect([...ids].sort((a, b) => a - b)).toEqual([outlierCarro.id, outlierMoto.id]);
  });

  test('sem cotações suficientes, nenhum outlier', () => {
    const ids = outliersDasCotacoes(sinteticas().slice(0, 3), {
      app_carro: TARIFAS,
      app_moto: DEFAULT_SETTINGS.rideMoto,
    }, TRANSITO);
    expect(ids.size).toBe(0);
  });
});

describe('textos da tela', () => {
  test('explica o nível alcançado e o que falta', () => {
    expect(explicacaoDoNivel(calibrarTarifa(sinteticas().slice(0, 3), 'app_carro', TARIFAS, TRANSITO))).toBe(
      'Ainda não dá para calibrar: faltam 2 cotações (mínimo de 5).'
    );
    expect(explicacaoDoNivel(calibrarTarifa(sinteticas().slice(0, 4), 'app_carro', TARIFAS, TRANSITO))).toBe(
      'Ainda não dá para calibrar: falta 1 cotação (mínimo de 5).'
    );
    expect(explicacaoDoNivel(calibrarTarifa(sinteticas().slice(0, 6), 'app_carro', TARIFAS, TRANSITO))).toBe(
      'Nível 1: um fator único sobre os seus ajustes; para o nível 2, faltam 2 cotações fora dos horários de pico (mínimo de 8).'
    );
    const curtas = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5].map((km, i) =>
      cotacao(km, km * (2 + (i % 3)), precoReal(km, km * (2 + (i % 3)), i, 0))
    );
    expect(explicacaoDoNivel(calibrarTarifa(curtas, 'app_carro', TARIFAS, TRANSITO))).toMatch(
      /^Nível 1: .*variar pelo menos 5 km/
    );
    expect(explicacaoDoNivel(calibrarTarifa(sinteticas(), 'app_carro', TARIFAS, TRANSITO))).toMatch(/^Nível 2:/);
  });

  test('percentual com uma casa', () => {
    expect(formatarPercentual(10.66)).toBe('10,7%');
    expect(formatarPercentual(7)).toBe('7,0%');
  });
});

test('a alteração dos Ajustes troca só bandeirada, R$/km e R$/min do grupo do modo', () => {
  const tarifas = { ...TARIFAS, baseFare: 3, perKm: 1.5, perMinute: 0.2 };
  expect(patchDasTarifas('app_carro', tarifas)).toEqual({
    rideCar: { baseFare: 3, perKm: 1.5, perMinute: 0.2 },
  });
  expect(patchDasTarifas('app_moto', tarifas)).toEqual({
    rideMoto: { baseFare: 3, perKm: 1.5, perMinute: 0.2 },
  });
});

describe('pico tratado como tarifa dinâmica, não como tarifa', () => {
  /** Dinâmica do gerador no pico: +25%. */
  const DINAMICA_NO_PICO = 1.25;
  /** No pico o trânsito deixa a corrida 50% mais lenta (mais minutos para os mesmos km). */
  const LENTIDAO_NO_PICO = 1.5;

  /**
   * Como os dados de exemplo: fora do pico (10:00) a tarifa real; no pico (07:30 e 17:30) as
   * mesmas distâncias, mais lentas e com dinâmica. Ruído de ±0,5%.
   */
  function comDinamica(): Quote[] {
    const fora = VARIADAS.map(([km, min], i) => cotacao(km, min, precoReal(km, min, i, 0.005)));
    const pico = VARIADAS.map(([km, min], i) => {
      const minutos = min * LENTIDAO_NO_PICO;
      return cotacao(km, minutos, precoReal(km, minutos, i + 2, 0.005) * DINAMICA_NO_PICO, {
        horario: i % 2 === 0 ? 7 * 60 + 30 : 17 * 60 + 30,
      });
    });
    return [...fora, ...pico];
  }

  test('o nível 2 recupera a tarifa real e o pico sai como dinâmica', () => {
    const quotes = comDinamica();
    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);

    expect(resultado.nivel).toBe(2);
    expect(resultado.foraDoPico).toBe(12);
    expect(resultado.usadasNaBase).toBe(12);
    expect(resultado.outliers).toEqual([]);
    expect(resultado.modelo).toEqual({
      nivel: 2,
      bandeirada: expect.closeTo(REAL.bandeirada, 0), // ± 0,5
      porKm: expect.closeTo(REAL.porKm, 1), // ± 0,05
      porMinuto: expect.closeTo(REAL.porMinuto, 2), // ± 0,005
    });
    if (resultado.modelo?.nivel !== 2) throw new Error('nível 2 esperado');

    expect(resultado.pico).toEqual({
      percentual: expect.closeTo((DINAMICA_NO_PICO - 1) * 100, 0), // 25 ± 0,5
      cotacoesNoPico: 12,
      cotacoesForaDoPico: 12,
    });
    expect(fraseDoPico(resultado.pico!)).toBe('No pico, suas corridas saem 25% acima da base (12 corridas).');
    expect(rotuloDaBase(resultado)).toBe('Tarifa base (fora do pico, 12 corridas)');
    // O MAPE é medido fora do pico, o domínio da tarifa base.
    expect(resultado.avaliadas).toBe('fora-do-pico');
    expect(resultado.mapeCalibrado).toBeLessThan(2);
  });

  test('com todas as cotações juntas, a regressão jogaria a dinâmica no R$/min (o erro evitado)', () => {
    const quotes = comDinamica();
    const [, , porMinutoJunto] = minimosQuadradosNaoNegativos(
      quotes.map((q) => [1, q.distanciaM / 1000, (q.viagemS ?? 0) / 60]),
      quotes.map((q) => q.valorCentavos / 100)
    );
    expect(porMinutoJunto).toBeGreaterThan(REAL.porMinuto * 1.4);
  });

  test('janelas semiabertas, como no comparador: 07:00 é pico, 09:00 não', () => {
    const quotes = [
      cotacao(10, 25, 30, { horario: 7 * 60 }),
      cotacao(10, 25, 30, { horario: 9 * 60 }),
      cotacao(10, 25, 30, { horario: 6 * 60 + 59 }),
      cotacao(10, 25, 30, { horario: 18 * 60 + 59 }),
      cotacao(10, 25, 30, { horario: 19 * 60 }),
    ];
    expect(pontosDoModo(quotes, 'app_carro', TARIFAS, TRANSITO).validos.map((p) => p.pico)).toEqual([
      true,
      false,
      false,
      true,
      false,
    ]);
  });

  test('poucas cotações fora do pico: nível 1 com todas, e o motivo na tela', () => {
    const quotes = comDinamica().slice(6); // 6 fora do pico + 12 no pico
    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.nivel).toBe(1);
    expect(resultado.foraDoPico).toBe(6);
    expect(resultado.usadas).toBe(18);
    expect(resultado.usadasNaBase).toBeNull();
    expect(resultado.avaliadas).toBe('todas');
    expect(explicacaoDoNivel(resultado)).toBe(
      'Nível 1: um fator único sobre os seus ajustes; para o nível 2, faltam 2 cotações fora dos horários de pico (mínimo de 8).'
    );
    // O pico ainda aparece, comparado com as corridas fora do pico.
    expect(resultado.pico?.cotacoesNoPico).toBe(12);
  });

  test('pico sem 3 cotações: não mostra a dinâmica', () => {
    const quotes = [...sinteticas(), ...comDinamica().slice(12, 14)];
    expect(calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO).pico).toBeNull();
  });
});

describe('diferença entre apps', () => {
  test('a 99 mais barata e mais frequente nas corridas rápidas não vira preço por minuto', () => {
    // A 99 cobra 10% menos e aparece em 3 das 5 corridas rápidas (< 2,5 min/km) e em 2 das 7
    // lentas. (Se aparecesse só nas rápidas, desconto e R$/min seriam indistinguíveis: nenhum
    // método separa os dois.)
    const da99 = new Set([1, 2, 6, 7, 10]);
    const quotes = VARIADAS.map(([km, min], i) =>
      cotacao(km, min, precoReal(km, min, i, 0.005) * (da99.has(i) ? 0.9 : 1), {
        app: da99.has(i) ? '99' : 'uber',
      })
    );

    const resultado = calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.nivel).toBe(2);
    expect(resultado.outliers).toEqual([]);
    // No nível do app típico (aqui, o Uber, com 7 das 12 corridas): 3,206 + 1,614/km + 0,2084/min.
    expect(resultado.modelo).toEqual({
      nivel: 2,
      bandeirada: expect.closeTo(REAL.bandeirada, 0),
      porKm: expect.closeTo(REAL.porKm, 1),
      porMinuto: expect.closeTo(REAL.porMinuto, 2),
    });

    // Sem a normalização, o desconto da 99 infla o R$/min.
    const [, , porMinutoSem] = minimosQuadradosNaoNegativos(
      quotes.map((q) => [1, q.distanciaM / 1000, (q.viagemS ?? 0) / 60]),
      quotes.map((q) => q.valorCentavos / 100)
    );
    // 0,309/min: 47% acima do real.
    expect(porMinutoSem).toBeGreaterThan(REAL.porMinuto * 1.3);
  });

  test('um app só: fator 1, valores intactos e o nível 2 normal', () => {
    const quotes = sinteticas(); // todas do Uber
    const pontos = pontosDoModo(quotes, 'app_carro', TARIFAS, TRANSITO).validos;
    expect(normalizarPorApp(pontos, (p) => p.bruto)).toEqual(pontos);
    expect(calibrarTarifa(quotes, 'app_carro', TARIFAS, TRANSITO).nivel).toBe(2);
  });

  test('app com menos de 3 cotações fica com fator 1', () => {
    const pontos = pontosDoModo(
      [cotacao(5, 12, 10), cotacao(8, 20, 16), cotacao(12, 30, 24), cotacao(6, 15, 9, { app: '99' })],
      'app_carro',
      TARIFAS,
      TRANSITO
    ).validos;
    const normalizados = normalizarPorApp(pontos, (p) => p.bruto);
    expect(normalizados.find((p) => p.app === '99')?.valor).toBe(9);
  });

  test('o fator do app é medido só entre cotações fora do pico (as da regressão)', () => {
    // Fora do pico os dois apps cobram igual; no pico, só a 99 aparece, com dinâmica de +30%.
    // Se o fator misturasse os grupos, a 99 pareceria mais cara e a base sairia distorcida.
    const fora = VARIADAS.map(([km, min], i) =>
      cotacao(km, min, precoReal(km, min, i, 0.005), { app: i % 2 === 0 ? 'uber' : '99' })
    );
    const pico = VARIADAS.slice(0, 6).map(([km, min], i) =>
      cotacao(km, min, precoReal(km, min, i, 0) * 1.3, { app: '99', horario: 17 * 60 + 30 })
    );
    const resultado = calibrarTarifa([...fora, ...pico], 'app_carro', TARIFAS, TRANSITO);
    const soFora = calibrarTarifa(fora, 'app_carro', TARIFAS, TRANSITO);
    expect(resultado.nivel).toBe(2);
    expect(resultado.modelo).toEqual(soFora.modelo);
  });
});
