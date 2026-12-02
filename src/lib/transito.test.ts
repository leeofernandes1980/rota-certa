import { CIDADES, MANAUS } from '@/constants/cidades';
import { DEFAULT_SETTINGS, mergeSettings } from '@/lib/settings';
import {
  cidadeDaViagem,
  fatorDaSituacao,
  isHorarioDePico,
  minutosDoDia,
  sentidoCongestionado,
  periodoDoPico,
  sentidoDaViagem,
  SITUACAO_LABELS,
  situacaoDoPico,
} from '@/lib/transito';

const { traffic } = DEFAULT_SETTINGS;

/** Minutos desde a meia-noite a partir de "HH:MM". */
function hora(texto: string): number {
  const [h, m] = texto.split(':').map(Number);
  return h * 60 + m;
}

// Pontos de Manaus. Distância ao centro (Teatro Amazonas) entre parênteses.
const CENTRO = { latitude: -3.1302, longitude: -60.0235 }; // (0 km)
const T1 = { latitude: -3.1228534, longitude: -60.02667 }; // (0,9 km)
const AMAZONAS_SHOPPING = { latitude: -3.0943356, longitude: -60.0225154 }; // (4,0 km)
const CIDADE_NOVA = { latitude: -3.023, longitude: -60.004 }; // zona norte (12,1 km)
const PONTA_NEGRA = { latitude: -3.06283, longitude: -60.10217 }; // zona oeste (11,5 km)
const SAO_PAULO = { latitude: -23.55, longitude: -46.63 };

const BAIRRO_CENTRO = { origem: CIDADE_NOVA, destino: CENTRO };
const CENTRO_BAIRRO = { origem: CENTRO, destino: CIDADE_NOVA };
/** Da zona oeste à zona norte: as duas pontas ficam a quase a mesma distância do centro. */
const TRANSVERSAL = { origem: PONTA_NEGRA, destino: CIDADE_NOVA };
const FORA_DE_MANAUS = {
  origem: SAO_PAULO,
  destino: { latitude: -23.6, longitude: -46.7 },
};

describe('horário de pico', () => {
  test.each([
    ['00:00', null],
    ['06:59', null],
    ['07:00', 'manha'],
    ['07:30', 'manha'],
    ['08:59', 'manha'],
    ['09:00', null],
    ['12:00', null],
    ['16:59', null],
    ['17:00', 'tarde'],
    ['18:59', 'tarde'],
    ['19:00', null],
  ])('%s → %p', (horario, periodo) => {
    expect(periodoDoPico(hora(horario), traffic)).toBe(periodo);
    expect(isHorarioDePico(hora(horario), traffic)).toBe(periodo !== null);
  });

  test('segue os horários dos ajustes', () => {
    const ajustes = mergeSettings(DEFAULT_SETTINGS, { traffic: { morningPeakStart: '05:00' } });
    expect(periodoDoPico(hora('05:00'), ajustes.traffic)).toBe('manha');
  });

  test('horário fora de 0–1439 dá a volta no dia', () => {
    expect(periodoDoPico(hora('07:00') + 24 * 60, traffic)).toBe('manha');
    expect(periodoDoPico(-1, traffic)).toBeNull(); // 23:59
  });

  test('minutosDoDia', () => {
    expect(minutosDoDia(new Date(2026, 11, 2, 7, 45))).toBe(465);
  });
});

describe('cidadeDaViagem', () => {
  test('só vale com a origem e o destino dentro da cidade', () => {
    expect(cidadeDaViagem(BAIRRO_CENTRO)).toBe(MANAUS);
    expect(cidadeDaViagem({ origem: CENTRO, destino: SAO_PAULO })).toBeNull();
    expect(cidadeDaViagem({ origem: SAO_PAULO, destino: CENTRO })).toBeNull();
    expect(cidadeDaViagem(FORA_DE_MANAUS)).toBeNull();
    expect(cidadeDaViagem(null)).toBeNull();
  });

  test('outra cidade pode ser configurada', () => {
    const saoPaulo = {
      ...MANAUS,
      id: 'sao-paulo',
      nome: 'São Paulo',
      centro: { ...MANAUS.centro, ...SAO_PAULO },
    };
    expect(cidadeDaViagem(FORA_DE_MANAUS, [...CIDADES, saoPaulo])).toBe(saoPaulo);
  });
});

describe('sentidoDaViagem', () => {
  const { centro } = MANAUS;

  test.each([
    ['bairro → centro', BAIRRO_CENTRO, 'centro'],
    ['centro → bairro', CENTRO_BAIRRO, 'bairro'],
    ['T1 → Amazonas Shopping', { origem: T1, destino: AMAZONAS_SHOPPING }, 'bairro'],
    ['Amazonas Shopping → T1', { origem: AMAZONAS_SHOPPING, destino: T1 }, 'centro'],
    ['bairro → bairro no caminho do centro', { origem: CIDADE_NOVA, destino: AMAZONAS_SHOPPING }, 'centro'],
    ['transversal', TRANSVERSAL, null],
    ['transversal, na volta', { origem: CIDADE_NOVA, destino: PONTA_NEGRA }, null],
    ['mesmo ponto', { origem: T1, destino: T1 }, null],
  ])('%s → %p', (_nome, trajeto, sentido) => {
    expect(sentidoDaViagem(trajeto, centro)).toBe(sentido);
  });

  test('diferença pequena em metros não define sentido, mesmo em linha reta ao centro', () => {
    // 0,001° de latitude ≈ 111 m.
    const aoNorte = (metros: number) => ({
      latitude: centro.latitude + metros / 111_195,
      longitude: centro.longitude,
    });
    expect(sentidoDaViagem({ origem: aoNorte(2_490), destino: aoNorte(2_000) }, centro)).toBeNull();
    expect(sentidoDaViagem({ origem: aoNorte(2_510), destino: aoNorte(2_000) }, centro)).toBe('centro');
  });

  test('viagem longa precisa de diferença proporcional (25% da linha reta)', () => {
    // Destino a leste do centro, origem a norte: 10 km e 8 km do centro. A linha reta tem
    // ~12,8 km, então a diferença de 2 km (16%) não define sentido.
    const origem = { latitude: centro.latitude + 10_000 / 111_195, longitude: centro.longitude };
    const destino = (metros: number) => ({
      latitude: centro.latitude,
      longitude:
        centro.longitude + metros / (111_195 * Math.cos((centro.latitude * Math.PI) / 180)),
    });
    expect(sentidoDaViagem({ origem, destino: destino(8_000) }, centro)).toBeNull();
    // A 5 km: diferença de 5 km em ~11,2 km (45%).
    expect(sentidoDaViagem({ origem, destino: destino(5_000) }, centro)).toBe('centro');
  });
});

describe('situacaoDoPico', () => {
  test.each([
    ['07:30', 'bairro → centro', BAIRRO_CENTRO, 'no-sentido'],
    ['07:30', 'centro → bairro', CENTRO_BAIRRO, 'contrafluxo'],
    ['18:00', 'bairro → centro', BAIRRO_CENTRO, 'contrafluxo'],
    ['18:00', 'centro → bairro', CENTRO_BAIRRO, 'no-sentido'],
    ['07:30', 'transversal', TRANSVERSAL, 'sem-sentido'],
    ['18:00', 'transversal', TRANSVERSAL, 'sem-sentido'],
    ['12:00', 'bairro → centro', BAIRRO_CENTRO, 'fora-do-pico'],
    ['12:00', 'transversal', TRANSVERSAL, 'fora-do-pico'],
    ['07:30', 'fora das cidades configuradas', FORA_DE_MANAUS, 'sem-sentido'],
    ['12:00', 'fora das cidades configuradas', FORA_DE_MANAUS, 'fora-do-pico'],
    ['07:30', 'sem coordenadas', null, 'sem-sentido'],
  ])('%s, %s → %s', (horario, _nome, trajeto, situacao) => {
    expect(situacaoDoPico(hora(horario), trajeto, traffic)).toBe(situacao);
  });

  test.each([
    ['06:59', 'fora-do-pico'],
    ['07:00', 'contrafluxo'],
    ['08:59', 'contrafluxo'],
    ['09:00', 'fora-do-pico'],
    ['16:59', 'fora-do-pico'],
    ['17:00', 'no-sentido'],
    ['18:59', 'no-sentido'],
    ['19:00', 'fora-do-pico'],
  ])('bordas no sentido centro → bairro: %s → %s', (horario, situacao) => {
    expect(situacaoDoPico(hora(horario), CENTRO_BAIRRO, traffic)).toBe(situacao);
  });

  test('o sentido congestionado vem da cidade', () => {
    const invertida = {
      ...MANAUS,
      picos: { manha: MANAUS.picos.tarde, tarde: MANAUS.picos.manha },
    };
    expect(situacaoDoPico(hora('07:30'), BAIRRO_CENTRO, traffic, [invertida])).toBe('contrafluxo');
  });
});

describe('sentidoCongestionado', () => {
  test.each([
    ['07:30', MANAUS, 'centro'],
    ['18:00', MANAUS, 'bairro'],
    ['12:00', MANAUS, null],
    ['07:30', null, null],
  ] as const)('%s → %p', (horario, cidade, sentido) => {
    expect(sentidoCongestionado(hora(horario), cidade, traffic)).toBe(sentido);
  });
});

describe('fatorDaSituacao', () => {
  test('pico cheio, contrafluxo e fora do pico', () => {
    expect(fatorDaSituacao('no-sentido', traffic)).toBe(1.6);
    expect(fatorDaSituacao('sem-sentido', traffic)).toBe(1.6); // conservador
    expect(fatorDaSituacao('contrafluxo', traffic)).toBe(1.25);
    expect(fatorDaSituacao('fora-do-pico', traffic)).toBe(1.15);
  });

  test('segue os fatores dos ajustes', () => {
    const ajustes = mergeSettings(DEFAULT_SETTINGS, {
      traffic: { peakFactor: 2, contraflowFactor: 1.5, offPeakFactor: 1 },
    });
    expect(fatorDaSituacao('no-sentido', ajustes.traffic)).toBe(2);
    expect(fatorDaSituacao('contrafluxo', ajustes.traffic)).toBe(1.5);
    expect(fatorDaSituacao('fora-do-pico', ajustes.traffic)).toBe(1);
  });

  test('textos da tela Comparar', () => {
    expect(SITUACAO_LABELS['no-sentido']).toBe('Horário de pico no seu sentido');
    expect(SITUACAO_LABELS.contrafluxo).toBe('Você está no contrafluxo');
  });
});

describe('cidades configuradas', () => {
  test.each(CIDADES.map((cidade) => [cidade.nome, cidade] as const))(
    '%s: tem fonte em tudo e ids de corredor únicos',
    (_nome, cidade) => {
      const fontes = [
        cidade.centro.fonte,
        cidade.picos.manha.fonte,
        cidade.picos.tarde.fonte,
        ...cidade.corredores.map((corredor) => corredor.fonte),
      ];
      expect(fontes.every((fonte) => fonte.curta !== '' && fonte.completa !== '')).toBe(true);

      const ids = cidade.corredores.map((corredor) => corredor.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  );

  test('Manaus segue o estudo da SEINFRA/AM (REV00, ago. 2025)', () => {
    expect(MANAUS.picos).toMatchObject({
      manha: { inicio: '07:00', fim: '09:00', sentidoCongestionado: 'centro' },
      tarde: { inicio: '17:00', fim: '19:00', sentidoCongestionado: 'bairro' },
    });
    expect(MANAUS.corredores.map((corredor) => corredor.nome)).toEqual([
      'Av. Djalma Batista',
      'Av. Constantino Nery',
      'Av. Torquato Tapajós',
      'Av. Governador José Lindoso',
    ]);
    expect(MANAUS.picos.manha.fonte.completa).toContain('REV00, ago. 2025, p. 52');
  });
});
