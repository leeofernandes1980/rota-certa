import { mesDe } from '@/lib/calendar';
import { gerarViagensDeExemplo, NOMES_DE_EXEMPLO } from '@/lib/demo-trips';
import { normalizeTripInput, TRIP_MODES, validateTripInput } from '@/lib/trips';

const HOJE = new Date(2026, 11, 15, 12, 0);
const viagens = gerarViagensDeExemplo(HOJE);

describe('gerarViagensDeExemplo', () => {
  test('determinístico: mesma data e semente, mesmas viagens', () => {
    expect(gerarViagensDeExemplo(HOJE)).toEqual(viagens);
    expect(gerarViagensDeExemplo(HOJE, 7)).not.toEqual(viagens);
  });

  test('cerca de 4 meses de viagens, do dia 1 de 3 meses atrás até hoje, nunca no futuro', () => {
    expect(viagens.length).toBeGreaterThan(100);
    expect(viagens.length).toBeLessThan(250);

    const datas = viagens.map((viagem) => new Date(viagem.realizadaEm));
    expect(Math.min(...datas.map((data) => data.getTime()))).toBeGreaterThanOrEqual(
      new Date(2026, 8, 1).getTime()
    );
    expect(Math.max(...datas.map((data) => data.getTime()))).toBeLessThanOrEqual(HOJE.getTime());

    const meses = new Set(datas.map((data) => JSON.stringify(mesDe(data))));
    expect(meses.size).toBe(4);
  });

  test('todas válidas, marcadas como exemplo e com dinheiro em centavos inteiros', () => {
    for (const viagem of viagens) {
      expect(viagem.exemplo).toBe(true);
      expect(validateTripInput(normalizeTripInput(viagem), HOJE).errors).toEqual({});
      expect(Number.isInteger(viagem.custoEstimadoCentavos)).toBe(true);
      if (viagem.custoRealCentavos !== null) {
        expect(Number.isInteger(viagem.custoRealCentavos)).toBe(true);
      }
    }
  });

  test('usa os quatro modos', () => {
    expect(new Set(viagens.map((viagem) => viagem.modo))).toEqual(new Set(TRIP_MODES));
  });

  test('sem dados pessoais: só nomes de locais públicos, sem coordenadas nem números', () => {
    for (const viagem of viagens) {
      expect(NOMES_DE_EXEMPLO).toContain(viagem.origemNome);
      expect(NOMES_DE_EXEMPLO).toContain(viagem.destinoNome);
    }
    expect(NOMES_DE_EXEMPLO.some((nome) => /\d|casa|trabalho|rua|avenida/i.test(nome))).toBe(false);
    for (const chave of Object.keys(viagens[0])) {
      expect(chave).not.toMatch(/lat|lon|coord/i);
    }
  });

  test('valor pago dos apps fica dentro da faixa estimada (−10% a +25%)', () => {
    const apps = viagens.filter(
      (viagem) =>
        (viagem.modo === 'app_carro' || viagem.modo === 'app_moto') && viagem.custoRealCentavos !== null
    );
    expect(apps.length).toBeGreaterThan(0);
    for (const viagem of apps) {
      expect(viagem.custoRealCentavos).toBeGreaterThanOrEqual(Math.floor(viagem.custoEstimadoCentavos * 0.9));
      expect(viagem.custoRealCentavos).toBeLessThanOrEqual(Math.ceil(viagem.custoEstimadoCentavos * 1.25));
    }
  });
});
