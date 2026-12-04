import {
  AVISO_CUSTO_CARRO,
  calcularOpcoes,
  classificarOpcoes,
  compararModos,
  custoCarro,
  dividirOpcoes,
  custoCorrida,
  duracaoMoto,
  economiaMensal,
  esperaOnibus,
  fraseEconomia,
  normalizarPessoas,
  OBSERVACAO_ONIBUS,
  PESSOAS_OPCOES,
  projetarMes,
  type EntradaComparacao,
  type Modo,
  type OpcaoTransporte,
} from '@/lib/comparador';
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '@/lib/settings';

/** Minutos desde a meia-noite a partir de "HH:MM". */
function hora(texto: string): number {
  const [h, m] = texto.split(':').map(Number);
  return h * 60 + m;
}

/** Rota de referência: 10 km e 20 min sem trânsito, com os ajustes padrão. */
function entrada(partida: string, ajustes: Settings = DEFAULT_SETTINGS): EntradaComparacao {
  return {
    distanciaMetros: 10_000,
    duracaoBaseSegundos: 1_200,
    partidaMinutos: hora(partida),
    ajustes,
  };
}

function porModo<T extends { modo: Modo }>(lista: readonly T[]): Record<Modo, T> {
  const buscar = (modo: Modo): T => {
    const item = lista.find((candidato) => candidato.modo === modo);
    if (!item) throw new Error(`Faltou o modo ${modo}`);
    return item;
  };
  return { carro: buscar('carro'), onibus: buscar('onibus'), app: buscar('app'), moto: buscar('moto') };
}

/** Opção mínima para testar a classificação isoladamente. */
function opcao(modo: Modo, custo: number, minutos: number): OpcaoTransporte {
  return {
    modo,
    custo,
    custoMinimo: custo,
    custoMaximo: custo,
    tempoSegundos: minutos * 60,
    observacao: null,
  };
}

describe('fórmulas de cada modo', () => {
  test('carro a combustível: km ÷ consumo × preço + estacionamento', () => {
    const carro = { ...DEFAULT_SETTINGS.car, fuelConsumption: 12, fuelPrice: 6, parkingPerTrip: 8 };
    expect(custoCarro(18, carro)).toBeCloseTo(18 / 12 * 6 + 8);
  });

  test('carro elétrico: km ÷ km/kWh × R$/kWh + estacionamento', () => {
    const carro = { ...DEFAULT_SETTINGS.car, engine: 'eletrico' as const, parkingPerTrip: 8 };
    // 10 km ÷ 6 km/kWh × R$ 0,95 + R$ 8
    expect(custoCarro(10, carro)).toBeCloseTo(10 / 6 * 0.95 + 8);
  });

  test('corrida: bandeirada + km + minutos', () => {
    expect(custoCorrida(10, 23, DEFAULT_SETTINGS.rideCar)).toBeCloseTo(2.5 + 14 + 5.75);
  });

  test('corrida mínima', () => {
    // 2,50 + 1 km × 1,40 + 2 min × 0,25 = 4,40 < mínima de 7,00
    expect(custoCorrida(1, 2, DEFAULT_SETTINGS.rideCar)).toBe(7);
  });

  test.each([
    [15, 7.5],
    [30, 15],
    [0, 0],
  ])('ônibus a cada %d min: espera média de %d min', (intervalo, espera) => {
    expect(esperaOnibus(intervalo)).toBe(espera);
  });

  test('moto sofre só 40% do atraso do trânsito', () => {
    expect(duracaoMoto(1_200, 1.6)).toBeCloseTo(1_200 * 1.24);
    expect(duracaoMoto(1_200, 1)).toBe(1_200);
  });
});

describe('calcularOpcoes', () => {
  test('fora do pico (12:00, fator 1,15)', () => {
    const opcoes = porModo(calcularOpcoes(entrada('12:00')));

    // Carro: 10 km ÷ 10 km/l × R$ 6,50; 20 min × 1,15 + 5 min para estacionar
    expect(opcoes.carro.custo).toBeCloseTo(6.5);
    expect(opcoes.carro.custoMinimo).toBe(opcoes.carro.custo);
    expect(opcoes.carro.custoMaximo).toBe(opcoes.carro.custo);
    expect(opcoes.carro.tempoSegundos).toBeCloseTo(1_380 + 300);
    expect(opcoes.carro.observacao).toBe(AVISO_CUSTO_CARRO);

    // Ônibus: 1 tarifa; 6 min de caminhada + 7,5 de espera (15 ÷ 2) + 20 min × 1,15 × 1,5
    expect(opcoes.onibus.custo).toBe(5);
    expect(opcoes.onibus.tempoSegundos).toBeCloseTo(810 + 2_070);
    expect(opcoes.onibus.observacao).toBe(OBSERVACAO_ONIBUS);

    // App: 2,50 + 10 × 1,40 + 23 min × 0,25; faixa −10% / +25%; 5 min de espera
    expect(opcoes.app.custo).toBeCloseTo(22.25);
    expect(opcoes.app.custoMinimo).toBeCloseTo(22.25 * 0.9);
    expect(opcoes.app.custoMaximo).toBeCloseTo(22.25 * 1.25);
    expect(opcoes.app.tempoSegundos).toBeCloseTo(300 + 1_380);

    // Moto: 20 min × (1 + 0,15 × 0,4) = 21,2 min; 2 + 10 × 1 + 21,2 × 0,15
    expect(opcoes.moto.custo).toBeCloseTo(15.18);
    expect(opcoes.moto.tempoSegundos).toBeCloseTo(300 + 1_272);
  });

  test('no pico (07:30, fator 1,6)', () => {
    const opcoes = porModo(calcularOpcoes(entrada('07:30')));

    expect(opcoes.carro.custo).toBeCloseTo(6.5); // o custo do carro não depende do trânsito
    expect(opcoes.carro.tempoSegundos).toBeCloseTo(1_920 + 300);
    expect(opcoes.onibus.tempoSegundos).toBeCloseTo(810 + 2_880);
    expect(opcoes.app.custo).toBeCloseTo(2.5 + 14 + 32 * 0.25);
    expect(opcoes.app.tempoSegundos).toBeCloseTo(300 + 1_920);
    // Moto: 20 min × (1 + 0,6 × 0,4) = 24,8 min
    expect(opcoes.moto.custo).toBeCloseTo(2 + 10 + 24.8 * 0.15);
    expect(opcoes.moto.tempoSegundos).toBeCloseTo(300 + 1_488);
  });

  test('no pico, o sentido da viagem escolhe o fator (Torquato Tapajós ↔ Centro)', () => {
    const bairro = { latitude: -3.04, longitude: -60.0255 };
    const centro = { latitude: -3.1302, longitude: -60.0235 };
    const carro = (partida: string, trajeto: EntradaComparacao['trajeto']) =>
      porModo(calcularOpcoes({ ...entrada(partida), trajeto })).carro.tempoSegundos - 300;
    const indo = { origem: bairro, destino: centro };
    const voltando = { origem: centro, destino: bairro };

    expect(carro('07:30', indo)).toBeCloseTo(1_200 * 1.6);
    expect(carro('07:30', voltando)).toBeCloseTo(1_200 * 1.25);
    expect(carro('18:00', indo)).toBeCloseTo(1_200 * 1.25);
    expect(carro('18:00', voltando)).toBeCloseTo(1_200 * 1.6);
    expect(carro('12:00', indo)).toBeCloseTo(1_200 * 1.15);
    expect(carro('07:30', null)).toBeCloseTo(1_200 * 1.6);
  });

  test('o contrafluxo vale para todos os modos', () => {
    const trajeto = {
      origem: { latitude: -3.1302, longitude: -60.0235 },
      destino: { latitude: -3.04, longitude: -60.0255 },
    };
    const opcoes = porModo(calcularOpcoes({ ...entrada('07:30'), trajeto }));
    expect(opcoes.onibus.tempoSegundos).toBeCloseTo(810 + 1_200 * 1.25 * 1.5);
    expect(opcoes.app.tempoSegundos).toBeCloseTo(300 + 1_200 * 1.25);
    expect(opcoes.moto.tempoSegundos).toBeCloseTo(300 + 1_200 * (1 + 0.25 * 0.4));
  });

  // Exemplo documentado no PROJETO.md: o Google Maps dá ~24 min porta a porta de ônibus.
  test.each([
    ['12:00', 20.5], // fora do pico
    ['07:30', 21.1], // contrafluxo
    ['18:00', 23.3], // no sentido
  ])('validação: T1 → Amazonas Shopping às %s leva %d min de ônibus', (partida, minutos) => {
    const { onibus } = porModo(
      calcularOpcoes({
        distanciaMetros: 4_427.8,
        duracaoBaseSegundos: 244.4,
        partidaMinutos: hora(partida),
        ajustes: DEFAULT_SETTINGS,
        trajeto: {
          origem: { latitude: -3.1228534, longitude: -60.02667 },
          destino: { latitude: -3.0943356, longitude: -60.0225154 },
        },
      })
    );
    expect(onibus.tempoSegundos / 60).toBeCloseTo(minutos, 1);
  });

  test('pico deixa tudo mais lento que fora do pico, exceto custos fixos', () => {
    const pico = porModo(calcularOpcoes(entrada('18:00')));
    const foraDoPico = porModo(calcularOpcoes(entrada('12:00')));
    for (const modo of ['carro', 'onibus', 'app', 'moto'] as const) {
      expect(pico[modo].tempoSegundos).toBeGreaterThan(foraDoPico[modo].tempoSegundos);
    }
    expect(pico.onibus.custo).toBe(foraDoPico.onibus.custo);
    expect(pico.app.custo).toBeGreaterThan(foraDoPico.app.custo);
  });

  test('corrida mínima: a faixa não fica abaixo da mínima', () => {
    // 1 km em 2 min: os apps cobram a corrida mínima
    const opcoes = porModo(
      calcularOpcoes({ ...entrada('12:00'), distanciaMetros: 1_000, duracaoBaseSegundos: 120 })
    );
    expect(opcoes.app.custo).toBe(7);
    expect(opcoes.app.custoMinimo).toBe(7);
    expect(opcoes.app.custoMaximo).toBeCloseTo(8.75);
    expect(opcoes.moto.custo).toBe(6);
    expect(opcoes.moto.custoMinimo).toBe(6);
    expect(opcoes.moto.custoMaximo).toBeCloseTo(7.5);
  });

  test('motor elétrico com estacionamento', () => {
    const ajustes = mergeSettings(DEFAULT_SETTINGS, {
      car: { engine: 'eletrico', parkingPerTrip: 8 },
    });
    const { carro } = porModo(calcularOpcoes(entrada('12:00', ajustes)));
    expect(carro.custo).toBeCloseTo(10 / 6 * 0.95 + 8);
    expect(carro.observacao?.replace(/ /g, ' ')).toBe(
      `Inclui R$ 8,00 de estacionamento. ${AVISO_CUSTO_CARRO}`
    );
  });

  test('o carro próprio sempre avisa que o custo é parcial', () => {
    expect(AVISO_CUSTO_CARRO).toBe(
      'Considera só combustível/energia e estacionamento; não inclui IPVA, seguro, manutenção e depreciação.'
    );
  });

  test('cada modo soma só os próprios tempos fixos', () => {
    // Sem trânsito e com um valor diferente (potência de 2) para cada tempo fixo: qualquer
    // mistura entre os modos mudaria a soma e o teste falharia.
    const ajustes = mergeSettings(DEFAULT_SETTINGS, {
      traffic: { offPeakFactor: 1 },
      car: { parkingWalkMinutes: 1 },
      bus: { walkMinutes: 2, intervalMinutes: 8 },
      rideCar: { waitMinutes: 8 },
      rideMoto: { waitMinutes: 16 },
    });
    const opcoes = porModo(calcularOpcoes(entrada('12:00', ajustes)));

    expect(opcoes.carro.tempoSegundos).toBe(1_200 + 1 * 60); // + estacionar
    expect(opcoes.onibus.tempoSegundos).toBe(1_200 * 1.5 + (2 + 4) * 60); // + caminhada + metade do intervalo
    expect(opcoes.app.tempoSegundos).toBe(1_200 + 8 * 60); // + espera do motorista (carro)
    expect(opcoes.moto.tempoSegundos).toBe(1_200 + 16 * 60); // + espera do motorista (moto)
  });

  test.each([
    ['estacionar (carro)', { car: { parkingWalkMinutes: 10 } }, 'carro'],
    ['caminhada (ônibus)', { bus: { walkMinutes: 11 } }, 'onibus'],
    ['espera no ponto: +10 min de intervalo (ônibus)', { bus: { intervalMinutes: 25 } }, 'onibus'],
    ['espera do motorista (carro por app)', { rideCar: { waitMinutes: 10 } }, 'app'],
    ['espera do motorista (moto)', { rideMoto: { waitMinutes: 10 } }, 'moto'],
  ] as const)('mudar %s em +5 min só muda o tempo de %s', (_nome, patch, modoAfetado) => {
    const antes = porModo(calcularOpcoes(entrada('07:30')));
    const depois = porModo(calcularOpcoes(entrada('07:30', mergeSettings(DEFAULT_SETTINGS, patch))));

    for (const modo of ['carro', 'onibus', 'app', 'moto'] as const) {
      const diferenca = depois[modo].tempoSegundos - antes[modo].tempoSegundos;
      expect(diferenca).toBeCloseTo(modo === modoAfetado ? 5 * 60 : 0);
    }
  });

  test('usa os tempos de caminhada e espera dos ajustes', () => {
    const ajustes = mergeSettings(DEFAULT_SETTINGS, {
      car: { parkingWalkMinutes: 0 },
      bus: { walkMinutes: 0, intervalMinutes: 0 },
      rideCar: { waitMinutes: 0 },
      rideMoto: { waitMinutes: 0 },
      traffic: { offPeakFactor: 1 },
    });
    const opcoes = porModo(calcularOpcoes(entrada('12:00', ajustes)));
    expect(opcoes.carro.tempoSegundos).toBe(1_200);
    expect(opcoes.onibus.tempoSegundos).toBe(1_800);
    expect(opcoes.app.tempoSegundos).toBe(1_200);
    expect(opcoes.moto.tempoSegundos).toBe(1_200);
  });
});

describe('classificarOpcoes', () => {
  test('rota de referência fora do pico, preferência 0,5', () => {
    // Custos: carro 6,50 | ônibus 5,00 | app 22,25 | moto 15,18
    // Tempos: carro 28 min | ônibus 60 min | app 28 min | moto 26 min
    const classificadas = compararModos(entrada('12:00'));

    expect(classificadas.map((o) => o.modo)).toEqual(['carro', 'moto', 'onibus', 'app']);
    const selos = Object.fromEntries(classificadas.map((o) => [o.modo, o.selos]));
    expect(selos).toEqual({
      carro: ['melhor-equilibrio'],
      moto: ['mais-rapido'],
      onibus: ['mais-barato'],
      app: [],
    });
  });

  test('preferência 0 = só economia: o melhor equilíbrio é o mais barato', () => {
    const classificadas = classificarOpcoes(calcularOpcoes(entrada('12:00')), 0);
    expect(classificadas[0].modo).toBe('onibus');
    expect(classificadas[0].selos).toEqual(['mais-barato', 'melhor-equilibrio']);
    expect(classificadas.map((o) => o.modo)).toEqual(['onibus', 'carro', 'moto', 'app']);
  });

  test('preferência 1 = só rapidez: o melhor equilíbrio é o mais rápido', () => {
    const classificadas = classificarOpcoes(calcularOpcoes(entrada('12:00')), 1);
    expect(classificadas[0].modo).toBe('moto');
    expect(classificadas[0].selos).toEqual(['mais-rapido', 'melhor-equilibrio']);
    expect(classificadas.at(-1)?.modo).toBe('onibus');
  });

  test('preferência fora de 0–1 é limitada', () => {
    const opcoes = calcularOpcoes(entrada('12:00'));
    expect(classificarOpcoes(opcoes, -3).map((o) => o.modo)).toEqual(
      classificarOpcoes(opcoes, 0).map((o) => o.modo)
    );
    expect(classificarOpcoes(opcoes, 7).map((o) => o.modo)).toEqual(
      classificarOpcoes(opcoes, 1).map((o) => o.modo)
    );
  });

  test('empate no custo (no centavo): os dois são "Mais barato"', () => {
    const classificadas = classificarOpcoes(
      [opcao('carro', 5.001, 30), opcao('onibus', 5, 50), opcao('app', 20, 25)],
      0.5
    );
    const baratos = classificadas.filter((o) => o.selos.includes('mais-barato'));
    expect(baratos.map((o) => o.modo).sort()).toEqual(['carro', 'onibus']);
  });

  test('empate no tempo (no minuto exibido): os dois são "Mais rápido"', () => {
    const classificadas = classificarOpcoes(
      [
        opcao('carro', 10, 25),
        { ...opcao('moto', 12, 0), tempoSegundos: 25 * 60 + 20 },
        opcao('onibus', 5, 60),
      ],
      0.5
    );
    const rapidos = classificadas.filter((o) => o.selos.includes('mais-rapido'));
    expect(rapidos.map((o) => o.modo).sort()).toEqual(['carro', 'moto']);
  });

  test('empate no equilíbrio: os dois recebem o selo e a ordem segue custo, tempo e modo', () => {
    // Pontuação 0,5 para os dois: um é o mais barato e o mais lento, o outro o contrário.
    const classificadas = classificarOpcoes(
      [opcao('app', 20, 10), opcao('onibus', 5, 40)],
      0.5
    );
    expect(classificadas.map((o) => o.selos)).toEqual([
      ['mais-barato', 'melhor-equilibrio'],
      ['mais-rapido', 'melhor-equilibrio'],
    ]);
    // Desempate pelo menor custo.
    expect(classificadas.map((o) => o.modo)).toEqual(['onibus', 'app']);
  });

  test('tudo igual: todos recebem os três selos, na ordem dos modos', () => {
    const classificadas = classificarOpcoes(
      [opcao('moto', 8, 20), opcao('carro', 8, 20), opcao('app', 8, 20)],
      0.5
    );
    expect(classificadas.map((o) => o.modo)).toEqual(['carro', 'app', 'moto']);
    for (const o of classificadas) {
      expect(o.selos).toEqual(['mais-barato', 'mais-rapido', 'melhor-equilibrio']);
    }
  });

  test('lista vazia', () => {
    expect(classificarOpcoes([], 0.5)).toEqual([]);
  });
});

describe('projeção mensal', () => {
  const opcoes = calcularOpcoes(entrada('12:00'));

  test('ida e volta × dias por mês', () => {
    const mes = porModo(projetarMes(opcoes, { idaEVolta: true, diasPorMes: 22 }));
    expect(mes.onibus.custo).toBeCloseTo(5 * 2 * 22);
    expect(mes.carro.custo).toBeCloseTo(6.5 * 44);
    expect(mes.app.custo).toBeCloseTo(22.25 * 44);
    expect(mes.app.custoMinimo).toBeCloseTo(22.25 * 0.9 * 44);
    expect(mes.app.custoMaximo).toBeCloseTo(22.25 * 1.25 * 44);
  });

  test('só ida', () => {
    const mes = porModo(projetarMes(opcoes, { idaEVolta: false, diasPorMes: 20 }));
    expect(mes.onibus.custo).toBeCloseTo(100);
  });

  /** Só ida, 1 dia: o custo mensal é o da viagem, para as contas ficarem legíveis. */
  const umaViagem = { idaEVolta: false, diasPorMes: 1 };
  const frase = (economia: ReturnType<typeof economiaMensal>) =>
    economia ? fraseEconomia(economia).replace(/ /g, ' ') : null;

  test('mais caro é app: economia em faixa, com os valores que a tela mostra', () => {
    // Ônibus 5 × 44 = 220; app 22,25 × 44 = 979, faixa 881,10 – 1.223,75
    const economia = economiaMensal(projetarMes(opcoes, { idaEVolta: true, diasPorMes: 22 }));
    expect(economia).toMatchObject({ modo: 'onibus', comparadoA: 'app' });
    expect(economia?.valorMinimo).toBeCloseTo(881.1 - 220);
    expect(economia?.valorMaximo).toBeCloseTo(1_223.75 - 220);
    expect(frase(economia)).toBe(
      'Indo de ônibus você economiza entre R$ 661,10 e R$ 1.003,75 por mês em relação ao carro por app.'
    );
  });

  test('sem faixa (nenhum dos dois é app): um valor só', () => {
    const economia = economiaMensal(
      projetarMes([opcao('carro', 12, 20), opcao('onibus', 5, 40)], {
        idaEVolta: true,
        diasPorMes: 22,
      })
    );
    expect(frase(economia)).toBe(
      'Indo de ônibus você economiza R$ 308,00 por mês em relação ao carro próprio.'
    );
  });

  test('mais barato é app: a faixa dele inverte nos limites da economia', () => {
    const moto = { ...opcao('moto', 10, 20), custoMinimo: 9, custoMaximo: 12.5 };
    const economia = economiaMensal(projetarMes([opcao('carro', 30, 20), moto], umaViagem));
    // 30 − 12,50 = 17,50 (pior caso) a 30 − 9 = 21 (melhor caso)
    expect(frase(economia)).toBe(
      'Indo de moto por app você economiza entre R$ 17,50 e R$ 21,00 por mês em relação ao carro próprio.'
    );
  });

  test('dois apps com faixas separadas: economia em faixa', () => {
    const app = { ...opcao('app', 30, 20), custoMinimo: 27, custoMaximo: 37.5 };
    const moto = { ...opcao('moto', 10, 20), custoMinimo: 9, custoMaximo: 12.5 };
    // 27 − 12,50 = 14,50 a 37,50 − 9 = 28,50
    expect(frase(economiaMensal(projetarMes([app, moto], umaViagem)))).toBe(
      'Indo de moto por app você economiza entre R$ 14,50 e R$ 28,50 por mês em relação ao carro por app.'
    );
  });

  test('dois apps com faixas que se sobrepõem: "pode economizar até"', () => {
    const app = { ...opcao('app', 20, 20), custoMinimo: 18, custoMaximo: 25 };
    const moto = { ...opcao('moto', 15, 20), custoMinimo: 13.5, custoMaximo: 18.75 };
    // Pior caso: 18 − 18,75 < 0 (pode não economizar); melhor caso: 25 − 13,50 = 11,50
    expect(frase(economiaMensal(projetarMes([app, moto], umaViagem)))).toBe(
      'Indo de moto por app você pode economizar até R$ 11,50 por mês em relação ao carro por app.'
    );
  });

  test('frase com moto como base usa "à"', () => {
    expect(
      frase({ modo: 'carro', comparadoA: 'moto', valorMinimo: 10, valorMaximo: 10 })
    ).toBe('Indo de carro próprio você economiza R$ 10,00 por mês em relação à moto por app.');
  });

  test('sem diferença não há economia', () => {
    const iguais = projetarMes([opcao('carro', 5, 20), opcao('onibus', 5, 40)], {
      idaEVolta: true,
      diasPorMes: 22,
    });
    expect(economiaMensal(iguais)).toBeNull();
    expect(economiaMensal([])).toBeNull();
  });
});

describe('dividir a corrida', () => {
  test('seletor de 1 a 4 pessoas; valores inválidos viram 1 e o máximo é 4', () => {
    expect(PESSOAS_OPCOES).toEqual([1, 2, 3, 4]);
    expect(normalizarPessoas(3)).toBe(3);
    expect(normalizarPessoas(0)).toBe(1);
    expect(normalizarPessoas(-2)).toBe(1);
    expect(normalizarPessoas(Number.NaN)).toBe(1);
    expect(normalizarPessoas(2.7)).toBe(2);
    expect(normalizarPessoas(9)).toBe(4);
  });

  test('sozinho: nada muda e não há total', () => {
    const opcoes = calcularOpcoes(entrada('12:00'));
    const divididas = dividirOpcoes(opcoes, 1);
    divididas.forEach((dividida, index) => {
      expect(dividida).toEqual({ ...opcoes[index], total: null });
    });
  });

  test('carro próprio e carro por app divididos; ônibus e moto por pessoa', () => {
    const opcoes = porModo(calcularOpcoes(entrada('12:00')));
    const divididas = porModo(dividirOpcoes(Object.values(opcoes), 4));

    // Carro: R$ 6,50 da viagem, R$ 1,625 por pessoa.
    expect(divididas.carro.custo).toBeCloseTo(opcoes.carro.custo / 4);
    expect(divididas.carro.total).toEqual({
      custo: opcoes.carro.custo,
      custoMinimo: opcoes.carro.custoMinimo,
      custoMaximo: opcoes.carro.custoMaximo,
    });
    // App: a faixa inteira é dividida.
    expect(divididas.app.custoMinimo).toBeCloseTo(opcoes.app.custoMinimo / 4);
    expect(divididas.app.custoMaximo).toBeCloseTo(opcoes.app.custoMaximo / 4);
    expect(divididas.app.total?.custo).toBe(opcoes.app.custo);
    // Ônibus: cada um paga a sua tarifa. Moto: um passageiro por moto.
    expect(divididas.onibus).toEqual({ ...opcoes.onibus, total: null });
    expect(divididas.moto).toEqual({ ...opcoes.moto, total: null });
  });

  test('o tempo não muda com a divisão', () => {
    const opcoes = calcularOpcoes(entrada('18:00'));
    const divididas = dividirOpcoes(opcoes, 3);
    expect(divididas.map((o) => o.tempoSegundos)).toEqual(opcoes.map((o) => o.tempoSegundos));
  });

  test('a classificação usa o custo por pessoa e mantém o total', () => {
    const opcoes = [opcao('onibus', 5, 60), opcao('app', 16, 25), opcao('moto', 12, 22)];

    const sozinho = classificarOpcoes(dividirOpcoes(opcoes, 1), 0);
    expect(sozinho[0].modo).toBe('onibus');

    // Em 4, o carro por app sai R$ 4,00 por pessoa: mais barato que o ônibus.
    const emQuatro = classificarOpcoes(dividirOpcoes(opcoes, 4), 0);
    expect(emQuatro[0].modo).toBe('app');
    expect(emQuatro[0].selos).toContain('mais-barato');
    expect(emQuatro[0].custo).toBe(4);
    expect(emQuatro[0].total?.custo).toBe(16);
  });
});
