import {
  centavos,
  centavosParaTexto,
  descreverFaixaReais,
  formatarCentavos,
  formatarFaixaReais,
  formatarReais,
  parseReaisParaCentavos,
} from '@/lib/currency';

/** O Intl separa "R$" do número com espaço inquebrável; nos testes, usamos espaço comum. */
const plain = (text: string) => text.replace(/ /g, ' ');

describe('formatarReais', () => {
  test.each([
    [0, 'R$ 0,00'],
    [5, 'R$ 5,00'],
    [12.3, 'R$ 12,30'],
    [20.025, 'R$ 20,03'],
    [1234.5, 'R$ 1.234,50'],
  ])('%p → "%s"', (valor, esperado) => {
    expect(plain(formatarReais(valor))).toBe(esperado);
  });

  test('valor inválido vira "—"', () => {
    expect(formatarReais(Number.NaN)).toBe('—');
  });
});

describe('formatarFaixaReais', () => {
  test('mostra mínimo e máximo', () => {
    expect(plain(formatarFaixaReais(20.025, 27.8125))).toBe('R$ 20,03 – 27,81');
  });

  test('valores iguais no centavo viram um só', () => {
    expect(plain(formatarFaixaReais(7, 7.001))).toBe('R$ 7,00');
  });
});

describe('descreverFaixaReais (leitor de tela)', () => {
  test('faixa por extenso, sem traço', () => {
    expect(plain(descreverFaixaReais(20.025, 27.8125))).toBe('de R$ 20,03 a R$ 27,81');
  });

  test('valor único', () => {
    expect(plain(descreverFaixaReais(5, 5))).toBe('R$ 5,00');
  });
});

describe('parseReaisParaCentavos', () => {
  test.each([
    ['23,50', 2350],
    ['23.5', 2350],
    ['R$ 1.234,56', 123456],
    [' 7 ', 700],
    ['0', 0],
    ['20,025', 2003],
  ])('"%s" → %d centavos', (texto, esperado) => {
    expect(parseReaisParaCentavos(texto)).toBe(esperado);
  });

  test.each(['', 'abc', '-5', '1,2,3'])('"%s" é inválido', (texto) => {
    expect(parseReaisParaCentavos(texto)).toBeNull();
  });
});

describe('centavos para texto', () => {
  test('formatarCentavos e centavosParaTexto', () => {
    expect(plain(formatarCentavos(123456))).toBe('R$ 1.234,56');
    expect(centavosParaTexto(123456)).toBe('1234,56');
    expect(centavosParaTexto(700)).toBe('7,00');
  });
});

describe('centavos', () => {
  test('arredonda para o centavo mais próximo', () => {
    expect(centavos(6.499)).toBe(650);
    expect(centavos(0.004)).toBe(0);
  });

  test('meio centavo sobe, mesmo quando o binário fica um pouco abaixo', () => {
    // Math.round(x * 100) daria 2002, 100 e 114 nestes casos.
    expect(centavos(20.025)).toBe(2003);
    expect(centavos(1.005)).toBe(101);
    expect(centavos(1.145)).toBe(115);
    expect(centavos(22.25 * 0.9)).toBe(2003);
  });

  test('números em notação científica', () => {
    expect(centavos(1e-7)).toBe(0);
    expect(centavos(1e21)).toBe(1e23);
  });
});
