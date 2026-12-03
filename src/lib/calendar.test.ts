import {
  abreviacaoDoMes,
  chaveDoDia,
  chaveDoMes,
  compararMeses,
  diasNoMes,
  estaNoMes,
  fimDoMes,
  formatarData,
  formatarHora,
  inicioDoMes,
  mesDe,
  nomeDoMes,
  rotuloDoDia,
  rotuloDoMes,
  somarMeses,
} from '@/lib/calendar';

// Datas criadas com o construtor local: os testes valem em qualquer fuso horário.

describe('meses', () => {
  test('mesDe usa o calendário local', () => {
    expect(mesDe(new Date(2026, 11, 31, 23, 59))).toEqual({ ano: 2026, mes: 11 });
  });

  test('somarMeses vira o ano nos dois sentidos', () => {
    expect(somarMeses({ ano: 2026, mes: 11 }, 1)).toEqual({ ano: 2027, mes: 0 });
    expect(somarMeses({ ano: 2027, mes: 0 }, -1)).toEqual({ ano: 2026, mes: 11 });
    expect(somarMeses({ ano: 2026, mes: 1 }, -5)).toEqual({ ano: 2025, mes: 8 });
    expect(somarMeses({ ano: 2026, mes: 5 }, 0)).toEqual({ ano: 2026, mes: 5 });
  });

  test('compararMeses', () => {
    expect(compararMeses({ ano: 2026, mes: 11 }, { ano: 2027, mes: 0 })).toBeLessThan(0);
    expect(compararMeses({ ano: 2026, mes: 3 }, { ano: 2026, mes: 3 })).toBe(0);
    expect(compararMeses({ ano: 2027, mes: 0 }, { ano: 2026, mes: 11 })).toBeGreaterThan(0);
  });

  test('início e fim (exclusivo) do mês', () => {
    expect(inicioDoMes({ ano: 2026, mes: 11 })).toEqual(new Date(2026, 11, 1));
    expect(fimDoMes({ ano: 2026, mes: 11 })).toEqual(new Date(2027, 0, 1));
  });

  test('dias no mês, inclusive fevereiro bissexto', () => {
    expect(diasNoMes({ ano: 2026, mes: 1 })).toBe(28);
    expect(diasNoMes({ ano: 2028, mes: 1 })).toBe(29);
    expect(diasNoMes({ ano: 2026, mes: 11 })).toBe(31);
    expect(diasNoMes({ ano: 2026, mes: 10 })).toBe(30);
  });

  test('estaNoMes', () => {
    expect(estaNoMes(new Date(2026, 10, 30, 23, 59), { ano: 2026, mes: 10 })).toBe(true);
    expect(estaNoMes(new Date(2026, 11, 1, 0, 0), { ano: 2026, mes: 10 })).toBe(false);
  });

  test('nomes em pt-BR', () => {
    const marco = { ano: 2026, mes: 2 };
    expect(nomeDoMes(marco)).toBe('março');
    expect(rotuloDoMes(marco)).toBe('Março de 2026');
    expect(abreviacaoDoMes(marco)).toBe('mar');
    expect(chaveDoMes(marco)).toBe('2026-03');
  });

  test('rótulo completo, com o ano, nos 12 meses', () => {
    const esperados = [
      'Janeiro de 2026',
      'Fevereiro de 2026',
      'Março de 2026',
      'Abril de 2026',
      'Maio de 2026',
      'Junho de 2026',
      'Julho de 2026',
      'Agosto de 2026',
      'Setembro de 2026',
      'Outubro de 2026',
      'Novembro de 2026',
      'Dezembro de 2026',
    ];
    expect(esperados.map((_, mes) => rotuloDoMes({ ano: 2026, mes }))).toEqual(esperados);
  });

  test('rótulo usa o ano do próprio mês, inclusive na virada do ano', () => {
    expect(rotuloDoMes({ ano: 2025, mes: 11 })).toBe('Dezembro de 2025');
    expect(rotuloDoMes({ ano: 2027, mes: 0 })).toBe('Janeiro de 2027');
  });
});

describe('dias', () => {
  test('formatarData e formatarHora com dois dígitos', () => {
    const data = new Date(2026, 0, 5, 7, 3);
    expect(formatarData(data)).toBe('05/01/2026');
    expect(formatarHora(data)).toBe('07:03');
    expect(chaveDoDia(data)).toBe('2026-01-05');
  });

  test('rotuloDoDia: hoje, ontem e dia da semana', () => {
    const hoje = new Date(2026, 11, 2, 10, 0); // quarta-feira
    expect(rotuloDoDia(new Date(2026, 11, 2, 0, 1), hoje)).toBe('Hoje');
    expect(rotuloDoDia(new Date(2026, 11, 1, 23, 59), hoje)).toBe('Ontem');
    expect(rotuloDoDia(new Date(2026, 10, 30, 8, 0), hoje)).toBe('Segunda-feira, 30 de novembro');
  });

  test('rotuloDoDia: ontem na virada do ano e ano diferente', () => {
    const anoNovo = new Date(2027, 0, 1, 9, 0);
    expect(rotuloDoDia(new Date(2026, 11, 31, 22, 0), anoNovo)).toBe('Ontem');
    expect(rotuloDoDia(new Date(2026, 11, 25, 22, 0), anoNovo)).toBe(
      'Sexta-feira, 25 de dezembro de 2026'
    );
  });
});
