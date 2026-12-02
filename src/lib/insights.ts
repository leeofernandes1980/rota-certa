/**
 * Análises do histórico de viagens: totais do mês, gasto por modo, comparação com o mês
 * anterior, projeção, série mensal e frases em português. Lógica pura.
 *
 * Valores em centavos inteiros. O custo de cada viagem é o pago, quando informado; senão, o
 * estimado (`custoConsideradoCentavos`).
 */

import {
  chaveDoDia,
  diasNoMes,
  estaNoMes,
  nomeDoMes,
  rotuloDoDia,
  somarMeses,
  type MesRef,
} from '@/lib/calendar';
import { formatarCentavos } from '@/lib/currency';
import { custoConsideradoCentavos, TRIP_MODES, type Trip, type TripMode } from '@/lib/trips';

/** Campos de uma viagem que as análises usam. */
export type ViagemAnalisada = Pick<
  Trip,
  'realizadaEm' | 'modo' | 'custoEstimadoCentavos' | 'custoRealCentavos' | 'economiaEstimadaCentavos'
>;

/** A projeção do mês só aparece a partir deste dia (antes disso, o ritmo engana). */
export const DIA_MINIMO_PROJECAO = 5;

export function viagensDoMes<T extends ViagemAnalisada>(viagens: readonly T[], mes: MesRef): T[] {
  return viagens.filter((viagem) => estaNoMes(new Date(viagem.realizadaEm), mes));
}

function somarCustos(viagens: readonly ViagemAnalisada[]): number {
  return viagens.reduce((total, viagem) => total + custoConsideradoCentavos(viagem), 0);
}

// ---------------------------------------------------------------------------
// Resumo do mês
// ---------------------------------------------------------------------------

export type GastoPorModo = {
  modo: TripMode;
  totalCentavos: number;
  /** Parte do gasto do mês, de 0 a 100. */
  percentual: number;
  viagens: number;
};

export type ResumoMes = {
  mes: MesRef;
  totalCentavos: number;
  viagens: number;
  /** Média por viagem, arredondada ao centavo; `null` sem viagens. */
  mediaCentavos: number | null;
  economiaCentavos: number;
  /** Só os modos usados, do maior gasto para o menor. */
  porModo: GastoPorModo[];
  /** Modo com mais viagens (empate: maior gasto; depois, a ordem dos modos). */
  modoMaisUsado: TripMode | null;
};

export function resumirMes(viagens: readonly ViagemAnalisada[], mes: MesRef): ResumoMes {
  const doMes = viagensDoMes(viagens, mes);
  const totalCentavos = somarCustos(doMes);

  const porModo = TRIP_MODES.map((modo) => {
    const doModo = doMes.filter((viagem) => viagem.modo === modo);
    const total = somarCustos(doModo);
    return {
      modo,
      totalCentavos: total,
      percentual: totalCentavos > 0 ? (total / totalCentavos) * 100 : 0,
      viagens: doModo.length,
    };
  }).filter((item) => item.viagens > 0);

  const ordemDoModo = (modo: TripMode) => TRIP_MODES.indexOf(modo);
  const maisUsado = [...porModo].sort(
    (a, b) =>
      b.viagens - a.viagens ||
      b.totalCentavos - a.totalCentavos ||
      ordemDoModo(a.modo) - ordemDoModo(b.modo)
  )[0];

  return {
    mes,
    totalCentavos,
    viagens: doMes.length,
    mediaCentavos: doMes.length > 0 ? Math.round(totalCentavos / doMes.length) : null,
    economiaCentavos: doMes.reduce((total, viagem) => total + viagem.economiaEstimadaCentavos, 0),
    porModo: porModo.sort(
      (a, b) => b.totalCentavos - a.totalCentavos || ordemDoModo(a.modo) - ordemDoModo(b.modo)
    ),
    modoMaisUsado: maisUsado?.modo ?? null,
  };
}

// ---------------------------------------------------------------------------
// Comparação com o mês anterior
// ---------------------------------------------------------------------------

/** Variação percentual de `anterior` para `atual`; `null` se não havia gasto antes. */
export function variacaoPercentual(atual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return ((atual - anterior) / anterior) * 100;
}

export type ComparacaoMensal = {
  mesAnterior: MesRef;
  atualCentavos: number;
  anteriorCentavos: number;
  /** Variação em %; `null` se o mês anterior (ou o mesmo período dele) não teve gastos. */
  variacao: number | null;
  /**
   * `true` no mês em andamento: compara só até o mesmo dia do mês anterior, para um mês pela
   * metade não parecer sempre mais barato que um mês inteiro.
   */
  parcial: boolean;
};

export function compararComMesAnterior(
  viagens: readonly ViagemAnalisada[],
  mes: MesRef,
  hoje: Date
): ComparacaoMensal {
  const mesAnterior = somarMeses(mes, -1);
  const parcial = estaNoMes(hoje, mes);
  // No mês em andamento: até hoje, e no anterior até o mesmo dia (ou o último, se ele for
  // mais curto, como fevereiro).
  const ateDia = parcial ? hoje.getDate() : 31;
  const ate = (viagem: ViagemAnalisada) => new Date(viagem.realizadaEm).getDate() <= ateDia;

  const atualCentavos = somarCustos(viagensDoMes(viagens, mes).filter(ate));
  const anteriorCentavos = somarCustos(viagensDoMes(viagens, mesAnterior).filter(ate));

  return {
    mesAnterior,
    atualCentavos,
    anteriorCentavos,
    variacao: variacaoPercentual(atualCentavos, anteriorCentavos),
    parcial,
  };
}

// ---------------------------------------------------------------------------
// Projeção e série
// ---------------------------------------------------------------------------

/**
 * Projeção do gasto até o fim do mês pelo ritmo atual: gasto até hoje ÷ dias decorridos ×
 * dias do mês. Só para o mês em andamento, a partir do 5º dia e com alguma viagem.
 */
export function projecaoDoMes(
  viagens: readonly ViagemAnalisada[],
  mes: MesRef,
  hoje: Date
): number | null {
  if (!estaNoMes(hoje, mes)) return null;
  const diasDecorridos = hoje.getDate();
  if (diasDecorridos < DIA_MINIMO_PROJECAO) return null;

  const doMes = viagensDoMes(viagens, mes);
  if (doMes.length === 0) return null;
  return Math.round((somarCustos(doMes) / diasDecorridos) * diasNoMes(mes));
}

export type PontoMensal = { mes: MesRef; totalCentavos: number; viagens: number };

/** Gasto dos últimos `quantidade` meses terminando em `ultimoMes`, do mais antigo ao mais novo. */
export function serieMensal(
  viagens: readonly ViagemAnalisada[],
  ultimoMes: MesRef,
  quantidade = 6
): PontoMensal[] {
  return Array.from({ length: quantidade }, (_item, index) => {
    const mes = somarMeses(ultimoMes, index - (quantidade - 1));
    const doMes = viagensDoMes(viagens, mes);
    return { mes, totalCentavos: somarCustos(doMes), viagens: doMes.length };
  });
}

// ---------------------------------------------------------------------------
// Lista por dia
// ---------------------------------------------------------------------------

export type GrupoDoDia<T> = {
  /** "2026-12-02" (dia local). */
  chave: string;
  /** "Hoje", "Ontem" ou "Segunda-feira, 30 de novembro". */
  rotulo: string;
  viagens: T[];
  totalCentavos: number;
};

/** Agrupa as viagens por dia local, do dia mais recente ao mais antigo (e dentro do dia, idem). */
export function agruparPorDia<T extends ViagemAnalisada>(
  viagens: readonly T[],
  hoje: Date
): GrupoDoDia<T>[] {
  const ordenadas = [...viagens].sort((a, b) => b.realizadaEm.localeCompare(a.realizadaEm));
  const grupos: GrupoDoDia<T>[] = [];

  for (const viagem of ordenadas) {
    const data = new Date(viagem.realizadaEm);
    const chave = chaveDoDia(data);
    let grupo = grupos.at(-1);
    if (!grupo || grupo.chave !== chave) {
      grupo = { chave, rotulo: rotuloDoDia(data, hoje), viagens: [], totalCentavos: 0 };
      grupos.push(grupo);
    }
    grupo.viagens.push(viagem);
    grupo.totalCentavos += custoConsideradoCentavos(viagem);
  }
  return grupos;
}

// ---------------------------------------------------------------------------
// Frases
// ---------------------------------------------------------------------------

const MODO_COM_ARTIGO: Record<TripMode, string> = {
  carro: 'o carro próprio',
  onibus: 'o ônibus',
  app_carro: 'o carro por app',
  app_moto: 'a moto por app',
};

function plural(quantidade: number, singular: string, pluralForm: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : pluralForm}`;
}

function fraseComparacao(comparacao: ComparacaoMensal): string | null {
  const nome = nomeDoMes(comparacao.mesAnterior);
  const referencia = comparacao.parcial ? `no mesmo período de ${nome}` : `em ${nome}`;
  const inicio = comparacao.parcial ? 'Até agora, você gastou' : 'Você gastou';

  if (comparacao.variacao === null) {
    return comparacao.atualCentavos > 0
      ? `Sem gastos registrados ${referencia} para comparar.`
      : null;
  }

  const percentual = Math.round(Math.abs(comparacao.variacao));
  if (percentual === 0) return `${inicio} o mesmo que ${referencia}.`;
  return `${inicio} ${percentual}% ${comparacao.variacao < 0 ? 'menos' : 'mais'} que ${referencia}.`;
}

/**
 * Frases de insight do mês, na ordem em que aparecem: comparação com o mês anterior,
 * projeção, modo mais usado e economia. Sem viagens no mês, não há frases.
 */
export function frasesDeInsight(
  viagens: readonly ViagemAnalisada[],
  mes: MesRef,
  hoje: Date
): string[] {
  const resumo = resumirMes(viagens, mes);
  if (resumo.viagens === 0) return [];

  const frases: string[] = [];
  const emAndamento = estaNoMes(hoje, mes);

  const comparacao = fraseComparacao(compararComMesAnterior(viagens, mes, hoje));
  if (comparacao) frases.push(comparacao);

  const projecao = projecaoDoMes(viagens, mes, hoje);
  if (projecao !== null) {
    frases.push(`No ritmo atual, o mês deve fechar em ${formatarCentavos(projecao)}.`);
  }

  if (resumo.modoMaisUsado) {
    const quantidade = resumo.porModo.find((item) => item.modo === resumo.modoMaisUsado)?.viagens ?? 0;
    frases.push(
      `Seu modo mais usado ${emAndamento ? 'neste mês é' : `em ${nomeDoMes(mes)} foi`} ${MODO_COM_ARTIGO[resumo.modoMaisUsado]} (${plural(quantidade, 'viagem', 'viagens')}).`
    );
  }

  if (resumo.economiaCentavos > 0) {
    frases.push(
      `Suas escolhas economizaram cerca de ${formatarCentavos(resumo.economiaCentavos)} em relação à opção mais cara de cada viagem.`
    );
  }

  return frases;
}
