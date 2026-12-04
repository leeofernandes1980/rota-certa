/**
 * Comparação de custo e tempo entre carro próprio, ônibus, carro por app e moto por app,
 * a partir da rota de carro (distância e duração sem trânsito) e dos ajustes do usuário.
 * Lógica pura.
 *
 * Premissas (estimativas ajustáveis, documentadas também no PROJETO.md):
 * - Trânsito: a duração sem trânsito é multiplicada pelo fator do horário e do sentido da viagem
 *   (pico, contrafluxo ou fora do pico; veja src/lib/transito.ts).
 * - Ônibus: sem dados de linhas, o trajeto leva 1,5× o tempo do carro com trânsito, por causa
 *   das paradas (`FATOR_PARADAS_ONIBUS`), mais a caminhada e a espera no ponto. A espera é
 *   metade do intervalo entre ônibus (`FRACAO_ESPERA_ONIBUS`). Custa uma tarifa.
 * - Moto por app: sofre só 40% do atraso do trânsito, por passar entre os carros
 *   (`ATRASO_TRANSITO_MOTO`).
 * - Apps: o preço é uma estimativa (bandeirada + km + minuto, com corrida mínima) e aparece
 *   como faixa de −10% a +25% pela tarifa dinâmica (`FAIXA_APP`), sem ficar abaixo da corrida
 *   mínima.
 * - Ida e volta: a volta custa o mesmo que a ida.
 * - Dividir a corrida: o custo do carro próprio e do carro por app é dividido entre as pessoas;
 *   no ônibus cada um paga a sua tarifa e, na moto por app (um passageiro por moto), a sua
 *   corrida.
 */

import { centavos, formatarReais } from '@/lib/currency';
import type { Trajeto } from '@/lib/geo';
import { isElectric, type CarSettings, type RideAppRates, type Settings } from '@/lib/settings';
import { fatorDaSituacao, situacaoDoPico } from '@/lib/transito';

// ---------------------------------------------------------------------------
// Premissas
// ---------------------------------------------------------------------------

/** O ônibus leva 1,5× o tempo do carro com trânsito, por causa das paradas. */
export const FATOR_PARADAS_ONIBUS = 1.5;

/**
 * Quem chega ao ponto sem olhar o horário espera, em média, metade do intervalo entre ônibus
 * (modelo clássico de chegada aleatória, com ônibus a intervalos regulares).
 */
export const FRACAO_ESPERA_ONIBUS = 0.5;

/** A moto sofre só esta fração do atraso causado pelo trânsito (40%). */
export const ATRASO_TRANSITO_MOTO = 0.4;

/** Variação da tarifa dinâmica dos apps em torno da estimativa: de −10% a +25%. */
export const FAIXA_APP = { abaixo: 0.1, acima: 0.25 } as const;

export const OBSERVACAO_ONIBUS =
  'Estimativa: sem dados de linhas; com baldeação pode haver outra tarifa.';
export const OBSERVACAO_APP = 'Faixa de preço pela tarifa dinâmica (−10% a +25%).';
/** O custo do carro próprio é parcial: só o que varia com a viagem. */
export const AVISO_CUSTO_CARRO =
  'Considera só combustível/energia e estacionamento; não inclui IPVA, seguro, manutenção e depreciação.';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export const MODOS = ['carro', 'onibus', 'app', 'moto'] as const;
export type Modo = (typeof MODOS)[number];

export const MODO_LABELS: Record<Modo, string> = {
  carro: 'Carro próprio',
  onibus: 'Ônibus',
  app: 'Carro por app',
  moto: 'Moto por app',
};

export type Selo = 'mais-barato' | 'mais-rapido' | 'melhor-equilibrio';

export const SELO_LABELS: Record<Selo, string> = {
  'mais-barato': 'Mais barato',
  'mais-rapido': 'Mais rápido',
  'melhor-equilibrio': 'Melhor equilíbrio',
};

export type EntradaComparacao = {
  distanciaMetros: number;
  /** Duração de carro sem trânsito (do serviço de rotas), em segundos. */
  duracaoBaseSegundos: number;
  /** Horário de partida, em minutos desde a meia-noite. */
  partidaMinutos: number;
  ajustes: Settings;
  /**
   * Origem e destino, para saber o sentido da viagem no pico. Sem eles (ou fora das cidades
   * configuradas), o pico usa o fator cheio.
   */
  trajeto?: Trajeto | null;
};

export type OpcaoTransporte = {
  modo: Modo;
  /** Custo estimado da viagem (valor central), em R$. É o usado na classificação. */
  custo: number;
  /** Faixa de custo: igual a `custo` no carro e no ônibus; nos apps, a tarifa dinâmica. */
  custoMinimo: number;
  custoMaximo: number;
  /** Tempo porta a porta estimado, em segundos. */
  tempoSegundos: number;
  observacao: string | null;
};

export type OpcaoClassificada<T extends OpcaoTransporte = OpcaoTransporte> = T & {
  /** 0 = melhor possível; quanto menor, melhor o equilíbrio para a preferência dada. */
  pontuacao: number;
  selos: Selo[];
};

// ---------------------------------------------------------------------------
// Cada modo
// ---------------------------------------------------------------------------

/** Combustível (ou energia, no elétrico) + estacionamento. */
export function custoCarro(km: number, carro: CarSettings): number {
  const energia = isElectric(carro.engine)
    ? (km / carro.electricConsumption) * carro.electricityPrice
    : (km / carro.fuelConsumption) * carro.fuelPrice;
  return energia + carro.parkingPerTrip;
}

/** Preço estimado de corrida: bandeirada + km + minutos, respeitando a corrida mínima. */
export function custoCorrida(km: number, minutosViagem: number, tarifas: RideAppRates): number {
  return Math.max(
    tarifas.minimumFare,
    tarifas.baseFare + km * tarifas.perKm + minutosViagem * tarifas.perMinute
  );
}

/** Duração da viagem de moto: só 40% do atraso do trânsito. */
export function duracaoMoto(duracaoBaseSegundos: number, fator: number): number {
  return duracaoBaseSegundos * (1 + (fator - 1) * ATRASO_TRANSITO_MOTO);
}

/** Espera média no ponto, em minutos, para ônibus que passam a cada `intervaloMinutos`. */
export function esperaOnibus(intervaloMinutos: number): number {
  return intervaloMinutos * FRACAO_ESPERA_ONIBUS;
}

function opcaoApp(
  modo: 'app' | 'moto',
  km: number,
  viagemSegundos: number,
  tarifas: RideAppRates
): OpcaoTransporte {
  const custo = custoCorrida(km, viagemSegundos / 60, tarifas);
  return {
    modo,
    custo,
    // A tarifa dinâmica não leva o preço abaixo da corrida mínima.
    custoMinimo: Math.max(tarifas.minimumFare, custo * (1 - FAIXA_APP.abaixo)),
    custoMaximo: custo * (1 + FAIXA_APP.acima),
    tempoSegundos: tarifas.waitMinutes * 60 + viagemSegundos,
    observacao: OBSERVACAO_APP,
  };
}

/** Custo e tempo de cada modo, na ordem de `MODOS`. */
export function calcularOpcoes(entrada: EntradaComparacao): OpcaoTransporte[] {
  const { distanciaMetros, duracaoBaseSegundos, partidaMinutos, ajustes, trajeto } = entrada;
  const km = distanciaMetros / 1000;
  const situacao = situacaoDoPico(partidaMinutos, trajeto ?? null, ajustes.traffic);
  const fator = fatorDaSituacao(situacao, ajustes.traffic);
  const carroComTransito = duracaoBaseSegundos * fator;

  const custoDoCarro = custoCarro(km, ajustes.car);
  const carro: OpcaoTransporte = {
    modo: 'carro',
    custo: custoDoCarro,
    custoMinimo: custoDoCarro,
    custoMaximo: custoDoCarro,
    tempoSegundos: carroComTransito + ajustes.car.parkingWalkMinutes * 60,
    observacao:
      ajustes.car.parkingPerTrip > 0
        ? `Inclui ${formatarReais(ajustes.car.parkingPerTrip)} de estacionamento. ${AVISO_CUSTO_CARRO}`
        : AVISO_CUSTO_CARRO,
  };

  const onibus: OpcaoTransporte = {
    modo: 'onibus',
    custo: ajustes.bus.fare,
    custoMinimo: ajustes.bus.fare,
    custoMaximo: ajustes.bus.fare,
    tempoSegundos:
      (ajustes.bus.walkMinutes + esperaOnibus(ajustes.bus.intervalMinutes)) * 60 +
      carroComTransito * FATOR_PARADAS_ONIBUS,
    observacao: OBSERVACAO_ONIBUS,
  };

  const app = opcaoApp('app', km, carroComTransito, ajustes.rideCar);
  const moto = opcaoApp('moto', km, duracaoMoto(duracaoBaseSegundos, fator), ajustes.rideMoto);

  return [carro, onibus, app, moto];
}

// ---------------------------------------------------------------------------
// Dividir a corrida
// ---------------------------------------------------------------------------

/** Opções do seletor "Dividir com": de 1 (sozinho) a 4 pessoas. */
export const PESSOAS_OPCOES = [1, 2, 3, 4] as const;
export const MAX_PESSOAS = PESSOAS_OPCOES[PESSOAS_OPCOES.length - 1];

/**
 * Modos em que o custo é da viagem inteira e pode ser dividido. A moto leva um passageiro só:
 * cada pessoa pega a sua, como no ônibus.
 */
const MODOS_DIVISIVEIS: readonly Modo[] = ['carro', 'app'];

export type CustoTotal = Pick<OpcaoTransporte, 'custo' | 'custoMinimo' | 'custoMaximo'>;

export type OpcaoDividida = OpcaoTransporte & {
  /** Custo da viagem inteira, antes de dividir; `null` se nada foi dividido. */
  total: CustoTotal | null;
};

/** Número de pessoas válido: inteiro de 1 a `MAX_PESSOAS` (inválido vale 1). */
export function normalizarPessoas(pessoas: number): number {
  if (!Number.isFinite(pessoas)) return 1;
  return Math.min(MAX_PESSOAS, Math.max(1, Math.floor(pessoas)));
}

/**
 * Custos por pessoa. O carro próprio e o carro por app são divididos entre as pessoas (o total
 * fica em `total`); no ônibus e na moto por app cada um paga o seu, então nada muda.
 */
export function dividirOpcoes(opcoes: readonly OpcaoTransporte[], pessoas: number): OpcaoDividida[] {
  const n = normalizarPessoas(pessoas);
  return opcoes.map((opcao) => {
    if (n === 1 || !MODOS_DIVISIVEIS.includes(opcao.modo)) return { ...opcao, total: null };
    return {
      ...opcao,
      custo: opcao.custo / n,
      custoMinimo: opcao.custoMinimo / n,
      custoMaximo: opcao.custoMaximo / n,
      total: { custo: opcao.custo, custoMinimo: opcao.custoMinimo, custoMaximo: opcao.custoMaximo },
    };
  });
}

// ---------------------------------------------------------------------------
// Classificação
// ---------------------------------------------------------------------------

/** Tolerância para considerar duas pontuações iguais. */
const EMPATE = 1e-9;

/** Tempo em minutos inteiros, a unidade que o usuário vê. */
function minutosExibidos(segundos: number): number {
  return Math.round(segundos / 60);
}

function normalizar(valor: number, minimo: number, maximo: number): number {
  return maximo > minimo ? (valor - minimo) / (maximo - minimo) : 0;
}

/**
 * Marca "Mais barato", "Mais rápido" e "Melhor equilíbrio" e ordena do melhor equilíbrio
 * para o pior.
 *
 * - Custo e tempo são comparados como o usuário vê: em centavos e em minutos inteiros. Em
 *   empate, todos os empatados recebem o selo.
 * - Equilíbrio: custo e tempo normalizados de 0 (melhor) a 1 (pior) e combinados pela
 *   preferência: `(1 − preferência) × custo + preferência × tempo`. Com preferência 0 o
 *   melhor equilíbrio é o mais barato; com 1, o mais rápido.
 * - Desempate da ordem: menor custo, menor tempo e a ordem de `MODOS`.
 */
export function classificarOpcoes<T extends OpcaoTransporte>(
  opcoes: readonly T[],
  preferencia: number
): OpcaoClassificada<T>[] {
  if (opcoes.length === 0) return [];

  const peso = Math.min(1, Math.max(0, Number.isFinite(preferencia) ? preferencia : 0.5));
  const custos = opcoes.map((opcao) => centavos(opcao.custo));
  const tempos = opcoes.map((opcao) => minutosExibidos(opcao.tempoSegundos));
  const [menorCusto, maiorCusto] = [Math.min(...custos), Math.max(...custos)];
  const [menorTempo, maiorTempo] = [Math.min(...tempos), Math.max(...tempos)];

  const pontuacoes = opcoes.map(
    (_opcao, index) =>
      (1 - peso) * normalizar(custos[index], menorCusto, maiorCusto) +
      peso * normalizar(tempos[index], menorTempo, maiorTempo)
  );
  const melhorPontuacao = Math.min(...pontuacoes);

  const classificadas = opcoes.map((opcao, index): OpcaoClassificada<T> => {
    const selos: Selo[] = [];
    if (custos[index] === menorCusto) selos.push('mais-barato');
    if (tempos[index] === menorTempo) selos.push('mais-rapido');
    if (pontuacoes[index] - melhorPontuacao < EMPATE) selos.push('melhor-equilibrio');
    return { ...opcao, pontuacao: pontuacoes[index], selos };
  });

  return classificadas.sort(
    (a, b) =>
      a.pontuacao - b.pontuacao ||
      centavos(a.custo) - centavos(b.custo) ||
      minutosExibidos(a.tempoSegundos) - minutosExibidos(b.tempoSegundos) ||
      MODOS.indexOf(a.modo) - MODOS.indexOf(b.modo)
  );
}

/** Calcula e classifica todas as opções com a preferência salva nos ajustes. */
export function compararModos(entrada: EntradaComparacao): OpcaoClassificada[] {
  return classificarOpcoes(calcularOpcoes(entrada), entrada.ajustes.comparison.preference);
}

// ---------------------------------------------------------------------------
// Projeção mensal
// ---------------------------------------------------------------------------

export type ParametrosMes = {
  /** Conta a volta com o mesmo custo da ida. */
  idaEVolta: boolean;
  diasPorMes: number;
};

export type ProjecaoMensal = {
  modo: Modo;
  custo: number;
  custoMinimo: number;
  custoMaximo: number;
};

/** Custo por mês de cada modo: custo da viagem × (2 se ida e volta) × dias por mês. */
export function projetarMes(
  opcoes: readonly OpcaoTransporte[],
  { idaEVolta, diasPorMes }: ParametrosMes
): ProjecaoMensal[] {
  const viagensPorMes = (idaEVolta ? 2 : 1) * Math.max(0, diasPorMes);
  return opcoes.map((opcao) => ({
    modo: opcao.modo,
    custo: opcao.custo * viagensPorMes,
    custoMinimo: opcao.custoMinimo * viagensPorMes,
    custoMaximo: opcao.custoMaximo * viagensPorMes,
  }));
}

export type EconomiaMensal = {
  /** Modo mais barato no mês, pelo valor central (o primeiro, em empate). */
  modo: Modo;
  /** Modo mais caro no mês, pelo valor central (o primeiro, em empate): base da comparação. */
  comparadoA: Modo;
  /**
   * Economia por mês, em R$, considerando as faixas dos apps: do pior caso (mais caro no
   * mínimo, mais barato no máximo) ao melhor. Iguais quando nenhum dos dois tem faixa. O
   * mínimo pode ser zero ou negativo quando as faixas de dois apps se sobrepõem.
   */
  valorMinimo: number;
  valorMaximo: number;
};

/** Quanto o modo mais barato economiza por mês em relação ao mais caro, ou `null` se nada. */
export function economiaMensal(projecao: readonly ProjecaoMensal[]): EconomiaMensal | null {
  if (projecao.length < 2) return null;

  let maisBarato = projecao[0];
  let maisCaro = projecao[0];
  for (const item of projecao) {
    if (centavos(item.custo) < centavos(maisBarato.custo)) maisBarato = item;
    if (centavos(item.custo) > centavos(maisCaro.custo)) maisCaro = item;
  }

  if (centavos(maisCaro.custo - maisBarato.custo) <= 0) return null;
  return {
    modo: maisBarato.modo,
    comparadoA: maisCaro.modo,
    valorMinimo: maisCaro.custoMinimo - maisBarato.custoMaximo,
    valorMaximo: maisCaro.custoMaximo - maisBarato.custoMinimo,
  };
}

const INDO_DE: Record<Modo, string> = {
  carro: 'Indo de carro próprio',
  onibus: 'Indo de ônibus',
  app: 'Indo de carro por app',
  moto: 'Indo de moto por app',
};

const EM_RELACAO_A: Record<Modo, string> = {
  carro: 'ao carro próprio',
  onibus: 'ao ônibus',
  app: 'ao carro por app',
  moto: 'à moto por app',
};

/**
 * Frase da economia com os mesmos valores que a tela mostra:
 * - sem faixa: "Indo de ônibus você economiza R$ 220,00 por mês em relação ao carro próprio."
 * - com faixa: "… economiza entre R$ 877,04 e R$ 1.249,26 por mês em relação ao carro por app."
 * - faixas que se sobrepõem (mínimo ≤ 0): "… pode economizar até R$ 11,50 por mês em relação …"
 */
export function fraseEconomia(economia: EconomiaMensal): string {
  const inicio = INDO_DE[economia.modo];
  const fim = `por mês em relação ${EM_RELACAO_A[economia.comparadoA]}.`;
  const minimo = centavos(economia.valorMinimo);
  const maximo = centavos(economia.valorMaximo);

  if (minimo === maximo) return `${inicio} você economiza ${formatarReais(economia.valorMaximo)} ${fim}`;
  if (minimo <= 0) {
    return `${inicio} você pode economizar até ${formatarReais(economia.valorMaximo)} ${fim}`;
  }
  return `${inicio} você economiza entre ${formatarReais(economia.valorMinimo)} e ${formatarReais(economia.valorMaximo)} ${fim}`;
}
