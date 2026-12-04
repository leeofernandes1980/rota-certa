import type { Quote } from '@/lib/cotacoes';
import {
  dicaDeHorario,
  DIFERENCA_MINIMA_DICA,
  faixasDeHorario,
  fraseDaDica,
  MIN_COTACOES_POR_FAIXA,
  partidaDaDica,
  rotuloDaFaixa,
  rotuloDaRazao,
  tipoDeDia,
} from '@/lib/horarios-caros';

// 2026-12-04 é sexta-feira (dia útil); 2026-12-05, sábado.
const SEXTA = new Date(2026, 11, 4, 17, 10);
const SABADO = new Date(2026, 11, 5, 17, 10);

let proximoId = 1;

/** Cotação num dia, num horário (minutos do dia), com a razão valor ÷ estimativa dada. */
function cotacao(dia: Date, horario: number, razao: number): Quote {
  const quando = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, horario);
  return {
    id: proximoId++,
    criadoEm: quando.toISOString(),
    app: 'uber',
    modo: 'app_carro',
    distanciaM: 8_000,
    duracaoS: 900,
    horario,
    valorCentavos: Math.round(2_000 * razao),
    estimativaCentavos: 2_000,
    viagemS: 1_200,
    exemplo: false,
  };
}

function varias(dia: Date, hora: number, razoes: readonly number[]): Quote[] {
  return razoes.map((razao, i) => cotacao(dia, hora * 60 + i * 5, razao));
}

describe('faixas de horário', () => {
  test('tipo de dia', () => {
    expect(tipoDeDia(SEXTA)).toBe('util');
    expect(tipoDeDia(SABADO)).toBe('fimDeSemana');
    expect(tipoDeDia(new Date(2026, 11, 6))).toBe('fimDeSemana');
  });

  test('só faixas com pelo menos 3 cotações, com a mediana e o N', () => {
    expect(MIN_COTACOES_POR_FAIXA).toBe(3);
    const quotes = [
      ...varias(SEXTA, 17, [1.3, 1.2, 1.4]),
      ...varias(SEXTA, 18, [1.1, 1.0]),
      ...varias(SABADO, 17, [0.9, 1.0, 1.1, 1.0]),
    ];
    expect(faixasDeHorario(quotes, 'util')).toEqual([
      { tipo: 'util', hora: 17, cotacoes: 3, razaoMediana: 1.3 },
    ]);
    expect(faixasDeHorario(quotes, 'fimDeSemana')).toEqual([
      { tipo: 'fimDeSemana', hora: 17, cotacoes: 4, razaoMediana: 1 },
    ]);
  });

  test('cotações sem estimativa não entram', () => {
    const quotes = varias(SEXTA, 9, [1, 1, 1]).map((q, i) => (i === 0 ? { ...q, estimativaCentavos: 0 } : q));
    expect(faixasDeHorario(quotes, 'util')).toEqual([]);
  });

  test('rótulos', () => {
    expect(rotuloDaFaixa(7)).toBe('07:00–08:00');
    expect(rotuloDaFaixa(23)).toBe('23:00–00:00');
    expect(rotuloDaRazao(1.124)).toBe('+12%');
    expect(rotuloDaRazao(0.92)).toBe('−8%');
    expect(rotuloDaRazao(1.002)).toBe('0%');
  });
});

describe('dica de horário na Comparar', () => {
  const PICO = varias(SEXTA, 17, [1.3, 1.25, 1.35]);
  const DEPOIS = varias(SEXTA, 18, [1.1, 1.05, 1.15]);

  test('faixa seguinte ≥ 10% mais barata, com 3 cotações em cada: mostra a dica', () => {
    // Mediana 1,30 → 1,10: 15,4% mais barato.
    const dica = dicaDeHorario([...PICO, ...DEPOIS], 17 * 60 + 10, SEXTA);
    expect(dica).toEqual({ saidaMinutos: 18 * 60, percentual: 15, base: 6 });
    expect(dica && fraseDaDica(dica)).toBe(
      'Saindo às 18:00, suas corridas costumam sair cerca de 15% mais baratas (base: 6 corridas).'
    );
  });

  test('saída sugerida: pelo menos 20 minutos depois da partida', () => {
    expect(dicaDeHorario([...PICO, ...DEPOIS], 17 * 60 + 50, SEXTA)?.saidaMinutos).toBe(18 * 60 + 10);
  });

  test('com 2 cotações em uma das faixas, nada', () => {
    expect(dicaDeHorario([...PICO, ...DEPOIS.slice(0, 2)], 17 * 60, SEXTA)).toBeNull();
    expect(dicaDeHorario([...PICO.slice(0, 2), ...DEPOIS], 17 * 60, SEXTA)).toBeNull();
  });

  test('diferença abaixo de 10%, nada; exatamente 10%, mostra', () => {
    expect(DIFERENCA_MINIMA_DICA).toBe(0.1);
    const quase = varias(SEXTA, 18, [1.18, 1.18, 1.18]); // 1,30 → 1,18: 9,2%
    expect(dicaDeHorario([...PICO, ...quase], 17 * 60, SEXTA)).toBeNull();
    const pico = varias(SEXTA, 17, [1.25, 1.25, 1.25]);
    const exata = varias(SEXTA, 18, [1.125, 1.125, 1.125]); // exatamente 10%
    expect(dicaDeHorario([...pico, ...exata], 17 * 60, SEXTA)?.percentual).toBe(10);
  });

  test('faixa seguinte mais cara, nada', () => {
    expect(dicaDeHorario([...DEPOIS.map((q) => ({ ...q, horario: q.horario - 60 })), ...varias(SEXTA, 18, [1.4, 1.4, 1.4])], 17 * 60, SEXTA)).toBeNull();
  });

  test('cotações de fim de semana não valem para um dia útil', () => {
    const sabado = [...varias(SABADO, 17, [1.3, 1.3, 1.3]), ...varias(SABADO, 18, [1, 1, 1])];
    expect(dicaDeHorario(sabado, 17 * 60, SEXTA)).toBeNull();
    expect(dicaDeHorario(sabado, 17 * 60, SABADO)).toMatchObject({ percentual: 23 });
  });

  test('às 23h não olha o dia seguinte', () => {
    const noite = [...varias(SEXTA, 23, [1.3, 1.3, 1.3])];
    expect(dicaDeHorario(noite, 23 * 60 + 10, SEXTA)).toBeNull();
  });
});

describe('botão "Comparar saindo às HH:MM"', () => {
  test('só devolve o novo horário de partida, sem mexer nas cotações', () => {
    const quotes = Object.freeze(
      [...varias(SEXTA, 17, [1.3, 1.25, 1.35]), ...varias(SEXTA, 18, [1.1, 1.05, 1.15])].map((q) =>
        Object.freeze(q)
      )
    );
    const copia = JSON.stringify(quotes);
    const dica = dicaDeHorario(quotes, 17 * 60 + 10, SEXTA);
    expect(dica).not.toBeNull();
    expect(partidaDaDica(dica!)).toEqual({ tipo: 'horario', minutos: 18 * 60 });
    // Cotações congeladas: qualquer escrita lançaria erro; o conteúdo continua igual.
    expect(JSON.stringify(quotes)).toBe(copia);
  });
});
