import type { Place } from '@/lib/places';
import {
  availableEndpoint,
  buildComparisonParams,
  buildRegisterTripParams,
  buildRouteParams,
  describeEndpoint,
  getDefaultOrigin,
  isSameEndpoint,
  parseComparisonParams,
  parseRegisterTripParams,
  parseRouteTarget,
  readComparisonParams,
  readRegisterTripParams,
  routeTargetAddress,
  routeTargetName,
  type Endpoint,
} from '@/lib/route-endpoints';

function place(id: number, overrides: Partial<Place> = {}): Place {
  return {
    id,
    nome: `Local ${id}`,
    tipo: 'outro',
    endereco: `Rua ${id} - Centro, Manaus - AM`,
    latitude: -3.1 - id / 100,
    longitude: -60 - id / 100,
    exemplo: false,
    criadoEm: '2026-01-01T00:00:00.000Z',
    atualizadoEm: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const CASA = place(1, { nome: 'Casa', tipo: 'casa', latitude: -3.08, longitude: -60.01 });
const ACADEMIA = place(2, { nome: 'Academia' });
const PLACES = [CASA, ACADEMIA];

const ATUAL: Endpoint = { tipo: 'atual' };
const TEATRO: Endpoint = {
  tipo: 'endereco',
  nome: 'Teatro Amazonas',
  endereco: 'Rua 10 de Julho - Centro, Manaus - AM',
  latitude: -3.13021,
  longitude: -60.02346,
};

describe('describeEndpoint', () => {
  test('"Minha localização" não tem endereço nem coordenadas antes de localizar', () => {
    expect(describeEndpoint(ATUAL, PLACES)).toEqual({
      nome: 'Minha localização',
      endereco: null,
      coordenadas: null,
      localTipo: null,
    });
  });

  test('local salvo usa os dados atuais do local', () => {
    expect(describeEndpoint({ tipo: 'local', localId: 1 }, PLACES)).toEqual({
      nome: 'Casa',
      endereco: CASA.endereco,
      coordenadas: { latitude: -3.08, longitude: -60.01 },
      localTipo: 'casa',
    });
  });

  test('local excluído vira null', () => {
    expect(describeEndpoint({ tipo: 'local', localId: 99 }, PLACES)).toBeNull();
  });

  test('endereço buscado', () => {
    expect(describeEndpoint(TEATRO, PLACES)).toMatchObject({
      nome: 'Teatro Amazonas',
      coordenadas: { latitude: -3.13021, longitude: -60.02346 },
      localTipo: null,
    });
  });
});

describe('availableEndpoint', () => {
  test('mantém pontos que existem e descarta local excluído', () => {
    expect(availableEndpoint(ATUAL, PLACES)).toBe(ATUAL);
    expect(availableEndpoint({ tipo: 'local', localId: 2 }, PLACES)).toEqual({
      tipo: 'local',
      localId: 2,
    });
    expect(availableEndpoint({ tipo: 'local', localId: 99 }, PLACES)).toBeNull();
    expect(availableEndpoint(null, PLACES)).toBeNull();
  });
});

describe('getDefaultOrigin', () => {
  test('com localização permitida (ou ainda não perguntada), é a localização atual', () => {
    expect(getDefaultOrigin(PLACES, false)).toEqual({ tipo: 'atual' });
    expect(getDefaultOrigin([], false)).toEqual({ tipo: 'atual' });
  });

  test('com localização negada, é o primeiro local salvo', () => {
    expect(getDefaultOrigin(PLACES, true)).toEqual({ tipo: 'local', localId: 1 });
  });

  test('com localização negada e sem locais, não há origem', () => {
    expect(getDefaultOrigin([], true)).toBeNull();
  });
});

describe('isSameEndpoint', () => {
  test('"Minha localização" só é igual a ela mesma', () => {
    expect(isSameEndpoint(ATUAL, { tipo: 'atual' }, PLACES)).toBe(true);
    expect(isSameEndpoint(ATUAL, { tipo: 'local', localId: 1 }, PLACES)).toBe(false);
    expect(isSameEndpoint(TEATRO, ATUAL, PLACES)).toBe(false);
  });

  test('mesmo local salvo', () => {
    expect(isSameEndpoint({ tipo: 'local', localId: 1 }, { tipo: 'local', localId: 1 }, PLACES)).toBe(
      true
    );
    expect(isSameEndpoint({ tipo: 'local', localId: 1 }, { tipo: 'local', localId: 2 }, PLACES)).toBe(
      false
    );
  });

  test('endereço buscado nas mesmas coordenadas de um local salvo', () => {
    const casaBuscada: Endpoint = { ...TEATRO, latitude: -3.080001, longitude: -60.010002 };
    expect(isSameEndpoint(casaBuscada, { tipo: 'local', localId: 1 }, PLACES)).toBe(true);
    expect(isSameEndpoint(TEATRO, { tipo: 'local', localId: 1 }, PLACES)).toBe(false);
  });
});

describe('buildRouteParams / parseRouteTarget', () => {
  test('monta os parâmetros com "atual" ou "latitude,longitude"', () => {
    expect(buildRouteParams(ATUAL, { tipo: 'local', localId: 1 }, PLACES)).toEqual({
      origem: 'atual',
      origemNome: 'Minha localização',
      origemEndereco: '',
      destino: '-3.08,-60.01',
      destinoNome: 'Casa',
      destinoEndereco: 'Rua 1 - Centro, Manaus - AM',
    });
  });

  test('ponto que não existe mais impede montar a rota', () => {
    expect(buildRouteParams(ATUAL, { tipo: 'local', localId: 99 }, PLACES)).toBeNull();
  });

  test('ida e volta: os parâmetros lidos voltam aos mesmos pontos', () => {
    const params = buildRouteParams(TEATRO, ATUAL, PLACES);
    expect(params).not.toBeNull();
    if (!params) return;

    const origem = parseRouteTarget(params.origem, params.origemNome, params.origemEndereco);
    expect(origem).toEqual({
      tipo: 'ponto',
      nome: 'Teatro Amazonas',
      endereco: 'Rua 10 de Julho - Centro, Manaus - AM',
      latitude: -3.13021,
      longitude: -60.02346,
    });
    const destino = parseRouteTarget(params.destino, params.destinoNome, params.destinoEndereco);
    expect(destino).toEqual({ tipo: 'atual' });
    expect(routeTargetAddress(origem!)).toBe('Rua 10 de Julho - Centro, Manaus - AM');
    expect(routeTargetAddress(destino!)).toBeNull();
  });

  test('sem nome, usa as coordenadas como nome; endereço vazio vira null', () => {
    expect(parseRouteTarget('-3.1,-60', '  ', '  ')).toMatchObject({
      nome: '-3.10000, -60.00000',
      endereco: null,
    });
    expect(parseRouteTarget('-3.1,-60', 'X')).toMatchObject({ endereco: null });
  });

  test.each([undefined, '', 'abc', '-3.1', '-3.1,', ',-60', '1,2,3', '95,-60', '-3,190'])(
    'valor inválido %p vira null',
    (value) => {
      expect(parseRouteTarget(value, 'X')).toBeNull();
    }
  );

  test('routeTargetName', () => {
    expect(routeTargetName({ tipo: 'atual' })).toBe('Minha localização');
  });
});

describe('buildComparisonParams / parseComparisonParams', () => {
  const rota = {
    origemNome: 'Minha localização',
    destinoNome: 'Teatro Amazonas',
    origemAtual: true,
    origemEndereco: null,
    destinoEndereco: 'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus',
    distanciaMetros: 12_436.7,
    duracaoSegundos: 1_142.3,
    trajeto: {
      origem: { latitude: -3.0940123, longitude: -60.0225 },
      destino: { latitude: -3.1302835, longitude: -60.0234054 },
    },
    corredores: ['djalma-batista', 'constantino-nery'],
  };

  test('ida e volta (números arredondados ao inteiro)', () => {
    const params = buildComparisonParams(rota);
    expect(params).toEqual({
      origemNome: 'Minha localização',
      destinoNome: 'Teatro Amazonas',
      origemAtual: '1',
      origemEndereco: '',
      destinoEndereco: 'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus',
      distancia: '12437',
      duracao: '1142',
      origem: '-3.0940123,-60.0225',
      destino: '-3.1302835,-60.0234054',
      corredores: 'djalma-batista,constantino-nery',
    });
    expect(parseComparisonParams(params)).toEqual({
      ...rota,
      distanciaMetros: 12_437,
      duracaoSegundos: 1_142,
    });
  });

  test('sem coordenadas, a rota continua válida e os parâmetros vão vazios', () => {
    const params = buildComparisonParams({ ...rota, trajeto: null });
    expect(params).toMatchObject({ origem: '', destino: '' });
    expect(parseComparisonParams(params)?.trajeto).toBeNull();
    expect(parseComparisonParams({ distancia: '100', duracao: '60' })?.trajeto).toBeNull();
  });

  test.each([
    ['só a origem', { origem: '-3.1,-60', destino: '' }],
    ['latitude fora da faixa', { origem: '-3.1,-60', destino: '95,-60' }],
    ['texto', { origem: 'atual', destino: '-3.1,-60' }],
  ])('coordenadas inválidas (%s) não derrubam a rota', (_caso, pontos) => {
    expect(parseComparisonParams({ distancia: '100', duracao: '60', ...pontos })).toMatchObject({
      distanciaMetros: 100,
      trajeto: null,
    });
  });

  test('sem corredores, o parâmetro vai vazio e volta como lista vazia', () => {
    const params = buildComparisonParams({ ...rota, corredores: [] });
    expect(params.corredores).toBe('');
    expect(parseComparisonParams(params)?.corredores).toEqual([]);
    expect(parseComparisonParams({ distancia: '100', duracao: '60' })?.corredores).toEqual([]);
  });

  test('sem parâmetros (aba aberta direto) não há rota', () => {
    expect(parseComparisonParams({})).toBeNull();
  });

  test.each([
    [{ distancia: 'abc', duracao: '60' }],
    [{ distancia: '100', duracao: '-1' }],
    [{ distancia: '', duracao: '60' }],
    [{ distancia: '100' }],
  ])('número inválido %p não vira rota', (params) => {
    expect(parseComparisonParams(params)).toBeNull();
  });

  test('nomes vazios viram "Origem" e "Destino"', () => {
    expect(
      parseComparisonParams({ origemNome: ' ', distancia: '100', duracao: '60' })
    ).toMatchObject({ origemNome: 'Origem', destinoNome: 'Destino' });
  });

  test('sem os parâmetros novos (link antigo): origem fixa e endereços desconhecidos', () => {
    expect(parseComparisonParams({ distancia: '100', duracao: '60' })).toMatchObject({
      origemAtual: false,
      origemEndereco: null,
      destinoEndereco: null,
    });
  });
});

describe('buildRegisterTripParams / parseRegisterTripParams', () => {
  const rota = {
    origemNome: 'Casa',
    destinoNome: 'Arena da Amazônia',
    origemAtual: false,
    origemEndereco: 'Rua A, 1 - Centro, Manaus - AM',
    destinoEndereco: 'Arena da Amazônia, Avenida Constantino Nery, Flores, Manaus',
    distanciaMetros: 9_800,
    duracaoSegundos: 900,
    trajeto: {
      origem: { latitude: -3.04, longitude: -60.0255 },
      destino: { latitude: -3.0833, longitude: -60.0281 },
    },
    corredores: [],
  };

  test('ida e volta com o horário de partida', () => {
    const params = buildRegisterTripParams(rota, 18 * 60);
    expect(params.partida).toBe('1080');
    expect(parseRegisterTripParams(params)).toEqual({ rota, partidaMinutos: 1080 });
  });

  test.each(['', '1440', '-5', '7.5', 'abc'])('partida inválida %p', (partida) => {
    expect(parseRegisterTripParams({ ...buildComparisonParams(rota), partida })).toBeNull();
  });

  test('sem rota não há registro', () => {
    expect(parseRegisterTripParams({ partida: '600' })).toBeNull();
  });
});

describe('readComparisonParams / readRegisterTripParams', () => {
  const rota = {
    origemNome: 'Minha localização',
    destinoNome: 'Trabalho (exemplo)',
    origemAtual: true,
    origemEndereco: null,
    destinoEndereco: 'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus',
    distanciaMetros: 6_200,
    duracaoSegundos: 420,
    trajeto: {
      origem: { latitude: -3.1, longitude: -60.01 },
      destino: { latitude: -3.1302835, longitude: -60.0234054 },
    },
    corredores: ['constantino-nery'],
  };

  test('lê todos os parâmetros que a Rota escreve: nada se perde no caminho', () => {
    // Regressão: a Comparar listava as chaves à mão e deixou de fora os endereços e a origem atual.
    const params = buildComparisonParams(rota);
    expect(readComparisonParams(params)).toEqual(params);
    expect(parseComparisonParams(readComparisonParams(params))).toEqual(rota);
  });

  test('ignora parâmetros de outras telas e usa o primeiro valor de uma chave repetida', () => {
    const params = buildComparisonParams(rota);
    expect(
      readComparisonParams({ ...params, partida: '600', outro: 'x', destinoNome: ['A', 'B'], origem: undefined })
    ).toEqual({ ...params, destinoNome: 'A', origem: undefined });
  });

  test('o registro lê a rota inteira e a partida', () => {
    const params = buildRegisterTripParams(rota, 600);
    expect(readRegisterTripParams({ ...params, outro: 'x' })).toEqual(params);
    expect(parseRegisterTripParams(readRegisterTripParams(params))).toEqual({ rota, partidaMinutos: 600 });
  });
});

describe('routeTargetName (ponto fixo)', () => {
  test('usa o nome do ponto', () => {
    expect(
      routeTargetName({ tipo: 'ponto', nome: 'Casa', endereco: null, latitude: 0, longitude: 0 })
    ).toBe('Casa');
  });
});
