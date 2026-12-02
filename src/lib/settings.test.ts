import {
  DEFAULT_SETTINGS,
  formatDecimalBR,
  formatTimeHHMM,
  getNumericSetting,
  mergeSettings,
  numericPatch,
  parseDecimalBR,
  parseStoredSettings,
  parseTimeHHMM,
  storedTimeToMinutes,
  validateChange,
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
    expect(merged.bus).toEqual({ fare: 4.5, waitMinutes: 15, walkMinutes: 10 });
    expect(DEFAULT_SETTINGS.bus.fare).toBe(5);
  });

  test('mergeSettings também altera trânsito e preferências da comparação', () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, {
      traffic: { peakFactor: 2 },
      comparison: { roundTrip: false },
    });
    expect(merged.traffic).toEqual({ ...DEFAULT_SETTINGS.traffic, peakFactor: 2 });
    expect(merged.comparison).toEqual({ ...DEFAULT_SETTINGS.comparison, roundTrip: false });
  });
});

describe('novos ajustes (trânsito, tempos e comparação)', () => {
  test('valores padrão pedidos', () => {
    expect(DEFAULT_SETTINGS.traffic).toEqual({
      peakFactor: 1.6,
      offPeakFactor: 1.15,
      morningPeakStart: '06:30',
      morningPeakEnd: '08:30',
      eveningPeakStart: '17:00',
      eveningPeakEnd: '19:30',
    });
    expect(DEFAULT_SETTINGS.car.parkingWalkMinutes).toBe(5);
    expect(DEFAULT_SETTINGS.bus.walkMinutes).toBe(10);
    expect(DEFAULT_SETTINGS.rideCar.waitMinutes).toBe(5);
    expect(DEFAULT_SETTINGS.rideMoto.waitMinutes).toBe(5);
    expect(DEFAULT_SETTINGS.comparison).toEqual({
      preference: 0.5,
      daysPerMonth: 22,
      roundTrip: true,
    });
  });

  test.each([
    ['traffic.peakFactor = 1', validateField('traffic', 'peakFactor', 1), null],
    ['traffic.peakFactor = 5', validateField('traffic', 'peakFactor', 5), null],
    [
      'traffic.peakFactor = 0,9',
      validateField('traffic', 'peakFactor', 0.9),
      'Use um fator entre 1 (sem trânsito) e 5.',
    ],
    [
      'traffic.offPeakFactor = 5,5',
      validateField('traffic', 'offPeakFactor', 5.5),
      'Use um fator entre 1 (sem trânsito) e 5.',
    ],
    ['comparison.preference = 0', validateField('comparison', 'preference', 0), null],
    ['comparison.preference = 1', validateField('comparison', 'preference', 1), null],
    [
      'comparison.preference = 1,1',
      validateField('comparison', 'preference', 1.1),
      'Use um valor entre 0 e 1.',
    ],
    ['comparison.daysPerMonth = 31', validateField('comparison', 'daysPerMonth', 31), null],
    [
      'comparison.daysPerMonth = 0',
      validateField('comparison', 'daysPerMonth', 0),
      'Use um número inteiro de dias, de 1 a 31.',
    ],
    [
      'comparison.daysPerMonth = 21,5',
      validateField('comparison', 'daysPerMonth', 21.5),
      'Use um número inteiro de dias, de 1 a 31.',
    ],
    ['bus.walkMinutes = 0', validateField('bus', 'walkMinutes', 0), null],
    [
      'car.parkingWalkMinutes = -1',
      validateField('car', 'parkingWalkMinutes', -1),
      'O valor não pode ser negativo.',
    ],
    [
      'rideMoto.waitMinutes = -2',
      validateField('rideMoto', 'waitMinutes', -2),
      'O valor não pode ser negativo.',
    ],
  ])('%s → %p', (_caso, actual, expected) => {
    expect(actual).toBe(expected);
  });

  test('início do pico depois do fim marca erro nos dois campos', () => {
    const settings = mergeSettings(DEFAULT_SETTINGS, {
      traffic: { morningPeakStart: '09:00' },
    });
    expect(validateSettings(settings).errors).toEqual({
      'traffic.morningPeakStart': 'O início do pico da manhã precisa ser antes do fim.',
      'traffic.morningPeakEnd': 'O fim do pico da manhã precisa ser depois do início.',
    });
  });

  test('início igual ao fim também é inválido', () => {
    const settings = mergeSettings(DEFAULT_SETTINGS, {
      traffic: { eveningPeakEnd: '17:00' },
    });
    expect(validateSettings(settings).errors['traffic.eveningPeakEnd']).toBe(
      'O fim do pico da tarde precisa ser depois do início.'
    );
  });

  test('horário fora do formato salvo é inválido', () => {
    const settings = mergeSettings(DEFAULT_SETTINGS, { traffic: { eveningPeakStart: '7:30' } });
    expect(validateSettings(settings).errors['traffic.eveningPeakStart']).toBe(
      'Use um horário válido, como 07:30.'
    );
  });

  test('fator fora do pico maior que o do pico marca erro nos dois', () => {
    const settings = mergeSettings(DEFAULT_SETTINGS, { traffic: { offPeakFactor: 1.8 } });
    expect(validateSettings(settings).errors).toEqual({
      'traffic.peakFactor': 'O fator do pico não pode ser menor que o de fora do pico.',
      'traffic.offPeakFactor': 'O fator fora do pico não pode ser maior que o do pico.',
    });
  });

  test('validateChange avalia a alteração junto com os outros campos', () => {
    expect(validateChange(DEFAULT_SETTINGS, { traffic: { morningPeakEnd: '06:00' } })).toBe(
      'O fim do pico da manhã precisa ser depois do início.'
    );
    expect(validateChange(DEFAULT_SETTINGS, { traffic: { morningPeakStart: '09:00' } })).toBe(
      'O início do pico da manhã precisa ser antes do fim.'
    );
    expect(validateChange(DEFAULT_SETTINGS, { traffic: { morningPeakEnd: '09:00' } })).toBeNull();
    expect(validateChange(DEFAULT_SETTINGS, { bus: { fare: -1 } })).toBe(
      'O valor não pode ser negativo.'
    );
  });

  test('validateChange ignora erros de campos que a alteração não mexe', () => {
    const broken = mergeSettings(DEFAULT_SETTINGS, { car: { fuelPrice: 0 } });
    expect(validateChange(broken, { bus: { fare: 4 } })).toBeNull();
  });
});

describe('horários HH:MM', () => {
  test.each([
    ['06:30', 390],
    ['6:30', 390],
    ['6h30', 390],
    ['630', 390],
    ['0630', 390],
    ['18', 1080],
    ['18h', 1080],
    [' 17:00 ', 1020],
    ['00:00', 0],
    ['23:59', 1439],
  ])('"%s" → %d minutos', (text, minutes) => {
    expect(parseTimeHHMM(text)).toBe(minutes);
  });

  test.each(['', 'abc', '24:00', '7:60', '7:5', '12:345', '-1:00', '7.30'])(
    '"%s" é inválido',
    (text) => {
      expect(parseTimeHHMM(text)).toBeNull();
    }
  );

  test('formatTimeHHMM usa dois dígitos e dá a volta no dia', () => {
    expect(formatTimeHHMM(390)).toBe('06:30');
    expect(formatTimeHHMM(0)).toBe('00:00');
    expect(formatTimeHHMM(1439)).toBe('23:59');
    expect(formatTimeHHMM(1440 + 5)).toBe('00:05');
    expect(formatTimeHHMM(-10)).toBe('23:50');
  });

  test('storedTimeToMinutes só aceita o formato salvo', () => {
    expect(storedTimeToMinutes('08:30')).toBe(510);
    expect(storedTimeToMinutes('8:30')).toBeNull();
    expect(storedTimeToMinutes(830)).toBeNull();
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

  test('ajustes salvos por uma versão antiga ganham os campos novos com o padrão', () => {
    // Formato salvo antes da Fase 5: sem trânsito, sem tempos extras e sem comparação.
    const oldVersion = {
      car: {
        engine: 'gasolina',
        fuelConsumption: 12,
        fuelPrice: 5.89,
        electricConsumption: 6,
        electricityPrice: 0.95,
        parkingPerTrip: 8,
      },
      bus: { fare: 4.5, waitMinutes: 20 },
      rideCar: { baseFare: 3, perKm: 1.6, perMinute: 0.3, minimumFare: 8 },
      rideMoto: { baseFare: 2, perKm: 1, perMinute: 0.15, minimumFare: 6 },
    };

    const stored = parseStoredSettings(JSON.stringify(oldVersion));

    // O que o usuário já tinha salvo é mantido...
    expect(stored.car).toMatchObject(oldVersion.car);
    expect(stored.bus).toMatchObject(oldVersion.bus);
    expect(stored.rideCar).toMatchObject(oldVersion.rideCar);
    // ...e os campos novos chegam com o padrão.
    expect(stored.car.parkingWalkMinutes).toBe(5);
    expect(stored.bus.walkMinutes).toBe(10);
    expect(stored.rideCar.waitMinutes).toBe(5);
    expect(stored.rideMoto.waitMinutes).toBe(5);
    expect(stored.traffic).toEqual(DEFAULT_SETTINGS.traffic);
    expect(stored.comparison).toEqual(DEFAULT_SETTINGS.comparison);
    expect(validateSettings(stored).valid).toBe(true);
  });

  test('trânsito: horários e fatores válidos são mantidos; inválidos voltam ao padrão', () => {
    const stored = parseStoredSettings(
      JSON.stringify({
        traffic: {
          peakFactor: 2,
          offPeakFactor: 0.5,
          morningPeakStart: '07:00',
          morningPeakEnd: '9:00',
          eveningPeakStart: '16:30',
          eveningPeakEnd: '18:00',
        },
        comparison: { preference: 0.8, daysPerMonth: 40, roundTrip: 'sim' },
      })
    );

    expect(stored.traffic).toEqual({
      peakFactor: 2,
      offPeakFactor: 1.15,
      morningPeakStart: '07:00',
      morningPeakEnd: '08:30',
      eveningPeakStart: '16:30',
      eveningPeakEnd: '18:00',
    });
    expect(stored.comparison).toEqual({ preference: 0.8, daysPerMonth: 22, roundTrip: true });
  });

  test('pico com início depois do fim volta ao par padrão', () => {
    const stored = parseStoredSettings(
      JSON.stringify({ traffic: { eveningPeakStart: '20:00', eveningPeakEnd: '18:00' } })
    );
    expect(stored.traffic.eveningPeakStart).toBe('17:00');
    expect(stored.traffic.eveningPeakEnd).toBe('19:30');
  });

  test('fator fora do pico maior que o do pico volta ao par padrão', () => {
    const stored = parseStoredSettings(
      JSON.stringify({ traffic: { peakFactor: 1.2, offPeakFactor: 1.5 } })
    );
    expect(stored.traffic.peakFactor).toBe(1.6);
    expect(stored.traffic.offPeakFactor).toBe(1.15);
  });
});
