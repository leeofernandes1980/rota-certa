/**
 * Calibração da tarifa dos apps de corrida com as cotações reais do usuário. Lógica pura.
 *
 * Por modo (carro por app e moto por app), em dois níveis:
 * - **Nível 1** (a partir de `MIN_COTACOES_NIVEL_1` cotações válidas): fator pessoal =
 *   mediana(valor ÷ estimativa com os ajustes atuais). Aplicado à bandeirada, ao R$/km e ao
 *   R$/min.
 * - **Nível 2** (regressão): valor = bandeirada + a·km + b·min, com os coeficientes ≥ 0
 *   (mínimos quadrados não negativos por subconjuntos ativos, ver src/lib/estatistica.ts),
 *   **só com as cotações fora dos horários de pico** (mesma regra semiaberta do comparador).
 *   O pico é tratado como tarifa dinâmica, não como tarifa: no pico o trânsito alonga a corrida
 *   e a dinâmica sobe junto, e a regressão jogaria a dinâmica no R$/min. Os critérios valem
 *   sobre as cotações fora do pico: pelo menos `MIN_COTACOES_NIVEL_2`, amplitude de distância
 *   de `AMPLITUDE_MINIMA_KM` e número de condição abaixo de `CONDICAO_MAXIMA`. Antes da
 *   regressão, os valores são normalizados pelo fator de cada app (`normalizarPorApp`).
 * - **Pico**: mediana(valor ÷ base) no pico sobre a de fora do pico (`DinamicaNoPico`).
 *
 * Exclusões: cotações sem o tempo de viagem (gravadas antes da versão 5 do banco) e as em que a
 * estimativa com os ajustes atuais cai na corrida mínima (não informam bandeirada, R$/km nem
 * R$/min). A corrida mínima e a espera nunca mudam.
 *
 * Robustez: ajusta, marca como outlier quem fica fora de ±`LIMITE_OUTLIER_MAD` MAD (escalonado
 * como desvio-padrão) dos resíduos **relativos** (valor ÷ previsto − 1) e reajusta uma vez sem
 * eles. No nível 1 o "resíduo" é a própria razão valor ÷ estimativa, avaliada dentro de cada
 * grupo (pico e fora do pico). Escolhemos o corte por MAD em vez de Huber/IRLS por ser simples
 * de explicar na tela ("cotação fora do padrão") e de conferir à mão.
 *
 * Validação: leave-one-out, no domínio do modelo (fora do pico no nível 2; todas no nível 1).
 * Cada cotação é prevista por um modelo ajustado sem ela (no mesmo nível do ajuste completo,
 * ou no nível 1 se sem ela não houver variedade); o erro absoluto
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
import { MIN_COTACOES_POR_FAIXA } from '@/lib/horarios-caros';
import type { RideAppRates, SettingsPatch, TrafficSettings } from '@/lib/settings';
import { isHorarioDePico } from '@/lib/transito';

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
  /** Cotada num horário de pico (mesma regra do comparador: início conta, fim não). */
  pico: boolean;
};

export type MotivoExclusao = 'sem-tempo' | 'tarifa-minima';

/** Cotações do modo prontas para o ajuste, e as que ficam de fora (com o motivo). */
export function pontosDoModo(
  quotes: readonly Quote[],
  modo: QuoteMode,
  tarifas: RideAppRates,
  transito: TrafficSettings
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
    validos.push({
      id: quote.id,
      app: quote.app,
      km,
      minutos,
      valor: quote.valorCentavos / 100,
      bruto,
      pico: isHorarioDePico(quote.horario, transito),
    });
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
  // Outliers procurados dentro de cada grupo (pico e fora do pico): a dinâmica do pico desloca
  // a razão do grupo inteiro, e um corte único marcaria o grupo menor como fora do padrão.
  const indices = [true, false].flatMap((pico) => {
    const doGrupo = pontos.flatMap((ponto, i) => (ponto.pico === pico ? [i] : []));
    const foraDoGrupo = indicesForaDoIntervalo(
      doGrupo.map((i) => razoes[i]),
      LIMITE_OUTLIER_MAD,
      PISO_DISPERSAO_RELATIVA
    );
    return foraDoGrupo.map((j) => doGrupo[j]);
  });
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

/**
 * Tira dos valores a diferença entre os apps: cada valor é dividido pelo fator do seu app, a
 * mediana de valor ÷ `referencia` no app sobre a de todas as corridas. Sem isso, se a 99 (mais
 * barata) tivesse mais corridas rápidas, a regressão leria o desconto dela como preço por
 * minuto. O resultado fica no nível de um app típico das suas corridas. Apps com menos de
 * `MIN_COTACOES_POR_FAIXA` cotações ficam com fator 1.
 */
export function normalizarPorApp(
  pontos: readonly PontoCalibracao[],
  referencia: (ponto: PontoCalibracao) => number
): PontoCalibracao[] {
  const razao = (ponto: PontoCalibracao) => ponto.valor / referencia(ponto);
  const geral = mediana(pontos.map(razao));
  if (geral === null || !(geral > 0)) return [...pontos];
  const fatores = new Map<AppDeCorridaId, number>();
  for (const app of APPS_DE_CORRIDA) {
    const razoes = pontos.filter((ponto) => ponto.app === app).map(razao);
    const doApp = mediana(razoes);
    if (razoes.length >= MIN_COTACOES_POR_FAIXA && doApp !== null) fatores.set(app, doApp / geral);
  }
  return pontos.map((ponto) => ({ ...ponto, valor: ponto.valor / (fatores.get(ponto.app) ?? 1) }));
}

/** Iterações de "regressão → fator de cada app → regressão" (a 2ª e a 3ª mudam pouco). */
const ITERACOES_POR_APP = 3;

/** Regressão com os valores no nível de um app típico (ver `normalizarPorApp`). */
function regressaoPorApp(pontos: readonly PontoCalibracao[]): {
  coeficientes: number[];
  normalizados: PontoCalibracao[];
} {
  let normalizados = normalizarPorApp(pontos, (ponto) => ponto.bruto);
  let coeficientes = regressao(normalizados);
  for (let i = 1; i < ITERACOES_POR_APP; i += 1) {
    const [b, a, c] = coeficientes;
    normalizados = normalizarPorApp(pontos, (ponto) => b + a * ponto.km + c * ponto.minutos);
    coeficientes = regressao(normalizados);
  }
  return { coeficientes, normalizados };
}

function ajustarNivel2(pontos: readonly PontoCalibracao[]): Ajuste | null {
  if (!variedadeDosDados(pontos).suficiente) return null;

  const { coeficientes: primeiro, normalizados } = regressaoPorApp(pontos);
  // Resíduo relativo (valor ÷ previsto − 1): a variação de preço é proporcional ao valor, e o
  // resíduo em R$ marcaria as corridas longas só por serem caras.
  const residuos = normalizados.map((ponto) => {
    const previsto = primeiro[0] + primeiro[1] * ponto.km + primeiro[2] * ponto.minutos;
    return previsto > 0 ? ponto.valor / previsto - 1 : Infinity;
  });
  const indices = indicesForaDoIntervalo(residuos, LIMITE_OUTLIER_MAD, PISO_DISPERSAO_RELATIVA);
  const restantes = semIndices(pontos, indices);
  // Sem os outliers, a variedade precisa continuar suficiente.
  if (!variedadeDosDados(restantes).suficiente) return null;

  const [bandeirada, porKm, porMinuto] = regressaoPorApp(restantes).coeficientes;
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
  /** Válidas e fora dos outliers (pico e fora do pico): a base do fator do nível 1. */
  usadas: number;
  /** Válidas fora dos horários de pico (antes de tirar os outliers): candidatas ao nível 2. */
  foraDoPico: number;
  /** Cotações que definem a tarifa base do nível 2 (fora do pico, sem outliers); `null` no nível 0 ou 1. */
  usadasNaBase: number | null;
  /** Ids das cotações tratadas como fora do padrão. */
  outliers: number[];
  /** 0 = cotações insuficientes. */
  nivel: 0 | 1 | 2;
  /** Variedade das cotações fora do pico (o critério do nível 2). */
  variedade: Variedade;
  modelo: ModeloTarifa | null;
  /** Quanto a tarifa real fica acima (+) ou abaixo (−) dos ajustes, em % (fator do nível 1, todas as cotações). */
  diferencaPercentual: number | null;
  /** Quanto as corridas no pico saem acima (+) da base; `null` sem cotações suficientes. */
  pico: DinamicaNoPico | null;
  /** MAPE dos ajustes atuais e do modelo (leave-one-out), em %, nas cotações avaliadas. */
  mapeAtual: number | null;
  mapeCalibrado: number | null;
  /** Em que cotações o MAPE foi medido: só fora do pico no nível 2 (o domínio da tarifa base). */
  avaliadas: 'todas' | 'fora-do-pico' | null;
  /** O modelo reduz o erro o bastante para sugerir atualizar os ajustes. */
  sugerir: boolean;
  /** Tarifas propostas (bandeirada, R$/km e R$/min arredondados aos centavos; mínima e espera iguais). */
  tarifasSugeridas: RideAppRates | null;
};

/**
 * Tarifa dinâmica observada no pico: mediana(valor ÷ previsão da base) das corridas no pico
 * dividida pela das corridas fora do pico, menos 1. A mesma estatística do "Quando sai mais
 * caro" (mediana da razão, mínimo de `MIN_COTACOES_POR_FAIXA` em cada grupo).
 */
export type DinamicaNoPico = {
  /** +18 = 18% acima da base. */
  percentual: number;
  cotacoesNoPico: number;
  cotacoesForaDoPico: number;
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

function dinamicaNoPico(
  pontos: readonly PontoCalibracao[],
  base: (ponto: PontoCalibracao) => number
): DinamicaNoPico | null {
  const razoes = (pico: boolean) =>
    pontos.filter((ponto) => ponto.pico === pico).map((ponto) => ponto.valor / base(ponto));
  const noPico = razoes(true);
  const fora = razoes(false);
  if (noPico.length < MIN_COTACOES_POR_FAIXA || fora.length < MIN_COTACOES_POR_FAIXA) return null;
  const medianaPico = mediana(noPico);
  const medianaFora = mediana(fora);
  if (medianaPico === null || medianaFora === null || medianaFora <= 0) return null;
  return {
    percentual: (medianaPico / medianaFora - 1) * 100,
    cotacoesNoPico: noPico.length,
    cotacoesForaDoPico: fora.length,
  };
}

/**
 * Calibra a tarifa de um modo com as cotações, os ajustes atuais e os horários de pico.
 *
 * O pico é tratado como tarifa dinâmica, não como tarifa: no pico o trânsito alonga a corrida
 * e a dinâmica sobe ao mesmo tempo, e uma regressão com essas cotações jogaria a dinâmica no
 * R$/min. Por isso o nível 2 usa só as cotações fora do pico (e os critérios de variedade valem
 * sobre elas); o nível 1, um fator médio sem separar componentes, usa todas.
 */
export function calibrarTarifa(
  quotes: readonly Quote[],
  modo: QuoteMode,
  tarifas: RideAppRates,
  transito: TrafficSettings
): ResultadoCalibracao {
  const { validos, excluidos } = pontosDoModo(quotes, modo, tarifas, transito);
  const foraDoPico = validos.filter((ponto) => !ponto.pico);
  const variedade = variedadeDosDados(foraDoPico);
  const base = {
    modo,
    totalCotacoes: validos.length + excluidos.length,
    semTempo: excluidos.filter((item) => item.motivo === 'sem-tempo').length,
    naTarifaMinima: excluidos.filter((item) => item.motivo === 'tarifa-minima').length,
    foraDoPico: foraDoPico.length,
    variedade,
  };

  if (validos.length < MIN_COTACOES_NIVEL_1) {
    return {
      ...base,
      usadas: validos.length,
      usadasNaBase: null,
      outliers: [],
      nivel: 0,
      modelo: null,
      diferencaPercentual: null,
      pico: null,
      mapeAtual: null,
      mapeCalibrado: null,
      avaliadas: null,
      sugerir: false,
      tarifasSugeridas: null,
    };
  }

  const nivel1 = ajustarNivel1(validos);
  if (!nivel1 || nivel1.modelo.nivel !== 1) throw new Error('Ajuste impossível com pontos válidos.');
  const fator = nivel1.modelo.fator;
  const nivel2 = ajustarNivel2(foraDoPico);

  // Outliers: fora do pico, os da regressão (no nível 2); no pico, os do fator (a regressão
  // não as vê). Sem nível 2, todos os do fator.
  const outliersDoFator = new Set(nivel1.outliers);
  const outliers = nivel2
    ? [
        ...nivel2.outliers,
        ...validos.filter((ponto) => ponto.pico && outliersDoFator.has(ponto.id)).map((ponto) => ponto.id),
      ]
    : nivel1.outliers;
  const foraDosOutliers = new Set(outliers);
  const limpos = validos.filter((ponto) => !foraDosOutliers.has(ponto.id));

  // Leave-one-out no domínio do modelo: fora do pico no nível 2, todas no nível 1.
  const avaliar = nivel2 ? foraDoPico : validos;
  const avaliacoes = avaliar.flatMap((ponto, i) => {
    if (foraDosOutliers.has(ponto.id)) return [];
    const semEla = ajustar(semIndices(avaliar, [i]), nivel2 ? 2 : 1);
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
  const modelo = nivel2 ? nivel2.modelo : nivel1.modelo;

  return {
    ...base,
    usadas: limpos.length,
    usadasNaBase: nivel2 ? foraDoPico.length - nivel2.outliers.length : null,
    outliers,
    nivel: nivel2 ? 2 : 1,
    modelo,
    diferencaPercentual: (fator - 1) * 100,
    // Base: a tarifa do nível 2; sem ela, os ajustes atuais (a razão fora do pico normaliza).
    pico: dinamicaNoPico(limpos, (ponto) =>
      nivel2 ? preverValor(nivel2.modelo, ponto, tarifas) : ponto.bruto
    ),
    mapeAtual,
    mapeCalibrado,
    avaliadas: nivel2 ? 'fora-do-pico' : 'todas',
    // Com erro atual zero não há o que melhorar.
    sugerir:
      mapeAtual !== null &&
      mapeCalibrado !== null &&
      mapeAtual > 0 &&
      mapeCalibrado <= mapeAtual * (1 - MELHORA_MINIMA_RELATIVA),
    tarifasSugeridas: aplicarModelo(tarifas, modelo),
  };
}

/** "No pico, suas corridas saem 18% acima da base (13 corridas)." */
export function fraseDoPico(pico: DinamicaNoPico): string {
  const x = Math.round(Math.abs(pico.percentual));
  const corridas = `(${pico.cotacoesNoPico} corridas)`;
  if (x === 0) return `No pico, suas corridas saem pelo mesmo preço da base ${corridas}.`;
  return `No pico, suas corridas saem ${x}% ${pico.percentual > 0 ? 'acima' : 'abaixo'} da base ${corridas}.`;
}

/** "Tarifa base (fora do pico, 11 corridas)". */
export function rotuloDaBase(resultado: ResultadoCalibracao): string | null {
  if (resultado.usadasNaBase === null) return null;
  return `Tarifa base (fora do pico, ${resultado.usadasNaBase} corridas)`;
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
    return 'Nível 2: bandeirada, preço por km e preço por minuto calculados pelas suas corridas fora do pico; o pico é tratado como tarifa dinâmica.';
  }
  const faltamForaDoPico = MIN_COTACOES_NIVEL_2 - resultado.foraDoPico;
  const motivo =
    faltamForaDoPico > 0
      ? `para o nível 2, ${faltamForaDoPico === 1 ? 'falta 1 cotação' : `faltam ${faltamForaDoPico} cotações`} fora dos horários de pico (mínimo de ${MIN_COTACOES_NIVEL_2})`
      : variedade.amplitudeKm < AMPLITUDE_MINIMA_KM
        ? `para o nível 2, as distâncias fora do pico precisam variar pelo menos ${AMPLITUDE_MINIMA_KM} km entre a mais curta e a mais longa`
        : 'para o nível 2, faltam corridas fora do pico mais variadas (curtas e longas, rápidas e lentas) para separar o preço por km do preço por minuto';
  return `Nível 1: um fator único sobre os seus ajustes; ${motivo}.`;
}

/**
 * Ids das cotações tratadas como fora do padrão pela calibração, nos dois modos (para marcar
 * na lista "Minhas cotações").
 */
export function outliersDasCotacoes(
  quotes: readonly Quote[],
  tarifasPorModo: Record<QuoteMode, RideAppRates>,
  transito: TrafficSettings
): Set<number> {
  return new Set(
    QUOTE_MODES.flatMap((modo) => calibrarTarifa(quotes, modo, tarifasPorModo[modo], transito).outliers)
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
  tarifas: RideAppRates,
  transito: TrafficSettings
): ComparativoApp[] {
  const { validos } = pontosDoModo(quotes, modo, tarifas, transito);
  const outliers = new Set(calibrarTarifa(quotes, modo, tarifas, transito).outliers);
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
