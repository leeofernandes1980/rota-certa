import {
  DEFAULT_SETTINGS,
  formatDecimalBR,
  getNumericSetting,
  mergeSettings,
  numericPatch,
  parseDecimalBR,
  parseStoredSettings,
  validateField,
  validateSettings,
} from '@/lib/settings';

describe('parseDecimalBR', () => {
  test.each([
    ['6,49', 6.49],
    ['6.49', 6.49],
    ['10', 10],
    [' 0,95 ', 0.95],
    ['1.234,56', 1234.56],
    ['-1.234,5', -1234.5],
    ['1.234.567', 1234567],
    ['6,', 6],
    [',5', 0.5],
    ['-2,5', -2.5],
  ])('"%s" vira %p', (text, expected) => {
    expect(parseDecimalBR(text)).toBe(expected);
  });

  test.each([
    '',
    '   ',
    'abc',
    '6,4,9',
    '1,2.3',
    '1.2.3',
    '1.2,5',
    '12.34.567',
    '-',
    ',',
    '.',
    'R$ 5',
    '1e3',
    'Infinity',
  ])('"%s" é inválido', (text) => {
    expect(parseDecimalBR(text)).toBeNull();
  });
});

describe('formatDecimalBR', () => {
  test('usa vírgula e até 2 casas, sem zeros extras', () => {
    expect(formatDecimalBR(6.49)).toBe('6,49');
    expect(formatDecimalBR(10)).toBe('10');
    expect(formatDecimalBR(6.5)).toBe('6,5');
    expect(formatDecimalBR(6.499)).toBe('6,5');
  });

  test('aceita casas mínimas e não usa separador de milhar', () => {
    expect(formatDecimalBR(6.5, { minDecimals: 2 })).toBe('6,50');
    expect(formatDecimalBR(0, { minDecimals: 2 })).toBe('0,00');
    expect(formatDecimalBR(1234.5, { minDecimals: 2 })).toBe('1234,50');
  });

  test('o texto formatado volta ao mesmo número', () => {
    expect(parseDecimalBR(formatDecimalBR(0.95, { minDecimals: 2 }))).toBe(0.95);
  });
});

describe('validateSettings', () => {
  test('os valores padrão são válidos', () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual({ valid: true, errors: {} });
  });

  test('rejeita negativos, zero onde não faz sentido e números inválidos', () => {
    const settings = mergeSettings(DEFAULT_SETTINGS, {
      car: { fuelConsumption: 0, electricityPrice: 0, parkingPerTrip: -1 },
      bus: { fare: 0 },
      rideMoto: { perKm: 0, perMinute: Number.NaN },
    });

    expect(validateSettings(settings)).toEqual({
      valid: false,
      errors: {
        'car.fuelConsumption': 'Informe um valor maior que zero.',
        'car.parkingPerTrip': 'O valor não pode ser negativo.',
        'rideMoto.perKm': 'Informe um valor maior que zero.',
        'rideMoto.perMinute': 'Informe um número válido.',
      },
    });
  });

  test('validateField aplica a regra de cada campo', () => {
    expect(validateField('bus', 'fare', 0)).toBeNull();
    expect(validateField('car', 'fuelPrice', 0)).toBe('Informe um valor maior que zero.');
    expect(validateField('rideCar', 'minimumFare', -3)).toBe('O valor não pode ser negativo.');
  });
});

describe('leitura e alteração dos ajustes', () => {
  test('getNumericSetting e numericPatch', () => {
    expect(getNumericSetting(DEFAULT_SETTINGS, 'bus', 'fare')).toBe(5);
    expect(numericPatch('car', 'fuelPrice', 5.99)).toEqual({ car: { fuelPrice: 5.99 } });

    const merged = mergeSettings(DEFAULT_SETTINGS, numericPatch('rideCar', 'perKm', 1.8));
    expect(merged.rideCar.perKm).toBe(1.8);
    expect(merged.rideMoto.perKm).toBe(1);
  });

  test('mergeSettings não altera o objeto original', () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, { bus: { fare: 4.5 } });
    expect(merged.bus).toEqual({ fare: 4.5, waitMinutes: 15 });
    expect(DEFAULT_SETTINGS.bus.fare).toBe(5);
  });
});

describe('parseStoredSettings (leitura tolerante)', () => {
  test.each([null, '', '{lixo', '[1,2]', '"texto"'])('%p volta aos padrões', (raw) => {
    expect(parseStoredSettings(raw)).toEqual(DEFAULT_SETTINGS);
  });

  test('aproveita campos válidos e descarta inválidos e desconhecidos', () => {
    const stored = parseStoredSettings(
      JSON.stringify({
        car: { engine: 'eletrico', fuelPrice: 5.99, fuelConsumption: -1, extra: 1 },
        bus: { fare: '7' },
        rideMoto: 'x',
      })
    );

    expect(stored.car.engine).toBe('eletrico');
    expect(stored.car.fuelPrice).toBe(5.99);
    expect(stored.car.fuelConsumption).toBe(DEFAULT_SETTINGS.car.fuelConsumption);
    expect(stored.bus.fare).toBe(DEFAULT_SETTINGS.bus.fare);
    expect(stored.rideMoto).toEqual(DEFAULT_SETTINGS.rideMoto);
    expect(stored.car).not.toHaveProperty('extra');
  });

  test('tipo de motor desconhecido volta ao padrão', () => {
    const stored = parseStoredSettings(JSON.stringify({ car: { engine: 'diesel' } }));
    expect(stored.car.engine).toBe('flex');
  });
});
