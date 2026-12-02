import { calcularOpcoes } from '@/lib/comparador';
import { DEFAULT_SETTINGS } from '@/lib/settings';
import {
  custoConsideradoCentavos,
  isTripMode,
  modoDoComparador,
  normalizeTripInput,
  registroDaOpcao,
  tripModeDoComparador,
  validateTripInput,
  type TripInput,
} from '@/lib/trips';

const AGORA = new Date(2026, 11, 2, 12, 0);

function viagem(extra: Partial<TripInput> = {}): TripInput {
  return {
    realizadaEm: new Date(2026, 11, 2, 8, 0).toISOString(),
    origemNome: 'Minha localização',
    destinoNome: 'Teatro Amazonas',
    distanciaM: 11_500,
    modo: 'onibus',
    custoEstimadoCentavos: 500,
    custoRealCentavos: null,
    duracaoEstimadaS: 3_000,
    economiaEstimadaCentavos: 1_700,
    observacao: null,
    ...extra,
  };
}

describe('modos', () => {
  test('ida e volta entre os modos do comparador e os da viagem', () => {
    expect(tripModeDoComparador('app')).toBe('app_carro');
    expect(tripModeDoComparador('moto')).toBe('app_moto');
    expect(modoDoComparador('app_carro')).toBe('app');
    expect(modoDoComparador(tripModeDoComparador('onibus'))).toBe('onibus');
  });

  test('isTripMode', () => {
    expect(isTripMode('app_moto')).toBe(true);
    expect(isTripMode('app')).toBe(false);
    expect(isTripMode(3)).toBe(false);
  });
});

test('custo considerado: o pago, se houver; senão o estimado', () => {
  expect(custoConsideradoCentavos({ custoEstimadoCentavos: 2000, custoRealCentavos: null })).toBe(
    2000
  );
  expect(custoConsideradoCentavos({ custoEstimadoCentavos: 2000, custoRealCentavos: 2350 })).toBe(
    2350
  );
  expect(custoConsideradoCentavos({ custoEstimadoCentavos: 2000, custoRealCentavos: 0 })).toBe(0);
});

describe('normalizeTripInput', () => {
  test('limpa espaços, observação vazia vira null e a data vira ISO UTC', () => {
    const normal = normalizeTripInput(
      viagem({
        origemNome: '  Minha   localização ',
        observacao: '   ',
        realizadaEm: '2026-12-02T08:00:00-04:00',
      })
    );
    expect(normal.origemNome).toBe('Minha localização');
    expect(normal.observacao).toBeNull();
    expect(normal.realizadaEm).toBe('2026-12-02T12:00:00.000Z');
  });

  test('observação mantém quebras de linha simples', () => {
    expect(normalizeTripInput(viagem({ observacao: ' Chuva  forte\n\n\n\natrasou ' })).observacao).toBe(
      'Chuva forte\n\natrasou'
    );
  });
});

describe('validateTripInput', () => {
  test('viagem válida', () => {
    expect(validateTripInput(viagem(), AGORA)).toEqual({ valid: true, errors: {} });
  });

  test('data no futuro é recusada (com 5 min de folga)', () => {
    const emQuatroMinutos = new Date(AGORA.getTime() + 4 * 60_000).toISOString();
    const amanha = new Date(2026, 11, 3, 8, 0).toISOString();
    expect(validateTripInput(viagem({ realizadaEm: emQuatroMinutos }), AGORA).valid).toBe(true);
    expect(validateTripInput(viagem({ realizadaEm: amanha }), AGORA).errors.realizadaEm).toBe(
      'A data da viagem não pode estar no futuro.'
    );
    expect(validateTripInput(viagem({ realizadaEm: 'ontem' }), AGORA).errors.realizadaEm).toBe(
      'Escolha a data e a hora da viagem.'
    );
  });

  test('nomes obrigatórios e com limite', () => {
    const { errors } = validateTripInput(
      viagem({ origemNome: '', destinoNome: 'x'.repeat(121) }),
      AGORA
    );
    expect(errors.origemNome).toBe('Informe a origem.');
    expect(errors.destinoNome).toBe('Use no máximo 120 caracteres.');
  });

  test('valor pago: centavos inteiros, não negativos e com teto', () => {
    const erro = (valor: number) =>
      validateTripInput(viagem({ custoRealCentavos: valor }), AGORA).errors.custoRealCentavos;
    expect(erro(2350)).toBeUndefined();
    expect(erro(0)).toBeUndefined();
    expect(erro(23.5)).toBe('Informe um valor válido, como 23,50.');
    expect(erro(-1)).toBe('Informe um valor válido, como 23,50.');
    expect(erro(1_000_001)).toBe('Confira o valor: parece alto demais para uma viagem.');
  });

  test('valores estimados precisam ser inteiros', () => {
    expect(validateTripInput(viagem({ custoEstimadoCentavos: 6.5 }), AGORA).errors.valores).toBe(
      'Os valores estimados da viagem são inválidos.'
    );
    expect(validateTripInput(viagem({ distanciaM: 11_500.4 }), AGORA).errors.valores).toBeDefined();
  });

  test('modo inválido e observação longa', () => {
    const { errors } = validateTripInput(
      { ...viagem(), modo: 'bicicleta' as unknown as TripInput['modo'], observacao: 'x'.repeat(201) },
      AGORA
    );
    expect(errors.modo).toBe('Escolha como você foi.');
    expect(errors.observacao).toBe('Use no máximo 200 caracteres.');
  });
});

describe('registroDaOpcao', () => {
  // Rota de referência da Fase 5 (10 km, 20 min, 12:00): carro 6,50 | ônibus 5,00 |
  // app 22,25 | moto 15,18.
  const opcoes = calcularOpcoes({
    distanciaMetros: 10_000,
    duracaoBaseSegundos: 1_200,
    partidaMinutos: 12 * 60,
    ajustes: DEFAULT_SETTINGS,
  });

  test('ônibus: custo e economia em centavos inteiros', () => {
    expect(registroDaOpcao(opcoes, 'onibus')).toEqual({
      modo: 'onibus',
      custoEstimadoCentavos: 500,
      duracaoEstimadaS: 3_570,
      economiaEstimadaCentavos: 2_225 - 500,
    });
  });

  test('o mais caro tem economia zero', () => {
    expect(registroDaOpcao(opcoes, 'app')).toMatchObject({
      modo: 'app_carro',
      custoEstimadoCentavos: 2_225,
      economiaEstimadaCentavos: 0,
    });
  });

  test('moto vira app_moto, com valores inteiros', () => {
    const registro = registroDaOpcao(opcoes, 'moto');
    expect(registro.modo).toBe('app_moto');
    expect(registro.custoEstimadoCentavos).toBe(1_518);
    expect(Number.isInteger(registro.duracaoEstimadaS)).toBe(true);
  });
});
