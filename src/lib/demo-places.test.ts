import { MANAUS } from '@/constants/cidades';
import { ehLocalDeExemplo, gerarLocaisDeExemplo, LOCAIS_DE_EXEMPLO } from '@/lib/demo-places';
import { distanciaEmMetros } from '@/lib/geo';
import { normalizePlaceInput, validatePlaceInput } from '@/lib/places';
import { sentidoDaViagem } from '@/lib/transito';

describe('LOCAIS_DE_EXEMPLO', () => {
  test('Casa, Trabalho e um Outro, todos válidos e marcados "(exemplo)" no nome', () => {
    expect(LOCAIS_DE_EXEMPLO.map((local) => local.tipo)).toEqual(['casa', 'trabalho', 'outro']);
    for (const local of LOCAIS_DE_EXEMPLO) {
      expect(validatePlaceInput(normalizePlaceInput(local)).errors).toEqual({});
      expect(local.nome).toMatch(/\(exemplo\)$/);
    }
  });

  test('em Manaus, a menos de 10 km do centro', () => {
    for (const local of LOCAIS_DE_EXEMPLO) {
      expect(distanciaEmMetros(local, MANAUS.centro)).toBeLessThan(10_000);
    }
  });

  test('Casa → Trabalho vai no sentido do centro (o congestionado no pico da manhã)', () => {
    const [casa, trabalho] = LOCAIS_DE_EXEMPLO;
    expect(sentidoDaViagem({ origem: casa, destino: trabalho }, MANAUS.centro)).toBe('centro');
  });

  test('só pontos públicos: endereços sem número de casa nem CEP', () => {
    for (const local of LOCAIS_DE_EXEMPLO) {
      expect(local.endereco).toMatch(/^(Arena|Teatro|Parque)/);
      expect(local.endereco).not.toMatch(/\d/);
    }
  });
});

describe('gerarLocaisDeExemplo', () => {
  test('sem Casa nem Trabalho salvos, mantém os tipos', () => {
    const { locais, convertidos } = gerarLocaisDeExemplo([]);
    expect(locais).toEqual(LOCAIS_DE_EXEMPLO);
    expect(convertidos).toEqual([]);
  });

  test('com Casa salva, a Casa de exemplo entra como Outro, com o mesmo nome', () => {
    const { locais, convertidos } = gerarLocaisDeExemplo(['casa']);
    expect(locais.map((local) => [local.nome, local.tipo])).toEqual([
      ['Casa (exemplo)', 'outro'],
      ['Trabalho (exemplo)', 'trabalho'],
      ['Parque do Mindu (exemplo)', 'outro'],
    ]);
    expect(convertidos).toEqual(['casa']);
  });

  test('não altera a lista original', () => {
    gerarLocaisDeExemplo(['casa', 'trabalho']);
    expect(LOCAIS_DE_EXEMPLO[0].tipo).toBe('casa');
    expect(LOCAIS_DE_EXEMPLO[1].tipo).toBe('trabalho');
  });
});

describe('ehLocalDeExemplo', () => {
  test('reconhece os locais de exemplo, mesmo com arredondamento abaixo de 1 m', () => {
    for (const local of LOCAIS_DE_EXEMPLO) expect(ehLocalDeExemplo(local)).toBe(true);
    expect(ehLocalDeExemplo({ latitude: -3.130284, longitude: -60.023405 })).toBe(true);
  });

  test('qualquer outro ponto não é de exemplo', () => {
    expect(ehLocalDeExemplo({ latitude: -3.1228534, longitude: -60.02667 })).toBe(false);
    expect(ehLocalDeExemplo({ latitude: -3.13039, longitude: -60.0234054 })).toBe(false);
  });
});
