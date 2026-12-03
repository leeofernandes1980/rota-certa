import {
  getTakenUniqueTypes,
  groupPlacesForHome,
  normalizePlaceInput,
  validatePlaceInput,
  type Place,
  type PlaceInput,
} from '@/lib/places';

function place(id: number, tipo: Place['tipo']): Place {
  return {
    id,
    nome: `Local ${id}`,
    tipo,
    endereco: 'Rua A',
    latitude: -3.1,
    longitude: -60,
    exemplo: false,
    criadoEm: '',
    atualizadoEm: '',
  };
}

const casa: PlaceInput = {
  nome: 'Casa',
  tipo: 'casa',
  endereco: 'Rua X',
  latitude: -3,
  longitude: -60,
};

describe('normalizePlaceInput', () => {
  test('Casa e Trabalho sem nome usam o próprio tipo como nome', () => {
    expect(normalizePlaceInput({ ...casa, nome: '  ' }).nome).toBe('Casa');
    expect(normalizePlaceInput({ ...casa, tipo: 'trabalho', nome: '' }).nome).toBe('Trabalho');
    expect(normalizePlaceInput({ ...casa, tipo: 'outro', nome: '' }).nome).toBe('');
  });

  test('remove espaços extras do nome e do endereço', () => {
    const input = normalizePlaceInput({ ...casa, nome: '  Minha   casa ', endereco: ' Rua  X ' });
    expect(input.nome).toBe('Minha casa');
    expect(input.endereco).toBe('Rua X');
  });
});

describe('validatePlaceInput', () => {
  test('aceita um local completo', () => {
    expect(validatePlaceInput(casa)).toEqual({ valid: true, errors: {} });
  });

  test('exige nome e endereço com coordenadas', () => {
    const { valid, errors } = validatePlaceInput({
      nome: '',
      tipo: 'outro',
      endereco: '',
      latitude: Number.NaN,
      longitude: -60,
    });
    expect(valid).toBe(false);
    expect(errors.nome).toBe('Dê um nome ao local.');
    expect(errors.endereco).toBe('Escolha um endereço na busca ou use sua localização atual.');
  });

  test('rejeita nome longo, coordenada fora do intervalo e tipo inválido', () => {
    expect(validatePlaceInput({ ...casa, nome: 'x'.repeat(41) }).errors.nome).toBeDefined();
    expect(validatePlaceInput({ ...casa, latitude: 91 }).errors.endereco).toBeDefined();
    expect(validatePlaceInput({ ...casa, longitude: -181 }).errors.endereco).toBeDefined();
    expect(
      validatePlaceInput({ ...casa, tipo: 'praia' as Place['tipo'] }).errors.tipo
    ).toBeDefined();
  });
});

describe('Casa e Trabalho únicos', () => {
  const places = [place(1, 'casa'), place(2, 'outro'), place(3, 'trabalho'), place(4, 'outro')];

  test('getTakenUniqueTypes lista os tipos já usados, ignorando o local em edição', () => {
    expect(getTakenUniqueTypes(places)).toEqual(['casa', 'trabalho']);
    expect(getTakenUniqueTypes(places, 1)).toEqual(['trabalho']);
    expect(getTakenUniqueTypes([])).toEqual([]);
  });

  test('groupPlacesForHome separa atalhos e demais locais', () => {
    const grouped = groupPlacesForHome(places);
    expect(grouped.casa?.id).toBe(1);
    expect(grouped.trabalho?.id).toBe(3);
    expect(grouped.outros.map((p) => p.id)).toEqual([2, 4]);
    expect(groupPlacesForHome([])).toEqual({ casa: null, trabalho: null, outros: [] });
  });
});
