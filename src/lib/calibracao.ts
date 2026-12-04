/**
 * Calibração da tarifa dos apps de corrida com as cotações reais do usuário. Lógica pura.
 *
 * Por modo (carro por app e moto por app), em dois níveis:
 * - **Nível 1** (a partir de `MIN_COTACOES_NIVEL_1` cotações válidas): fator pessoal =
 *   mediana(valor ÷ estimativa com os ajustes atuais). Aplicado à bandeirada, ao R$/km e ao
 *   R$/min.
 * - **Nível 2** (regressão): valor = bandeirada + a·km + b·min, com os coeficientes ≥ 0
 *   (mínimos quadrados não negativos por subconjuntos ativos, ver src/lib/estatistica.ts). Só
 *   com dados variados: pelo menos `MIN_COTACOES_NIVEL_2` cotações, amplitude de distância de
 *   `AMPLITUDE_MINIMA_KM` e número de condição da matriz de projeto abaixo de
 *   `CONDICAO_MAXIMA` (sem isso, km e minutos andam juntos e não dá para separar os preços).
 *
 * Exclusões: cotações sem o tempo de viagem (gravadas antes da versão 5 do banco) e as em que a
 * estimativa com os ajustes atuais cai na corrida mínima (não informam bandeirada, R$/km nem
 * R$/min). A corrida mínima e a espera nunca mudam.
 *
 * Robustez: ajusta, marca como outlier quem fica fora de ±`LIMITE_OUTLIER_MAD` MAD (escalonado
 * como desvio-padrão) dos resíduos **relativos** (valor ÷ previsto − 1) e reajusta uma vez sem
 * eles. No nível 1 o "resíduo" é a própria razão valor ÷ estimativa. Escolhemos o corte por MAD em vez de Huber/IRLS por ser
 * simples de explicar na tela ("cotação fora do padrão") e de conferir à mão.
 *
 * Validação: leave-one-out. Cada cotação é prevista por um modelo ajustado sem ela (no mesmo
 * nível do ajuste completo, ou no nível 1 se sem ela não houver variedade); o erro absoluto
 * médio percentual (MAPE) desse modelo é comparado ao dos ajustes atuais. Os outliers do ajuste
 * completo ficam fora da média (um ×10 dominaria as duas). Só sugere atualizar se o erro cair
 * pelo menos `MELHORA_MINIMA_RELATIVA` (10% do erro atual).
 */

import { APPS, APPS_DE_CORRIDA, type AppDeCorridaId } from '@/lib/apps-de-corrida';
import { custoCorrida } from '@/lib/comparador';
import { QUOTE_MODES, type Quote, type QuoteMode } from '@/lib/cotacoes';
import {
  indicesForaDoIntervalo,
  media,
  mediana,
  minimosQuadradosNaoNegativos,
  numeroDeCondicao,
} from '@/lib/estatistica';
import type { RideAppRates, SettingsPatch } from '@/lib/settings';

// ---------------------------------------------------------------------------
// Critérios
// ---------------------------------------------------------------------------

/** Nível 1: a partir de 5 cotações válidas. */
export const MIN_COTACOES_NIVEL_1 = 5;
/** Nível 2: pelo menos 8 cotações válidas (3 parâmetros e folga para os outliers). */
export const MIN_COTACOES_NIVEL_2 = 8;
/** Nível 2: distância mais longa menos a mais curta, em km. */
export const AMPLITUDE_MINIMA_KM = 5;
/**
 * Nível 2: número de condição máximo da matriz [1, km, min] com colunas de norma 1. Com o
 * ritmo (min/km) quase fixo a condição passa de 80; com o trânsito variando, fica entre 10 e 20.
 */
export const CONDICAO_MAXIMA = 30;
/** Outlier: resíduo fora de ±3 MAD (escalonado como desvio-padrão). */
export const LIMITE_OUTLIER_MAD = 3;
/**
 * Piso da dispersão dos resíduos relativos (5%; o corte fica em pelo menos ±15%). Com dados muito
 * regulares o MAD vai a zero e qualquer diferença viraria outlier, inclusive a de um app que
 * cobra 10% menos que o outro: isso é preço, não erro de digitação.
 */
export const PISO_DISPERSAO_RELATIVA = 0.05;
/** Só sugere atualizar se o erro (MAPE) cair pelo menos 10% em relação ao atual. */
export const MELHORA_MINIMA_RELATIVA = 0.1;
/** Comparativo entre apps: pelo menos 5 cotações de cada. */
export const MIN_COTACOES_POR_APP = 5;

// ---------------------------------------------------------------------------
// Pontos
// ---------------------------------------------------------------------------

export type PontoCalibracao = {
  id: number;
  app: AppDeCorridaId;
  km: number;
  minutos: number;
  /** Valor visto no app, em R$. */
  valor: number;
  /** bandeirada + km + minutos com os ajustes atuais, sem a corrida mínima, em R$. */
  bruto: number;
};

export type MotivoExclusao = 'sem-tempo' | 'tarifa-minima';

/** Cotações do modo prontas para o ajuste, e as que ficam de fora (com o motivo). */
export function pontosDoModo(
  quotes: readonly Quote[],
  modo: QuoteMode,
  tarifas: RideAppRates
): { validos: PontoCalibracao[]; excluidos: { id: number; motivo: MotivoExclusao }[] } {
  const validos: PontoCalibracao[] = [];
  const excluidos: { id: number; motivo: MotivoExclusao }[] = [];

  for (const quote of quotes) {
    if (quote.modo !== modo) continue;
    if (quote.viagemS === null) {
      excluidos.push({ id: quote.id, motivo: 'sem-tempo' });
      continue;
    }
    const km = quote.distanciaM / 1000;
    const minutos = quote.viagemS / 60;
    const bruto = tarifas.baseFare + km * tarifas.perKm + minutos * tarifas.perMinute;
    if (bruto <= tarifas.minimumFare) {
      excluidos.push({ id: quote.id, motivo: 'tarifa-minima' });
      continue;
    }
    validos.push({ id: quote.id, app: quote.app, km, minutos, valor: quote.valorCentavos / 100, bruto });
  }
  return { validos, excluidos };
}

// ---------------------------------------------------------------------------
// Modelos
// ---------------------------------------------------------------------------

export type ModeloTarifa =
  | { nivel: 1; fator: number }
  | { nivel: 2; bandeirada: number; porKm: number; porMinuto: number };

type Ajuste = { modelo: ModeloTarifa; outliers: number[] };

/** Preço previsto pelo modelo, respeitando a corrida mínima dos ajustes. */
export function preverValor(modelo: ModeloTarifa, ponto: PontoCalibracao, tarifas: RideAppRates): number {
  const semMinima =
    modelo.nivel === 1
      ? modelo.fator * ponto.bruto
      : modelo.bandeirada + modelo.porKm * ponto.km + modelo.porMinuto * ponto.minutos;
  return Math.max(tarifas.minimumFare, semMinima);
}

/** Preço pelos ajustes atuais (a estimativa que o Rota Certa mostra hoje). */
export function preverAtual(ponto: PontoCalibracao, tarifas: RideAppRates): number {
  return custoCorrida(ponto.km, ponto.minutos, tarifas);
}

function semIndices<T>(lista: readonly T[], indices: readonly number[]): T[] {
  const fora = new Set(indices);
  return lista.filter((_, i) => !fora.has(i));
}

function ajustarNivel1(pontos: readonly PontoCalibracao[]): Ajuste | null {
  const razoes = pontos.map((ponto) => ponto.valor / ponto.bruto);
  const indices = indicesForaDoIntervalo(razoes, LIMITE_OUTLIER_MAD, PISO_DISPERSAO_RELATIVA);
  const fator = mediana(semIndices(razoes, indices));
  if (fator === null) return null;
  return { modelo: { nivel: 1, fator }, outliers: indices.map((i) => pontos[i].id) };
}

export type Variedade = { amplitudeKm: number; condicao: number; suficiente: boolean };

/** Se os dados permitem separar bandeirada, R$/km e R$/min. */
export function variedadeDosDados(pontos: readonly PontoCalibracao[]): Variedade {
  if (pontos.length === 0) return { amplitudeKm: 0, condicao: Infinity, suficiente: false };
  const kms = pontos.map((ponto) => ponto.km);
  const amplitudeKm = Math.max(...kms) - Math.min(...kms);
  const condicao = numeroDeCondicao(pontos.map((ponto) => [1, ponto.km, ponto.minutos]));
  return {
    amplitudeKm,
    condicao,
    suficiente:
      pontos.length >= MIN_COTACOES_NIVEL_2 &&
      amplitudeKm >= AMPLITUDE_MINIMA_KM &&
      condicao < CONDICAO_MAXIMA,
  };
}

function regressao(pontos: readonly PontoCalibracao[]): number[] {
  return minimosQuadradosNaoNegativos(
    pontos.map((ponto) => [1, ponto.km, ponto.minutos]),
    pontos.map((ponto) => ponto.valor)
  );
}

/** Arredonda para centavos, como os ajustes guardam. */
function emCentavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}

function ajustarNivel2(pontos: readonly PontoCalibracao[]): Ajuste | null {
  if (!variedadeDosDados(pontos).suficiente) return null;

  const primeiro = regressao(pontos);
  // Resíduo relativo (valor ÷ previsto − 1): a variação de preço é proporcional ao valor, e o
  // resíduo em R$ marcaria as corridas longas só por serem caras.
  const residuos = pontos.map((ponto) => {
    const previsto = primeiro[0] + primeiro[1] * ponto.km + primeiro[2] * ponto.minutos;
    return previsto > 0 ? ponto.valor / previsto - 1 : Infinity;
  });
  const indices = indicesForaDoIntervalo(residuos, LIMITE_OUTLIER_MAD, PISO_DISPERSAO_RELATIVA);
  const restantes = semIndices(pontos, indices);
  // Sem os outliers, a variedade precisa continuar suficiente.
  if (!variedadeDosDados(restantes).suficiente) return null;

  const [bandeirada, porKm, porMinuto] = regressao(restantes);
  // Os Ajustes exigem R$/km maior que zero.
  if (emCentavos(porKm) <= 0) return null;
  return {
    modelo: { nivel: 2, bandeirada, porKm, porMinuto },
    outliers: indices.map((i) => pontos[i].id),
  };
}

/** Ajusta no maior nível possível até `nivelMaximo` (o nível 1 não exige quantidade mínima). */
function ajustar(pontos: readonly PontoCalibracao[], nivelMaximo: 1 | 2): Ajuste | null {
  if (pontos.length === 0) return null;
  return (nivelMaximo === 2 ? ajustarNivel2(pontos) : null) ?? ajustarNivel1(pontos);
}

/** Erro absoluto médio percentual (%), ou `null` sem pontos. */
export function mape(previsoes: readonly { previsto: number; real: number }[]): number | null {
  return media(previsoes.map(({ previsto, real }) => (Math.abs(previsto - real) / real) * 100));
}

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------

export type ResultadoCalibracao = {
  modo: QuoteMode;
  /** Cotações do modo, válidas ou não. */
  totalCotacoes: number;
  semTempo: number;
  naTarifaMinima: number;
  /** Válidas e fora dos outliers: as que de fato definem o ajuste. */
  usadas: number;
  /** Ids das cotações tratadas como fora do padrão. */
  outliers: number[];
  /** 0 = cotações insuficientes. */
  nivel: 0 | 1 | 2;
  variedade: Variedade;
  modelo: ModeloTarifa | null;
  /** Quanto a tarifa real fica acima (+) ou abaixo (−) dos ajustes, em % (fator do nível 1). */
  diferencaPercentual: number | null;
  /** MAPE dos ajustes atuais e do modelo (leave-one-out), em %. */
  mapeAtual: number | null;
  mapeCalibrado: number | null;
  /** O modelo reduz o erro o bastante para sugerir atualizar os ajustes. */
  sugerir: boolean;
  /** Tarifas propostas (bandeirada, R$/km e R$/min em centavos; mínima e espera iguais). */
  tarifasSugeridas: RideAppRates | null;
};

/** Tarifas com o modelo aplicado: o nível 1 multiplica, o nível 2 substitui. */
export function aplicarModelo(tarifas: RideAppRates, modelo: ModeloTarifa): RideAppRates {
  const [baseFare, perKm, perMinute] =
    modelo.nivel === 1
      ? [tarifas.baseFare * modelo.fator, tarifas.perKm * modelo.fator, tarifas.perMinute * modelo.fator]
      : [modelo.bandeirada, modelo.porKm, modelo.porMinuto];
  return {
    ...tarifas,
    baseFare: emCentavos(baseFare),
    perKm: emCentavos(perKm),
    perMinute: emCentavos(perMinute),
  };
}

/** Calibra a tarifa de um modo com as cotações e os ajustes atuais. */
export function calibrarTarifa(
  quotes: readonly Quote[],
  modo: QuoteMode,
  tarifas: RideAppRates
): ResultadoCalibracao {
  const { validos, excluidos } = pontosDoModo(quotes, modo, tarifas);
  const variedade = variedadeDosDados(validos);
  const base = {
    modo,
    totalCotacoes: validos.length + excluidos.length,
    semTempo: excluidos.filter((item) => item.motivo === 'sem-tempo').length,
    naTarifaMinima: excluidos.filter((item) => item.motivo === 'tarifa-minima').length,
    variedade,
  };

  if (validos.length < MIN_COTACOES_NIVEL_1) {
    return {
      ...base,
      usadas: validos.length,
      outliers: [],
      nivel: 0,
      modelo: null,
      diferencaPercentual: null,
      mapeAtual: null,
      mapeCalibrado: null,
      sugerir: false,
      tarifasSugeridas: null,
    };
  }

  const completo = ajustar(validos, 2);
  const fator1 = ajustarNivel1(validos);
  if (!completo || !fator1 || fator1.modelo.nivel !== 1) throw new Error('Ajuste impossível com pontos válidos.');
  const nivel = completo.modelo.nivel;

  // Leave-one-out: cada cotação (fora os outliers) prevista sem ela no ajuste.
  const outliers = new Set(completo.outliers);
  const avaliacoes = validos.flatMap((ponto, i) => {
    if (outliers.has(ponto.id)) return [];
    const semEla = ajustar(semIndices(validos, [i]), nivel);
    if (!semEla) return [];
    return [
      {
        atual: { previsto: preverAtual(ponto, tarifas), real: ponto.valor },
        calibrado: { previsto: preverValor(semEla.modelo, ponto, tarifas), real: ponto.valor },
      },
    ];
  });
  const mapeAtual = mape(avaliacoes.map((item) => item.atual));
  const mapeCalibrado = mape(avaliacoes.map((item) => item.calibrado));

  return {
    ...base,
    usadas: validos.length - completo.outliers.length,
    outliers: completo.outliers,
    nivel,
    modelo: completo.modelo,
    diferencaPercentual: (fator1.modelo.fator - 1) * 100,
    mapeAtual,
    mapeCalibrado,
    // Com erro atual zero não há o que melhorar.
    sugerir:
      mapeAtual !== null &&
      mapeCalibrado !== null &&
      mapeAtual > 0 &&
      mapeCalibrado <= mapeAtual * (1 - MELHORA_MINIMA_RELATIVA),
    tarifasSugeridas: aplicarModelo(tarifas, completo.modelo),
  };
}

/** "10,7%": percentual com uma casa decimal. */
export function formatarPercentual(valor: number): string {
  return `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** Por que a calibração parou no nível alcançado (ou o que falta para o próximo). */
export function explicacaoDoNivel(resultado: ResultadoCalibracao): string {
  const { nivel, usadas, variedade } = resultado;
  if (nivel === 0) {
    const faltam = MIN_COTACOES_NIVEL_1 - usadas;
    return `Ainda não dá para calibrar: ${faltam === 1 ? 'falta 1 cotação' : `faltam ${faltam} cotações`} (mínimo de ${MIN_COTACOES_NIVEL_1}).`;
  }
  if (nivel === 2) {
    return 'Nível 2: bandeirada, preço por km e preço por minuto calculados pelas suas corridas.';
  }
  const motivo =
    usadas < MIN_COTACOES_NIVEL_2
      ? `faltam ${MIN_COTACOES_NIVEL_2 - usadas} para o nível 2 (mínimo de ${MIN_COTACOES_NIVEL_2})`
      : variedade.amplitudeKm < AMPLITUDE_MINIMA_KM
        ? `para o nível 2, as distâncias precisam variar pelo menos ${AMPLITUDE_MINIMA_KM} km entre a mais curta e a mais longa`
        : 'para o nível 2, faltam corridas mais variadas (curtas e longas, com e sem trânsito) para separar o preço por km do preço por minuto';
  return `Nível 1: um fator único sobre os seus ajustes; ${motivo}.`;
}

/**
 * Ids das cotações tratadas como fora do padrão pela calibração, nos dois modos (para marcar
 * na lista "Minhas cotações").
 */
export function outliersDasCotacoes(
  quotes: readonly Quote[],
  tarifasPorModo: Record<QuoteMode, RideAppRates>
): Set<number> {
  return new Set(
    QUOTE_MODES.flatMap((modo) => calibrarTarifa(quotes, modo, tarifasPorModo[modo]).outliers)
  );
}

/** "Pelas suas N corridas, a tarifa real fica X% acima dos seus ajustes." */
export function fraseDaCalibracao(resultado: ResultadoCalibracao): string | null {
  if (resultado.diferencaPercentual === null) return null;
  const x = Math.round(Math.abs(resultado.diferencaPercentual));
  const inicio = `Pelas suas ${resultado.usadas} corridas, a tarifa real`;
  if (x === 0) return `${inicio} bate com os seus ajustes.`;
  return `${inicio} fica ${x}% ${resultado.diferencaPercentual > 0 ? 'acima' : 'abaixo'} dos seus ajustes.`;
}

// ---------------------------------------------------------------------------
// Comparativo entre apps (informativo)
// ---------------------------------------------------------------------------

export type ComparativoApp = {
  app: AppDeCorridaId;
  referencia: AppDeCorridaId;
  /** Quanto o app saiu acima (+) ou abaixo (−) da referência, em média, em %. */
  diferencaPercentual: number;
  cotacoes: number;
  cotacoesReferencia: number;
};

/**
 * Cada app com pelo menos `MIN_COTACOES_POR_APP` cotações comparado com o primeiro deles na
 * ordem de `APPS_DE_CORRIDA` (o Uber, quando tem dados). Compara a média da razão valor ÷
 * estimativa com os ajustes atuais, que desconta a diferença de distância e de tempo das
 * corridas. Usa as mesmas cotações da calibração (sem outliers nem as da corrida mínima).
 */
export function comparativoPorApp(
  quotes: readonly Quote[],
  modo: QuoteMode,
  tarifas: RideAppRates
): ComparativoApp[] {
  const { validos } = pontosDoModo(quotes, modo, tarifas);
  const outliers = new Set(calibrarTarifa(quotes, modo, tarifas).outliers);
  const razoesPorApp = new Map<AppDeCorridaId, number[]>();
  for (const ponto of validos) {
    if (outliers.has(ponto.id)) continue;
    razoesPorApp.set(ponto.app, [...(razoesPorApp.get(ponto.app) ?? []), ponto.valor / ponto.bruto]);
  }

  const elegiveis = APPS_DE_CORRIDA.filter(
    (app) => (razoesPorApp.get(app)?.length ?? 0) >= MIN_COTACOES_POR_APP
  );
  if (elegiveis.length < 2) return [];
  const [referencia, ...outros] = elegiveis;
  const razoesReferencia = razoesPorApp.get(referencia) ?? [];
  const mediaReferencia = media(razoesReferencia) ?? 1;

  return outros.map((app) => {
    const razoes = razoesPorApp.get(app) ?? [];
    return {
      app,
      referencia,
      diferencaPercentual: ((media(razoes) ?? 1) / mediaReferencia - 1) * 100,
      cotacoes: razoes.length,
      cotacoesReferencia: razoesReferencia.length,
    };
  });
}

/** "Nas suas corridas, a 99 saiu em média 8% abaixo do Uber." */
export function fraseDoComparativo(item: ComparativoApp): string {
  const app = APPS[item.app];
  const referencia = APPS[item.referencia];
  const x = Math.round(Math.abs(item.diferencaPercentual));
  const sujeito = `Nas suas corridas, ${app.artigo} ${app.nome}`;
  const deReferencia = `${referencia.artigo === 'a' ? 'da' : 'do'} ${referencia.nome}`;
  if (x === 0) return `${sujeito} saiu em média pelo mesmo preço ${deReferencia}.`;
  return `${sujeito} saiu em média ${x}% ${item.diferencaPercentual > 0 ? 'acima' : 'abaixo'} ${deReferencia}.`;
}

// ---------------------------------------------------------------------------
// Desfazer
// ---------------------------------------------------------------------------

/** Chave no kv-store com as tarifas de antes da última atualização, por modo. */
export const CHAVE_TARIFAS_ANTERIORES = 'calibracao-tarifas-anteriores.v1';

export type TarifasCalibraveis = Pick<RideAppRates, 'baseFare' | 'perKm' | 'perMinute'>;
export type TarifasAnteriores = Partial<Record<QuoteMode, TarifasCalibraveis>>;

function isTarifasCalibraveis(value: unknown): value is TarifasCalibraveis {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (['baseFare', 'perKm', 'perMinute'] as const).every(
    (chave) => typeof v[chave] === 'number' && Number.isFinite(v[chave]) && (v[chave] as number) >= 0
  );
}

/** Lê o que foi guardado; ignora o que estiver corrompido. */
export function lerTarifasAnteriores(texto: string | null): TarifasAnteriores {
  if (!texto) return {};
  try {
    const dados: unknown = JSON.parse(texto);
    if (typeof dados !== 'object' || dados === null) return {};
    const resultado: TarifasAnteriores = {};
    for (const modo of ['app_carro', 'app_moto'] as const) {
      const valor = (dados as Record<string, unknown>)[modo];
      if (isTarifasCalibraveis(valor)) {
        resultado[modo] = { baseFare: valor.baseFare, perKm: valor.perKm, perMinute: valor.perMinute };
      }
    }
    return resultado;
  } catch {
    return {};
  }
}

export function guardarTarifasAnteriores(
  anteriores: TarifasAnteriores,
  modo: QuoteMode,
  tarifas: RideAppRates
): string {
  return JSON.stringify({
    ...anteriores,
    [modo]: { baseFare: tarifas.baseFare, perKm: tarifas.perKm, perMinute: tarifas.perMinute },
  });
}

export function semTarifasAnteriores(anteriores: TarifasAnteriores, modo: QuoteMode): string {
  const { [modo]: _removido, ...resto } = anteriores;
  return JSON.stringify(resto);
}

/** Grupo dos Ajustes de cada modo de cotação. */
export const GRUPO_DO_MODO = { app_carro: 'rideCar', app_moto: 'rideMoto' } as const satisfies Record<
  QuoteMode,
  'rideCar' | 'rideMoto'
>;

/** Alteração dos Ajustes que troca só bandeirada, R$/km e R$/min do modo. */
export function patchDasTarifas(modo: QuoteMode, tarifas: TarifasCalibraveis): SettingsPatch {
  const valores = { baseFare: tarifas.baseFare, perKm: tarifas.perKm, perMinute: tarifas.perMinute };
  return GRUPO_DO_MODO[modo] === 'rideCar' ? { rideCar: valores } : { rideMoto: valores };
}
