/**
 * Ajustes do usuário: tipos, valores padrão, conversão de números e horários em pt-BR e
 * validação. Lógica pura (sem React), para ser usada pelas telas e pelos cálculos.
 */

import { MANAUS } from '@/constants/cidades';
import { APPS_PADRAO, normalizarApps, type AppDeCorridaId } from '@/lib/apps-de-corrida';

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
  /** Tempo para estacionar e caminhar até o destino, em minutos. */
  parkingWalkMinutes: number;
};

export type BusSettings = {
  /** Tarifa, em R$. */
  fare: number;
  /** De quanto em quanto tempo passa o ônibus, em minutos. A espera média é metade disso. */
  intervalMinutes: number;
  /** Caminhada até o ponto e do ponto ao destino, somadas, em minutos. */
  walkMinutes: number;
};

/** Estimativa de preço e espera de app de corrida (carro ou moto). */
export type RideAppRates = {
  /** Bandeirada, em R$. */
  baseFare: number;
  /** Preço por km, em R$. */
  perKm: number;
  /** Preço por minuto, em R$. */
  perMinute: number;
  /** Corrida mínima, em R$. */
  minimumFare: number;
  /** Espera pelo motorista, em minutos. */
  waitMinutes: number;
};

/**
 * Trânsito: o tempo sem trânsito (do serviço de rotas) é multiplicado por um fator, maior no
 * horário de pico. Horários em "HH:MM"; o início entra no pico e o fim não.
 */
export type TrafficSettings = {
  peakFactor: number;
  /** Fator no pico para quem vai no sentido contrário ao do congestionamento. */
  contraflowFactor: number;
  offPeakFactor: number;
  morningPeakStart: string;
  morningPeakEnd: string;
  eveningPeakStart: string;
  eveningPeakEnd: string;
};

/** Preferências da tela Comparar. */
export type ComparisonSettings = {
  /** Peso entre economia e rapidez: 0 = só economia, 1 = só rapidez. */
  preference: number;
  /** Dias de deslocamento por mês, para a projeção mensal. */
  daysPerMonth: number;
  /** Se a projeção mensal conta ida e volta. */
  roundTrip: boolean;
};

/** Apps de corrida que o usuário usa: só eles aparecem nos cartões de carro e moto por app. */
export type RideAppsSettings = {
  apps: AppDeCorridaId[];
};

/**
 * Orçamento mensal dos apps de corrida (carro e moto por app). Desligado por padrão. O valor
 * fica em centavos inteiros, como todo dinheiro guardado pelo app.
 */
export type AppBudgetSettings = {
  enabled: boolean;
  monthlyCentavos: number;
};

export type Settings = {
  car: CarSettings;
  bus: BusSettings;
  rideCar: RideAppRates;
  rideMoto: RideAppRates;
  rideApps: RideAppsSettings;
  traffic: TrafficSettings;
  comparison: ComparisonSettings;
  appBudget: AppBudgetSettings;
};

export type SettingsGroup = keyof Settings;

type NumericKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];
/** Campos numéricos de um grupo de ajustes (ex.: `NumericKey<'bus'>` = `'fare' | ...`). */
export type NumericKey<G extends SettingsGroup> = NumericKeys<Settings[G]>;

export const PEAK_TIME_KEYS = [
  'morningPeakStart',
  'morningPeakEnd',
  'eveningPeakStart',
  'eveningPeakEnd',
] as const;
/** Campos de horário ("HH:MM") do trânsito. */
export type PeakTimeKey = (typeof PEAK_TIME_KEYS)[number];

/** Caminho de um campo validável, ex.: `'car.fuelPrice'`. */
export type SettingsField =
  | 'car.engine'
  | 'comparison.roundTrip'
  | 'appBudget.enabled'
  | 'rideApps.apps'
  | `traffic.${PeakTimeKey}`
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
    parkingWalkMinutes: 5,
  },
  bus: {
    fare: 5,
    intervalMinutes: 15,
    // 3 min até o ponto e 3 min do ponto ao destino.
    walkMinutes: 6,
  },
  rideCar: {
    baseFare: 2.5,
    perKm: 1.4,
    perMinute: 0.25,
    minimumFare: 7,
    waitMinutes: 5,
  },
  rideMoto: {
    baseFare: 2,
    perKm: 1,
    perMinute: 0.15,
    minimumFare: 6,
    waitMinutes: 5,
  },
  rideApps: {
    apps: [...APPS_PADRAO],
  },
  traffic: {
    peakFactor: 1.6,
    contraflowFactor: 1.25,
    offPeakFactor: 1.15,
    // Os picos da cidade de referência (07:00–09:00 e 17:00–19:00) são o padrão em todas.
    morningPeakStart: MANAUS.picos.manha.inicio,
    morningPeakEnd: MANAUS.picos.manha.fim,
    eveningPeakStart: MANAUS.picos.tarde.inicio,
    eveningPeakEnd: MANAUS.picos.tarde.fim,
  },
  comparison: {
    preference: 0.5,
    daysPerMonth: 22,
    roundTrip: true,
  },
  appBudget: {
    enabled: false,
    monthlyCentavos: 20_000,
  },
};

const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  'car',
  'bus',
  'rideCar',
  'rideMoto',
  'rideApps',
  'traffic',
  'comparison',
  'appBudget',
];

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
// Horários ("HH:MM")
// ---------------------------------------------------------------------------

export const MINUTES_PER_DAY = 24 * 60;

/** Formato salvo: sempre dois dígitos, de "00:00" a "23:59". */
const STORED_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Converte um horário digitado em minutos desde a meia-noite. Retorna `null` se for inválido.
 * Aceita `"06:30"`, `"6:30"`, `"6h30"`, `"630"`, `"0630"`, `"18"` e `"18h"`.
 */
export function parseTimeHHMM(text: string): number | null {
  const match = /^(\d{1,2})(?:[:h](\d{2})?|(\d{2}))?$/.exec(text.trim().toLowerCase());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? match[3] ?? 0);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Minutos desde a meia-noite em "HH:MM" (ex.: `390` → `"06:30"`). */
export function formatTimeHHMM(totalMinutes: number): string {
  const normalized = ((Math.floor(totalMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Minutos desde a meia-noite de um horário salvo ("HH:MM"), ou `null` se não estiver no formato. */
export function storedTimeToMinutes(value: unknown): number | null {
  if (typeof value !== 'string' || !STORED_TIME_PATTERN.test(value)) return null;
  return parseTimeHHMM(value);
}

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

/**
 * Regra de cada campo numérico:
 * - `positive`: maior que zero (consumo zero ou combustível de graça não fazem sentido)
 * - `nonNegative`: pode ser zero (tarifa zero, sem estacionamento, sem espera...)
 * - `trafficFactor`: de 1 (sem trânsito) a 5
 * - `fraction`: de 0 a 1
 * - `daysPerMonth`: número inteiro de 1 a 31
 * - `budgetCentavos`: centavos inteiros, de R$ 1,00 a `MAX_BUDGET_CENTAVOS`
 */
type Rule =
  | 'positive'
  | 'nonNegative'
  | 'trafficFactor'
  | 'fraction'
  | 'daysPerMonth'
  | 'budgetCentavos';

const MAX_TRAFFIC_FACTOR = 5;
/** Teto do orçamento mensal (R$ 100.000,00), para pegar valores digitados errado. */
export const MAX_BUDGET_CENTAVOS = 10_000_000;
const MIN_BUDGET_CENTAVOS = 100;

const RIDE_APP_RULES = {
  baseFare: 'nonNegative',
  perKm: 'positive',
  perMinute: 'nonNegative',
  minimumFare: 'nonNegative',
  waitMinutes: 'nonNegative',
} as const satisfies Record<NumericKey<'rideCar'>, Rule>;

const NUMERIC_RULES = {
  car: {
    fuelConsumption: 'positive',
    fuelPrice: 'positive',
    electricConsumption: 'positive',
    electricityPrice: 'nonNegative',
    parkingPerTrip: 'nonNegative',
    parkingWalkMinutes: 'nonNegative',
  },
  bus: {
    fare: 'nonNegative',
    intervalMinutes: 'nonNegative',
    walkMinutes: 'nonNegative',
  },
  rideCar: RIDE_APP_RULES,
  rideMoto: RIDE_APP_RULES,
  rideApps: {},
  traffic: {
    peakFactor: 'trafficFactor',
    contraflowFactor: 'trafficFactor',
    offPeakFactor: 'trafficFactor',
  },
  comparison: {
    preference: 'fraction',
    daysPerMonth: 'daysPerMonth',
  },
  appBudget: {
    monthlyCentavos: 'budgetCentavos',
  },
} as const satisfies { [G in SettingsGroup]: Record<NumericKey<G>, Rule> };

function checkRule(value: unknown, rule: Rule): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Informe um número válido.';
  switch (rule) {
    case 'positive':
      return value > 0 ? null : 'Informe um valor maior que zero.';
    case 'nonNegative':
      return value >= 0 ? null : 'O valor não pode ser negativo.';
    case 'trafficFactor':
      return value >= 1 && value <= MAX_TRAFFIC_FACTOR
        ? null
        : `Use um fator entre 1 (sem trânsito) e ${MAX_TRAFFIC_FACTOR}.`;
    case 'fraction':
      return value >= 0 && value <= 1 ? null : 'Use um valor entre 0 e 1.';
    case 'daysPerMonth':
      return Number.isInteger(value) && value >= 1 && value <= 31
        ? null
        : 'Use um número inteiro de dias, de 1 a 31.';
    case 'budgetCentavos':
      return Number.isInteger(value) &&
        value >= MIN_BUDGET_CENTAVOS &&
        value <= MAX_BUDGET_CENTAVOS
        ? null
        : 'Informe um orçamento de R$ 1,00 a R$ 100.000,00.';
  }
}

function rulesOf(group: SettingsGroup): Record<string, Rule> {
  return NUMERIC_RULES[group];
}

/** Valida um único campo numérico, isolado. Retorna a mensagem de erro ou `null`. */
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

const PEAK_WINDOWS = [
  { start: 'morningPeakStart', end: 'morningPeakEnd', label: 'pico da manhã' },
  { start: 'eveningPeakStart', end: 'eveningPeakEnd', label: 'pico da tarde' },
] as const;

/**
 * Erros entre campos do trânsito: início do pico antes do fim e fatores em ordem
 * (fora do pico ≤ contrafluxo ≤ pico).
 */
function validateTraffic(traffic: TrafficSettings, errors: SettingsErrors) {
  for (const key of PEAK_TIME_KEYS) {
    if (storedTimeToMinutes(traffic[key]) === null) {
      errors[`traffic.${key}`] = 'Use um horário válido, como 07:30.';
    }
  }

  for (const { start, end, label } of PEAK_WINDOWS) {
    const startMinutes = storedTimeToMinutes(traffic[start]);
    const endMinutes = storedTimeToMinutes(traffic[end]);
    if (startMinutes === null || endMinutes === null || startMinutes < endMinutes) continue;
    // O erro vai para os dois campos, para aparecer em qualquer um que o usuário editar.
    errors[`traffic.${start}`] = `O início do ${label} precisa ser antes do fim.`;
    errors[`traffic.${end}`] = `O fim do ${label} precisa ser depois do início.`;
  }

  if (errors['traffic.peakFactor'] || errors['traffic.offPeakFactor']) return;
  if (traffic.offPeakFactor > traffic.peakFactor) {
    errors['traffic.peakFactor'] = 'O fator do pico não pode ser menor que o de fora do pico.';
    errors['traffic.offPeakFactor'] = 'O fator fora do pico não pode ser maior que o do pico.';
    return;
  }

  if (errors['traffic.contraflowFactor']) return;
  if (traffic.contraflowFactor > traffic.peakFactor) {
    errors['traffic.contraflowFactor'] = 'O fator no contrafluxo não pode ser maior que o do pico.';
    errors['traffic.peakFactor'] = 'O fator do pico não pode ser menor que o do contrafluxo.';
  } else if (traffic.contraflowFactor < traffic.offPeakFactor) {
    errors['traffic.contraflowFactor'] =
      'O fator no contrafluxo não pode ser menor que o de fora do pico.';
    errors['traffic.offPeakFactor'] =
      'O fator fora do pico não pode ser maior que o do contrafluxo.';
  }
}

/** Valida todos os ajustes, inclusive as regras que envolvem mais de um campo. */
export function validateSettings(settings: Settings): SettingsValidation {
  const errors: SettingsErrors = {};

  if (!isEngineType(settings.car.engine)) {
    errors['car.engine'] = 'Tipo de motor inválido.';
  }
  if (typeof settings.comparison.roundTrip !== 'boolean') {
    errors['comparison.roundTrip'] = 'Valor inválido.';
  }
  if (typeof settings.appBudget.enabled !== 'boolean') {
    errors['appBudget.enabled'] = 'Valor inválido.';
  }
  const apps = normalizarApps(settings.rideApps.apps);
  if (!apps || apps.length !== settings.rideApps.apps.length) {
    errors['rideApps.apps'] = 'Lista de apps de corrida inválida.';
  }

  for (const group of SETTINGS_GROUPS) {
    const values: Record<string, unknown> = settings[group];
    for (const [key, rule] of Object.entries(rulesOf(group))) {
      const message = checkRule(values[key], rule);
      if (message) errors[`${group}.${key}` as SettingsField] = message;
    }
  }

  validateTraffic(settings.traffic, errors);

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Valida uma alteração no contexto dos ajustes atuais, inclusive as regras entre campos (como
 * início e fim do pico). Retorna o primeiro erro de um campo alterado, ou `null`.
 */
export function validateChange(settings: Settings, patch: SettingsPatch): string | null {
  const changed = new Set(
    Object.entries(patch).flatMap(([group, values]) =>
      Object.keys(values ?? {}).map((key) => `${group}.${key}`)
    )
  );
  const { errors } = validateSettings(mergeSettings(settings, patch));
  for (const [field, message] of Object.entries(errors)) {
    if (message && changed.has(field)) return message;
  }
  return null;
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
    rideApps: { ...base.rideApps, ...patch.rideApps },
    traffic: { ...base.traffic, ...patch.traffic },
    comparison: { ...base.comparison, ...patch.comparison },
    appBudget: { ...base.appBudget, ...patch.appBudget },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Desfaz combinações inválidas entre campos do trânsito, voltando o par ao padrão. O fator no
 * contrafluxo só é trazido para a faixa entre os outros dois: ele é novo, e o padrão pode não
 * caber nos fatores que o usuário já tinha escolhido, que são mantidos.
 */
function repairTraffic(traffic: TrafficSettings): TrafficSettings {
  const errors: SettingsErrors = {};
  validateTraffic(traffic, errors);

  const repaired = { ...traffic };
  for (const { start, end } of PEAK_WINDOWS) {
    if (errors[`traffic.${start}`] || errors[`traffic.${end}`]) {
      repaired[start] = DEFAULT_SETTINGS.traffic[start];
      repaired[end] = DEFAULT_SETTINGS.traffic[end];
    }
  }
  if (repaired.offPeakFactor > repaired.peakFactor) {
    repaired.peakFactor = DEFAULT_SETTINGS.traffic.peakFactor;
    repaired.offPeakFactor = DEFAULT_SETTINGS.traffic.offPeakFactor;
  }
  repaired.contraflowFactor = Math.min(
    repaired.peakFactor,
    Math.max(repaired.offPeakFactor, repaired.contraflowFactor)
  );
  return repaired;
}

/** Versão do formato salvo. Aumente ao mudar um campo ou um padrão que precise de migração. */
const SETTINGS_VERSION = 2;

/** Padrões da versão 1 que mudaram na versão 2. */
const V1_WALK_MINUTES = 10;
const V1_WAIT_MINUTES = 15;
const V1_PEAK_TIMES: Record<PeakTimeKey, string> = {
  morningPeakStart: '06:30',
  morningPeakEnd: '08:30',
  eveningPeakStart: '17:00',
  eveningPeakEnd: '19:30',
};

/** Horários de pico que a versão 1 usava com esses dados (inválidos valiam o padrão). */
function v1PeakTimes(traffic: Record<string, unknown>): Record<PeakTimeKey, string> {
  const times = { ...V1_PEAK_TIMES };
  for (const key of PEAK_TIME_KEYS) {
    const value = traffic[key];
    if (typeof value === 'string' && storedTimeToMinutes(value) !== null) times[key] = value;
  }
  for (const { start, end } of PEAK_WINDOWS) {
    // Em "HH:MM", a ordem do texto é a ordem do relógio.
    if (times[start] < times[end]) continue;
    times[start] = V1_PEAK_TIMES[start];
    times[end] = V1_PEAK_TIMES[end];
  }
  return times;
}

/**
 * Versão 1 → 2. Como o app salva todos os ajustes juntos, um campo igual ao padrão antigo é
 * tratado como um campo que o usuário não mudou: é descartado e recebe o padrão novo.
 *
 * - Horários de pico: quem nunca mudou nenhum passa aos novos; quem mudou algum mantém todos.
 * - Caminhada do ônibus: 10 min (padrão antigo) passa ao novo; outro valor é mantido.
 * - Espera no ponto: 15 min (padrão antigo) passa ao intervalo padrão novo; outra espera vira
 *   intervalo = 2 × espera, para o resultado não mudar sem o usuário perceber.
 */
function migrateV1(data: Record<string, unknown>): Record<string, unknown> {
  const bus = isRecord(data.bus) ? { ...data.bus } : {};
  const { waitMinutes } = bus;
  delete bus.waitMinutes;
  if (
    typeof waitMinutes === 'number' &&
    waitMinutes !== V1_WAIT_MINUTES &&
    checkRule(waitMinutes, 'nonNegative') === null
  ) {
    bus.intervalMinutes = waitMinutes * 2;
  }
  if (bus.walkMinutes === V1_WALK_MINUTES) delete bus.walkMinutes;

  const traffic = isRecord(data.traffic) ? { ...data.traffic } : {};
  const times = v1PeakTimes(traffic);
  const changed = PEAK_TIME_KEYS.some((key) => times[key] !== V1_PEAK_TIMES[key]);
  for (const key of PEAK_TIME_KEYS) {
    if (changed) traffic[key] = times[key];
    else delete traffic[key];
  }

  return { ...data, bus, traffic };
}

/** Ajustes no formato salvo (JSON), com a versão. */
export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ version: SETTINGS_VERSION, ...settings });
}

/**
 * Lê os ajustes salvos (JSON). Dados da versão 1 (sem o número da versão) são migrados. Campos
 * ausentes ou inválidos voltam ao valor padrão, então dados antigos, incompletos ou corrompidos
 * nunca quebram o app.
 */
export function parseStoredSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;

  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (!isRecord(stored)) return DEFAULT_SETTINGS;

  const data = typeof stored.version === 'number' ? stored : migrateV1(stored);

  const patch: Record<string, Record<string, unknown>> = {};
  for (const group of SETTINGS_GROUPS) {
    const source = data[group];
    if (!isRecord(source)) continue;

    const valid: Record<string, unknown> = {};
    for (const [key, rule] of Object.entries(rulesOf(group))) {
      if (checkRule(source[key], rule) === null) valid[key] = source[key];
    }
    if (group === 'car' && isEngineType(source.engine)) valid.engine = source.engine;
    if (group === 'traffic') {
      for (const key of PEAK_TIME_KEYS) {
        if (storedTimeToMinutes(source[key]) !== null) valid[key] = source[key];
      }
    }
    if (group === 'comparison' && typeof source.roundTrip === 'boolean') {
      valid.roundTrip = source.roundTrip;
    }
    if (group === 'appBudget' && typeof source.enabled === 'boolean') {
      valid.enabled = source.enabled;
    }
    if (group === 'rideApps') {
      const apps = normalizarApps(source.apps);
      if (apps) valid.apps = apps;
    }
    patch[group] = valid;
  }

  const merged = mergeSettings(DEFAULT_SETTINGS, patch as SettingsPatch);
  return { ...merged, traffic: repairTraffic(merged.traffic) };
}
