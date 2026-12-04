import {
  cotacoesRecentes,
  diferencaPercentual,
  ESPERA_PARADA,
  esperaCotacao,
  VALIDADE_PENDENTE_MS,
  JANELA_COTACAO_MS,
  quoteModeDoComparador,
  rotaDaCotacao,
  validarValorCotacao,
  validateQuoteInput,
  viagemDaOpcao,
  type Quote,
  type QuoteInput,
} from '@/lib/cotacoes';
import { minutosDoDia } from '@/lib/transito';

const AGORA = new Date(2026, 11, 4, 7, 30);
const ROTA = { distanciaM: 6_200, duracaoS: 420 };

function entrada(extra: Partial<QuoteInput> = {}): QuoteInput {
  return {
    app: 'uber',
    modo: 'app_carro',
    ...ROTA,
    horario: 450,
    valorCentavos: 1_840,
    estimativaCentavos: 1_525,
    viagemS: 480,
    ...extra,
  };
}

let proximoId = 1;
function cotacao(minutosAtras: number, extra: Partial<Quote> = {}): Quote {
  return {
    ...entrada(),
    id: proximoId++,
    criadoEm: new Date(AGORA.getTime() - minutosAtras * 60_000).toISOString(),
    exemplo: false,
    ...extra,
  };
}

describe('modos', () => {
  test('só carro por app e moto por app têm cotação', () => {
    expect(quoteModeDoComparador('app')).toBe('app_carro');
    expect(quoteModeDoComparador('moto')).toBe('app_moto');
    expect(quoteModeDoComparador('carro')).toBeNull();
    expect(quoteModeDoComparador('onibus')).toBeNull();
  });
});

describe('validação', () => {
  test('cotação completa é válida', () => {
    expect(validateQuoteInput(entrada())).toBeNull();
  });

  test('valor obrigatório, positivo, inteiro e plausível', () => {
    expect(validarValorCotacao(null)).toBe('Informe o valor, como 23,50.');
    expect(validarValorCotacao(0)).toBe('Informe o valor, como 23,50.');
    expect(validarValorCotacao(18.4)).toBe('Informe o valor, como 23,50.');
    expect(validarValorCotacao(1_000_001)).toBe('Confira o valor: parece alto demais para uma corrida.');
    expect(validarValorCotacao(1_840)).toBeNull();
  });

  test('app, modo e dados da rota', () => {
    expect(validateQuoteInput(entrada({ app: 'cabify' as never }))).toBe('App de corrida inválido.');
    expect(validateQuoteInput(entrada({ modo: 'onibus' as never }))).toBe('Modo inválido.');
    expect(validateQuoteInput(entrada({ distanciaM: 6_200.5 }))).toBe(
      'Os dados da rota da cotação são inválidos.'
    );
    expect(validateQuoteInput(entrada({ horario: 1_440 }))).toBe(
      'Os dados da rota da cotação são inválidos.'
    );
    expect(validateQuoteInput(entrada({ estimativaCentavos: -1 }))).toBe(
      'Os dados da rota da cotação são inválidos.'
    );
  });

  test('hora local em minutos e rota arredondada', () => {
    expect(minutosDoDia(AGORA)).toBe(450);
    expect(minutosDoDia(new Date(2026, 11, 4, 23, 59))).toBe(1_439);
    expect(rotaDaCotacao(6_199.6, 419.5)).toEqual({ distanciaM: 6_200, duracaoS: 420 });
  });
});

describe('cotacoesRecentes', () => {
  const buscar = (quotes: Quote[], modo: 'app_carro' | 'app_moto' = 'app_carro') =>
    cotacoesRecentes(quotes, { modo, rota: ROTA, agora: AGORA });

  test('janela de 15 minutos, inclusive o limite', () => {
    expect(JANELA_COTACAO_MS).toBe(15 * 60_000);
    const dentro = cotacao(15);
    const fora = cotacao(15.1, { app: '99' });
    expect(buscar([dentro, fora])).toEqual([dentro]);
  });

  test('só a mesma rota e o mesmo modo', () => {
    const certa = cotacao(1);
    const outraDistancia = cotacao(1, { app: '99', distanciaM: 6_201 });
    const outraDuracao = cotacao(1, { app: 'indrive', duracaoS: 421 });
    const moto = cotacao(1, { modo: 'app_moto' });

    expect(buscar([certa, outraDistancia, outraDuracao, moto])).toEqual([certa]);
    expect(buscar([certa, moto], 'app_moto')).toEqual([moto]);
  });

  test('a mais nova de cada app, na ordem Uber, 99, inDrive', () => {
    const uberAntiga = cotacao(10, { valorCentavos: 1_700 });
    const uberNova = cotacao(2, { valorCentavos: 1_900 });
    const indrive = cotacao(5, { app: 'indrive' });
    const noventaENove = cotacao(8, { app: '99' });

    expect(buscar([indrive, uberAntiga, noventaENove, uberNova])).toEqual([
      uberNova,
      noventaENove,
      indrive,
    ]);
  });

  test('no mesmo instante, vale a registrada por último', () => {
    const primeira = cotacao(3, { valorCentavos: 1_800 });
    const segunda = cotacao(3, { valorCentavos: 1_850 });
    expect(buscar([segunda, primeira])).toEqual([segunda]);
  });

  test('cotação "no futuro" (relógio mudado) não conta', () => {
    expect(buscar([cotacao(-1)])).toEqual([]);
  });
});

describe('esperaCotacao (voltar do app de corrida)', () => {
  const pendente = {
    app: 'uber' as const,
    modo: 'app_carro' as const,
    rota: ROTA,
    estimativaCentavos: 1_525,
    viagemS: 480,
    abertoEm: 0,
  };
  // Por padrão, um minuto depois de abrir o app de corrida.
  const estadoDoApp = (estado: string, agora = 60_000) => ({ tipo: 'estadoDoApp' as const, estado, agora });

  function rodar(eventos: Parameters<typeof esperaCotacao>[1][]) {
    return eventos.reduce(esperaCotacao, ESPERA_PARADA);
  }

  test('abriu, saiu e voltou: pergunta o valor', () => {
    expect(
      rodar([{ tipo: 'abriu', pendente }, estadoDoApp('background'), estadoDoApp('active')])
    ).toEqual({ fase: 'perguntar', pendente });
  });

  test('o "inactive" do iOS no caminho não atrapalha', () => {
    expect(
      rodar([
        { tipo: 'abriu', pendente },
        estadoDoApp('inactive'),
        estadoDoApp('background'),
        estadoDoApp('inactive'),
        estadoDoApp('active'),
      ])
    ).toMatchObject({ fase: 'perguntar' });
  });

  test('sem sair do app (ex.: só um aviso por cima), não pergunta', () => {
    expect(
      rodar([{ tipo: 'abriu', pendente }, estadoDoApp('inactive'), estadoDoApp('active')])
    ).toEqual({ fase: 'abriu', pendente });
  });

  test('sem ter aberto um app de corrida, sair e voltar não pergunta nada', () => {
    expect(rodar([estadoDoApp('background'), estadoDoApp('active')])).toEqual(ESPERA_PARADA);
  });

  test('salvar ou ignorar fecha; abrir outro app troca a pergunta', () => {
    const perguntando = rodar([
      { tipo: 'abriu', pendente },
      estadoDoApp('background'),
      estadoDoApp('active'),
    ]);
    expect(esperaCotacao(perguntando, { tipo: 'fechar' })).toEqual(ESPERA_PARADA);

    const outro = { ...pendente, app: '99' as const };
    expect(esperaCotacao(perguntando, { tipo: 'abriu', pendente: outro })).toEqual({
      fase: 'abriu',
      pendente: outro,
    });
  });

  test('a pendência vence em 30 minutos: voltar depois disso não pergunta', () => {
    expect(VALIDADE_PENDENTE_MS).toBe(30 * 60_000);
    const fora = rodar([{ tipo: 'abriu', pendente }, estadoDoApp('background')]);
    expect(esperaCotacao(fora, estadoDoApp('active', VALIDADE_PENDENTE_MS))).toEqual({
      fase: 'perguntar',
      pendente,
    });
    expect(esperaCotacao(fora, estadoDoApp('active', VALIDADE_PENDENTE_MS + 1))).toEqual(ESPERA_PARADA);
  });

  test('relógio injetado: voltar 29 min depois pergunta; 31 min depois, não', () => {
    const minuto = 60_000;
    const fora = rodar([{ tipo: 'abriu', pendente }, estadoDoApp('background', 1 * minuto)]);
    expect(esperaCotacao(fora, estadoDoApp('active', 29 * minuto))).toMatchObject({ fase: 'perguntar' });
    expect(esperaCotacao(fora, estadoDoApp('active', 31 * minuto))).toEqual(ESPERA_PARADA);
  });

  test('pergunta esquecida na tela também vence ao sair e voltar depois de 30 minutos', () => {
    const perguntando = rodar([{ tipo: 'abriu', pendente }, estadoDoApp('background'), estadoDoApp('active')]);
    expect(esperaCotacao(perguntando, estadoDoApp('background', VALIDADE_PENDENTE_MS + 1))).toEqual(
      ESPERA_PARADA
    );
  });

  test('voltar de novo depois de perguntar mantém a pergunta', () => {
    const perguntando = rodar([
      { tipo: 'abriu', pendente },
      estadoDoApp('background'),
      estadoDoApp('active'),
    ]);
    expect(esperaCotacao(esperaCotacao(perguntando, estadoDoApp('background')), estadoDoApp('active'))).toEqual(
      perguntando
    );
  });
});

describe('tempo de viagem e diferença', () => {
  test('tempo de viagem: porta a porta menos a espera pelo motorista', () => {
    expect(viagemDaOpcao({ tempoSegundos: 1_200.4 }, { waitMinutes: 5 } as never)).toBe(900);
    expect(viagemDaOpcao({ tempoSegundos: 100 }, { waitMinutes: 5 } as never)).toBe(0);
  });

  test('cotação sem tempo de viagem (versão 4) é válida; tempo inválido não', () => {
    expect(validateQuoteInput(entrada({ viagemS: null }))).toBeNull();
    expect(validateQuoteInput(entrada({ viagemS: 12.5 }))).toBe('Os dados da rota da cotação são inválidos.');
    expect(validateQuoteInput(entrada({ viagemS: -1 }))).toBe('Os dados da rota da cotação são inválidos.');
  });

  test('diferença em %: positiva quando o app cobrou mais que a estimativa', () => {
    expect(diferencaPercentual({ valorCentavos: 1_100, estimativaCentavos: 1_000 })).toBeCloseTo(10);
    expect(diferencaPercentual({ valorCentavos: 900, estimativaCentavos: 1_000 })).toBeCloseTo(-10);
    expect(diferencaPercentual({ valorCentavos: 900, estimativaCentavos: 0 })).toBeNull();
  });
});
