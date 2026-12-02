import { FONTE_OSM, MANAUS } from '@/constants/cidades';
import {
  avisoDeCorredores,
  corredoresDaRota,
  corredoresPorId,
  normalizarVia,
} from '@/lib/corredores';

describe('normalizarVia', () => {
  test.each([
    'Avenida Djalma Batista',
    'Av. Djalma Batista',
    'Av Djalma Batista',
    'AV. DJALMA BATISTA',
    'avenida djalma batista',
    'Av.Djalma Batista',
    ' Avenida  Djalma   Batista ',
    'Djalma Batista',
  ])('"%s" → "djalma batista"', (nome) => {
    expect(normalizarVia(nome)).toBe('djalma batista');
  });

  test.each([
    ['Avenida Torquato Tapajós', 'torquato tapajos'],
    ['AV TORQUATO TAPAJOS', 'torquato tapajos'],
    ['Av. Torquato Tapajós', 'torquato tapajos'], // acento combinado (NFD)
    ['Avenida Governador José Lindoso', 'governador jose lindoso'],
    ['Av. Gov. José Lindôso', 'governador jose lindoso'],
    ['Avenida Prof. Nilton Lins', 'professor nilton lins'],
  ])('"%s" → "%s"', (nome, esperado) => {
    expect(normalizarVia(nome)).toBe(esperado);
  });

  test('só tira o prefixo de avenida; os outros tipos de via ficam', () => {
    expect(normalizarVia('Rua Djalma Batista')).toBe('rua djalma batista');
    expect(normalizarVia('Viaduto Miguel Arraes')).toBe('viaduto miguel arraes');
    expect(normalizarVia('Avenida')).toBe('avenida');
    expect(normalizarVia('')).toBe('');
  });
});

describe('corredoresDaRota', () => {
  const nomes = (ruas: string[]) => corredoresDaRota(ruas, MANAUS).map(({ nome }) => nome);

  test('nomes como o OSRM devolve, na ordem da rota e sem repetir', () => {
    // Rota real da zona norte ao Centro.
    expect(
      nomes([
        'Rua Taraguá',
        'Rua Pascoal R Mazzilli',
        'Avenida Max Teixeira',
        'Avenida Torquato Tapajós',
        'Avenida Constantino Nery',
        'Avenida Epaminondas',
        'Rua 10 de Julho',
      ])
    ).toEqual(['Av. Torquato Tapajós', 'Av. Constantino Nery']);
    expect(nomes(['Avenida Djalma Batista', 'Av. DJALMA BATISTA'])).toEqual(['Av. Djalma Batista']);
  });

  test('Av. Governador José Lindoso com nome abreviado', () => {
    expect(nomes(['Av. Gov. José Lindoso'])).toEqual(['Av. Governador José Lindoso']);
  });

  test('a Av. Max Teixeira não é corredor crítico no estudo', () => {
    expect(nomes(['Avenida Max Teixeira', 'Avenida Max Texeira'])).toEqual([]);
  });

  test('não confunde vias parecidas', () => {
    expect(
      nomes([
        'Rua Djalma Batista',
        'Avenida das Flores',
        'Avenida das Torres',
        'Avenida Dona Amine Lindoso',
        'Passarela Constantino Nery',
        '',
      ])
    ).toEqual([]);
  });

  test('sem cidade configurada não há corredores', () => {
    expect(corredoresDaRota(['Avenida Djalma Batista'], null)).toEqual([]);
  });
});

describe('corredoresPorId', () => {
  test('mantém a ordem e ignora ids desconhecidos', () => {
    expect(
      corredoresPorId(['torquato-tapajos', 'inexistente', '', 'djalma-batista'], MANAUS).map(
        ({ nome }) => nome
      )
    ).toEqual(['Av. Torquato Tapajós', 'Av. Djalma Batista']);
    expect(corredoresPorId(['torquato-tapajos'], null)).toEqual([]);
    // Id salvo antes da remoção da Max Teixeira é ignorado.
    expect(corredoresPorId(['max-teixeira'], MANAUS)).toEqual([]);
  });
});

describe('avisoDeCorredores', () => {
  const um = corredoresPorId(['djalma-batista'], MANAUS);
  const varios = corredoresPorId(
    ['governador-jose-lindoso', 'torquato-tapajos', 'constantino-nery'],
    MANAUS
  );

  test('no pico, um corredor', () => {
    expect(avisoDeCorredores(um, 'no-sentido', 'bairro')).toBe(
      'Sua rota passa pela Av. Djalma Batista, corredor com trânsito intenso no pico (fonte: SEINFRA/AM).'
    );
  });

  test('no pico, vários corredores', () => {
    expect(avisoDeCorredores(varios, 'no-sentido', 'bairro')).toBe(
      'Sua rota passa pela Av. Governador José Lindoso, pela Av. Torquato Tapajós e pela Av. Constantino Nery, corredores com trânsito intenso no pico (fonte: SEINFRA/AM).'
    );
  });

  test('sem sentido definido, o mesmo texto do pico', () => {
    expect(avisoDeCorredores(um, 'sem-sentido', 'centro')).toBe(
      'Sua rota passa pela Av. Djalma Batista, corredor com trânsito intenso no pico (fonte: SEINFRA/AM).'
    );
  });

  test('no contrafluxo, diz que o trânsito intenso é no sentido oposto', () => {
    const constantino = corredoresPorId(['constantino-nery'], MANAUS);
    // T1 → Amazonas Shopping às 07:30.
    expect(avisoDeCorredores(constantino, 'contrafluxo', 'centro')).toBe(
      'Sua rota passa pela Av. Constantino Nery. Neste horário o trânsito intenso é no sentido bairro→centro; você está no contrafluxo (fonte: SEINFRA/AM).'
    );
    // Amazonas Shopping → T1 às 18:00.
    expect(avisoDeCorredores(constantino, 'contrafluxo', 'bairro')).toBe(
      'Sua rota passa pela Av. Constantino Nery. Neste horário o trânsito intenso é no sentido centro→bairro; você está no contrafluxo (fonte: SEINFRA/AM).'
    );
    expect(avisoDeCorredores(varios, 'contrafluxo', 'centro')).toBe(
      'Sua rota passa pela Av. Governador José Lindoso, pela Av. Torquato Tapajós e pela Av. Constantino Nery. Neste horário o trânsito intenso é no sentido bairro→centro; você está no contrafluxo (fonte: SEINFRA/AM).'
    );
  });

  test('fora do pico, menção curta', () => {
    expect(avisoDeCorredores(um, 'fora-do-pico', null)).toBe(
      'No caminho: Av. Djalma Batista, com trânsito intenso no pico (fonte: SEINFRA/AM)'
    );
    expect(avisoDeCorredores(varios, 'fora-do-pico', null)).toBe(
      'No caminho: Av. Governador José Lindoso, Av. Torquato Tapajós e Av. Constantino Nery, com trânsito intenso no pico (fonte: SEINFRA/AM)'
    );
  });

  test('cita todas as fontes', () => {
    expect(avisoDeCorredores([um[0], { ...varios[0], fonte: FONTE_OSM }], 'no-sentido', 'bairro')).toContain(
      '(fonte: SEINFRA/AM e OpenStreetMap)'
    );
  });

  test('sem corredores, sem aviso', () => {
    expect(avisoDeCorredores([], 'no-sentido', 'bairro')).toBeNull();
    expect(avisoDeCorredores([], 'fora-do-pico', null)).toBeNull();
  });
});
