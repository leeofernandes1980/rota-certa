import { comparativoPorApp, calibrarTarifa, fraseDoComparativo } from '@/lib/calibracao';
import { validateQuoteInput, type Quote } from '@/lib/cotacoes';
import { gerarCotacoesDeExemplo, INDICE_OUTLIER_DE_EXEMPLO, TARIFA_DE_EXEMPLO } from '@/lib/demo-quotes';
import { dicaDeHorario, faixasDeHorario, fraseDaDica } from '@/lib/horarios-caros';
import { DEFAULT_SETTINGS } from '@/lib/settings';

// Sexta-feira, 4 de dezembro de 2026, 17:10.
const HOJE = new Date(2026, 11, 4, 17, 10);

function comoCotacoes(hoje = HOJE): Quote[] {
  return gerarCotacoesDeExemplo(hoje).map((seed, i) => ({ ...seed, id: i + 1 }));
}

describe('cotações de exemplo', () => {
  test('cerca de 25 (26), válidas, marcadas como exemplo, todas antes de hoje', () => {
    const seeds = gerarCotacoesDeExemplo(HOJE);
    expect(seeds).toHaveLength(26);
    for (const seed of seeds) {
      expect(validateQuoteInput(seed)).toBeNull();
      expect(seed.exemplo).toBe(true);
      expect(new Date(seed.criadoEm).getTime()).toBeLessThan(new Date(2026, 11, 4).getTime());
      const quando = new Date(seed.criadoEm);
      expect(quando.getHours() * 60 + quando.getMinutes()).toBe(seed.horario);
    }
  });

  test('determinísticas: mesma data e semente, mesmas cotações', () => {
    expect(gerarCotacoesDeExemplo(HOJE)).toEqual(gerarCotacoesDeExemplo(HOJE));
    expect(gerarCotacoesDeExemplo(HOJE, 1)).not.toEqual(gerarCotacoesDeExemplo(HOJE));
  });

  test('cobrem Uber e 99, vários km, horários e os dois tipos de dia', () => {
    const seeds = gerarCotacoesDeExemplo(HOJE);
    expect(new Set(seeds.map((s) => s.app))).toEqual(new Set(['uber', '99']));
    const kms = seeds.map((s) => s.distanciaM / 1000);
    expect(Math.max(...kms) - Math.min(...kms)).toBeGreaterThan(15);
    expect(new Set(seeds.map((s) => Math.floor(s.horario / 60))).size).toBeGreaterThanOrEqual(6);
    expect(new Set(seeds.map((s) => [0, 6].includes(new Date(s.criadoEm).getDay())))).toEqual(
      new Set([true, false])
    );
  });

  test('mostram a calibração nível 2, com o outlier marcado e a sugestão', () => {
    const quotes = comoCotacoes();
    const resultado = calibrarTarifa(quotes, 'app_carro', DEFAULT_SETTINGS.rideCar, DEFAULT_SETTINGS.traffic);

    expect(resultado.nivel).toBe(2);
    expect(resultado.outliers).toEqual([INDICE_OUTLIER_DE_EXEMPLO + 1]);
    expect(resultado.sugerir).toBe(true);
    expect(resultado.mapeCalibrado).toBeLessThan(resultado.mapeAtual ?? 0);
    // A tarifa base sai só das corridas fora do pico, no nível de um app típico (entre o Uber e
    // a 99, 8% mais barata): perto da tarifa do gerador, sem a dinâmica do pico no R$/min.
    // Com ±1% de ruído e 14 corridas: 3,23 + 1,67/km + 0,23/min (gerador: 3,50 + 1,75 + 0,22).
    const sugeridas = resultado.tarifasSugeridas;
    expect(resultado.usadasNaBase).toBe(14);
    expect(sugeridas?.baseFare).toBeGreaterThan(TARIFA_DE_EXEMPLO.bandeirada * 0.8);
    expect(sugeridas?.baseFare).toBeLessThan(TARIFA_DE_EXEMPLO.bandeirada * 1.05);
    expect(sugeridas?.perKm).toBeGreaterThan(TARIFA_DE_EXEMPLO.porKm * 0.9);
    expect(sugeridas?.perKm).toBeLessThan(TARIFA_DE_EXEMPLO.porKm * 1.05);
    expect(sugeridas?.perMinute).toBeGreaterThan(TARIFA_DE_EXEMPLO.porMinuto * 0.9);
    expect(sugeridas?.perMinute).toBeLessThan(TARIFA_DE_EXEMPLO.porMinuto * 1.1);
    // Dinâmica do gerador no pico: +10% (7h), +20% (17h) e +4% (18h); a mediana fica perto de +10%.
    expect(resultado.pico?.cotacoesNoPico).toBe(11);
    expect(resultado.pico?.percentual).toBeGreaterThan(8);
    expect(resultado.pico?.percentual).toBeLessThan(16);
  });

  test('mostram o comparativo: a 99 abaixo do Uber', () => {
    const itens = comparativoPorApp(comoCotacoes(), 'app_carro', DEFAULT_SETTINGS.rideCar, DEFAULT_SETTINGS.traffic);
    expect(itens).toHaveLength(1);
    expect(itens[0]).toMatchObject({ app: '99', referencia: 'uber' });
    expect(fraseDoComparativo(itens[0])).toMatch(/^Nas suas corridas, a 99 saiu em média \d+% abaixo do Uber\.$/);
  });

  test('mostram a dica de horário num dia útil às 17h e o gráfico com várias faixas', () => {
    const quotes = comoCotacoes();
    const dica = dicaDeHorario(quotes, 17 * 60 + 10, HOJE);
    expect(dica).not.toBeNull();
    expect(dica && fraseDaDica(dica)).toMatch(/^Saindo às 18:00, suas corridas costumam sair cerca de \d+% mais baratas \(base: 8 corridas\)\.$/);
    expect(faixasDeHorario(quotes, 'util').map((f) => f.hora)).toEqual([7, 12, 17, 18]);
    expect(faixasDeHorario(quotes, 'fimDeSemana').map((f) => f.hora)).toEqual([10, 20]);
  });
});
