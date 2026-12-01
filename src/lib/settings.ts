/**
 * Ajustes do usuário: tipos, valores padrão, conversão de números em pt-BR e validação.
 * Lógica pura (sem React), para ser usada pelas telas e pelos cálculos.
 */

export const ENGINE_TYPES = ['gasolina', 'etanol', 'flex', 'eletrico'] as const;
export type EngineType = (typeof ENGINE_TYPES)[number];

export const ENGINE_LABELS: Record<EngineType, string> = {
  gasolina: 'Gasolina',
  etanol: 'Etanol',
  flex: 'Flex',
  eletrico: 'Elétrico',
};

export type CarSettings = {
  engine: EngineType;
  /** Consumo na cidade com combustível, em km/l. */
  fuelConsumption: number;
  /** Preço do combustível, em R$/l. */
  fuelPrice: number;
  /** Consumo na cidade do carro elétrico, em km/kWh. */
  electricConsumption: number;
  /** Tarifa de energia, em R$/kWh. */
  electricityPrice: number;
  /** Estacionamento médio por viagem, em R$. */
  parkingPerTrip: number;
};

export type BusSettings = {
  /** Tarifa, em R$. */
  fare: number;
  /** Espera média no ponto, em minutos. */
  waitMinutes: number;
};

/** Estimativa de preço de app de corrida (carro ou moto). */
export type RideAppRates = {
  /** Bandeirada, em R$. */
  baseFare: number;
  /** Preço por km, em R$. */
  perKm: number;
  /** Preço por minuto, em R$. */
  perMinute: number;
  /** Corrida mínima, em R$. */
  minimumFare: number;
};

export type Settings = {
  car: CarSettings;
  bus: BusSettings;
  rideCar: RideAppRates;
  rideMoto: RideAppRates;
};

export type SettingsGroup = keyof Settings;

type NumericKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];
/** Campos numéricos de um grupo de ajustes (ex.: `NumericKey<'bus'>` = `'fare' | 'waitMinutes'`). */
export type NumericKey<G extends SettingsGroup> = NumericKeys<Settings[G]>;

/** Caminho de um campo validável, ex.: `'car.fuelPrice'`. */
export type SettingsField =
  | 'car.engine'
  | { [G in SettingsGroup]: `${G}.${NumericKey<G> & string}` }[SettingsGroup];

/** Alteração parcial dos ajustes, por grupo. */
export type SettingsPatch = { [G in SettingsGroup]?: Partial<Settings[G]> };

export const DEFAULT_SETTINGS: Settings = {
  car: {
    engine: 'flex',
    fuelConsumption: 10,
    fuelPrice: 6.5,
    electricConsumption: 6,
    electricityPrice: 0.95,
    parkingPerTrip: 0,
  },
  bus: {
    fare: 5,
    waitMinutes: 15,
  },
  rideCar: {
    baseFare: 2.5,
    perKm: 1.4,
    perMinute: 0.25,
    minimumFare: 7,
  },
  rideMoto: {
    baseFare: 2,
    perKm: 1,
    perMinute: 0.15,
    minimumFare: 6,
  },
};

const SETTINGS_GROUPS: readonly SettingsGroup[] = ['car', 'bus', 'rideCar', 'rideMoto'];

export function isElectric(engine: EngineType): boolean {
  return engine === 'eletrico';
}

export function isEngineType(value: unknown): value is EngineType {
  return typeof value === 'string' && (ENGINE_TYPES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Números em pt-BR
// ---------------------------------------------------------------------------

/** Parte inteira com separador de milhar: `1.234`, `-12.345.678`. */
const THOUSANDS_PATTERN = /^-?\d{1,3}(\.\d{3})+$/;

/**
 * Converte texto numérico em pt-BR para número. Retorna `null` se o texto não for um número.
 *
 * - `"6,49"` → `6.49` | `"1.234,56"` → `1234.56` | `"10"` → `10`
 * - Também aceita ponto como separador decimal (`"6.49"` → `6.49`), porque alguns teclados
 *   numéricos do Android só oferecem ponto. Com mais de um ponto e sem vírgula, os pontos
 *   são tratados como separador de milhar (`"1.234.567"` → `1234567`).
 * - Separador de milhar só é aceito em grupos de 3 dígitos (`"1.2,5"` → `null`).
 */
export function parseDecimalBR(text: string): number | null {
  let normalized = text.replace(/\s/g, '');
  if (normalized === '') return null;

  const commaCount = normalized.split(',').length - 1;
  const dotCount = normalized.split('.').length - 1;

  if (commaCount > 1) return null;
  if (commaCount === 1) {
    const [integerPart, decimalPart] = normalized.split(',');
    if (integerPart.includes('.') && !THOUSANDS_PATTERN.test(integerPart)) return null;
    normalized = `${integerPart.replace(/\./g, '')}.${decimalPart}`;
  } else if (dotCount > 1) {
    if (!THOUSANDS_PATTERN.test(normalized)) return null;
    normalized = normalized.replace(/\./g, '');
  }

  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(normalized)) return null;

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export type FormatDecimalOptions = {
  /** Casas decimais mínimas (padrão: 0). Use 2 para valores em R$. */
  minDecimals?: number;
  /** Casas decimais máximas (padrão: 2). */
  maxDecimals?: number;
};

/**
 * Formata número em pt-BR, sem separador de milhar (pensado para campos de edição).
 * `6.49` → `"6,49"` | `10` → `"10"` | `6.5` com `{ minDecimals: 2 }` → `"6,50"`
 */
export function formatDecimalBR(value: number, options: FormatDecimalOptions = {}): string {
  const maxDecimals = options.maxDecimals ?? 2;
  const minDecimals = Math.min(options.minDecimals ?? 0, maxDecimals);

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
    useGrouping: false,
  }).format(value);
}

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

type Rule = 'positive' | 'nonNegative';

const RIDE_APP_RULES = {
  baseFare: 'nonNegative',
  perKm: 'positive',
  perMinute: 'nonNegative',
  minimumFare: 'nonNegative',
} as const satisfies Record<NumericKey<'rideCar'>, Rule>;

/**
 * Regra de cada campo numérico:
 * - `positive`: precisa ser maior que zero (consumo zero ou combustível de graça não fazem sentido)
 * - `nonNegative`: pode ser zero (tarifa zero, sem estacionamento, sem cobrança por minuto...)
 */
const NUMERIC_RULES = {
  car: {
    fuelConsumption: 'positive',
    fuelPrice: 'positive',
    electricConsumption: 'positive',
    electricityPrice: 'nonNegative',
    parkingPerTrip: 'nonNegative',
  },
  bus: {
    fare: 'nonNegative',
    waitMinutes: 'nonNegative',
  },
  rideCar: RIDE_APP_RULES,
  rideMoto: RIDE_APP_RULES,
} as const satisfies { [G in SettingsGroup]: Record<NumericKey<G>, Rule> };

function checkRule(value: unknown, rule: Rule): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Informe um número válido.';
  if (rule === 'positive' && value <= 0) return 'Informe um valor maior que zero.';
  if (rule === 'nonNegative' && value < 0) return 'O valor não pode ser negativo.';
  return null;
}

function rulesOf(group: SettingsGroup): Record<string, Rule> {
  return NUMERIC_RULES[group];
}

/** Valida um único campo numérico. Retorna a mensagem de erro ou `null` se o valor for válido. */
export function validateField<G extends SettingsGroup>(
  group: G,
  key: NumericKey<G>,
  value: number
): string | null {
  return checkRule(value, rulesOf(group)[key as string]);
}

export type SettingsErrors = Partial<Record<SettingsField, string>>;

export type SettingsValidation = {
  valid: boolean;
  errors: SettingsErrors;
};

/** Valida todos os ajustes, rejeitando valores negativos, ou zero onde zero não faz sentido. */
export function validateSettings(settings: Settings): SettingsValidation {
  const errors: SettingsErrors = {};

  if (!isEngineType(settings.car.engine)) {
    errors['car.engine'] = 'Tipo de motor inválido.';
  }

  for (const group of SETTINGS_GROUPS) {
    const values: Record<string, unknown> = settings[group];
    for (const [key, rule] of Object.entries(rulesOf(group))) {
      const message = checkRule(values[key], rule);
      if (message) errors[`${group}.${key}` as SettingsField] = message;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

// ---------------------------------------------------------------------------
// Atualização e leitura do armazenamento
// ---------------------------------------------------------------------------

/** Lê um campo numérico dos ajustes, ex.: `getNumericSetting(s, 'bus', 'fare')`. */
export function getNumericSetting<G extends SettingsGroup>(
  settings: Settings,
  group: G,
  key: NumericKey<G>
): number {
  const values: Record<string, unknown> = settings[group];
  return values[key as string] as number;
}

/** Monta a alteração de um único campo numérico, ex.: `numericPatch('bus', 'fare', 4.5)`. */
export function numericPatch<G extends SettingsGroup>(
  group: G,
  key: NumericKey<G>,
  value: number
): SettingsPatch {
  return { [group]: { [key]: value } };
}

/** Aplica uma alteração parcial sobre os ajustes, sem modificar o objeto original. */
export function mergeSettings(base: Settings, patch: SettingsPatch): Settings {
  return {
    car: { ...base.car, ...patch.car },
    bus: { ...base.bus, ...patch.bus },
    rideCar: { ...base.rideCar, ...patch.rideCar },
    rideMoto: { ...base.rideMoto, ...patch.rideMoto },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Lê os ajustes salvos (JSON). Campos ausentes ou inválidos voltam ao valor padrão, então
 * dados antigos, incompletos ou corrompidos nunca quebram o app.
 */
export function parseStoredSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (!isRecord(data)) return DEFAULT_SETTINGS;

  const patch: Record<string, Record<string, unknown>> = {};
  for (const group of SETTINGS_GROUPS) {
    const source = data[group];
    if (!isRecord(source)) continue;

    const valid: Record<string, unknown> = {};
    for (const [key, rule] of Object.entries(rulesOf(group))) {
      if (checkRule(source[key], rule) === null) valid[key] = source[key];
    }
    if (group === 'car' && isEngineType(source.engine)) valid.engine = source.engine;
    patch[group] = valid;
  }

  return mergeSettings(DEFAULT_SETTINGS, patch as SettingsPatch);
}
