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
  /**
   * Modos com mais viagens. Em empate, todos os empatados, do maior gasto para o menor (e
   * depois na ordem dos modos). Vazio sem viagens.
   */
  modosMaisUsados: TripMode[];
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
  porModo.sort(
    (a, b) => b.totalCentavos - a.totalCentavos || ordemDoModo(a.modo) - ordemDoModo(b.modo)
  );
  const maisViagens = Math.max(0, ...porModo.map((item) => item.viagens));

  return {
    mes,
    totalCentavos,
    viagens: doMes.length,
    mediaCentavos: doMes.length > 0 ? Math.round(totalCentavos / doMes.length) : null,
    economiaCentavos: doMes.reduce((total, viagem) => total + viagem.economiaEstimadaCentavos, 0),
    porModo,
    modosMaisUsados: porModo
      .filter((item) => item.viagens > 0 && item.viagens === maisViagens)
      .map((item) => item.modo),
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
 * Fechamento do mês no ritmo atual: gasto até hoje ÷ dias decorridos (contando hoje) × dias do
 * mês, arredondado ao centavo.
 */
export function projetarPeloRitmo(
  gastoCentavos: number,
  diasDecorridos: number,
  diasDoMes: number
): number {
  return Math.round((gastoCentavos / diasDecorridos) * diasDoMes);
}

/**
 * Projeção do gasto até o fim do mês pelo ritmo atual (`projetarPeloRitmo`). Só para o mês em
 * andamento, a partir do 5º dia e com alguma viagem.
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
  return projetarPeloRitmo(somarCustos(doMes), diasDecorridos, diasNoMes(mes));
}

export type PontoMensal = {
  mes: MesRef;
  totalCentavos: number;
  viagens: number;
  /** Mês em andamento: o total é só até hoje (não é uma queda em relação ao anterior). */
  parcial: boolean;
  /** No mês em andamento, quanto deve fechar no ritmo atual (ver `projecaoDoMes`). */
  projecaoCentavos: number | null;
};

/**
 * Gasto dos últimos `quantidade` meses terminando em `ultimoMes`, do mais antigo ao mais novo.
 * O mês de `hoje` vem marcado como parcial, com a projeção quando houver.
 */
export function serieMensal(
  viagens: readonly ViagemAnalisada[],
  ultimoMes: MesRef,
  hoje: Date,
  quantidade = 6
): PontoMensal[] {
  return Array.from({ length: quantidade }, (_item, index) => {
    const mes = somarMeses(ultimoMes, index - (quantidade - 1));
    const doMes = viagensDoMes(viagens, mes);
    return {
      mes,
      totalCentavos: somarCustos(doMes),
      viagens: doMes.length,
      parcial: estaNoMes(hoje, mes),
      projecaoCentavos: projecaoDoMes(viagens, mes, hoje),
    };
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

/** "a", "a e b", "a, b e c". */
function listarEmPortugues(itens: readonly string[]): string {
  if (itens.length <= 1) return itens[0] ?? '';
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/**
 * "Seu modo mais usado neste mês é o ônibus (12 viagens)." Em empate, cita todos:
 * "Seus modos mais usados em dezembro foram o carro por app e o carro próprio (2 viagens cada)."
 */
function fraseModosMaisUsados(resumo: ResumoMes, emAndamento: boolean): string | null {
  const modos = resumo.modosMaisUsados;
  if (modos.length === 0) return null;

  const viagens = resumo.porModo.find((item) => item.modo === modos[0])?.viagens ?? 0;
  const nomes = listarEmPortugues(modos.map((modo) => MODO_COM_ARTIGO[modo]));
  const quando = emAndamento ? 'neste mês' : `em ${nomeDoMes(resumo.mes)}`;

  if (modos.length === 1) {
    return `Seu modo mais usado ${quando} ${emAndamento ? 'é' : 'foi'} ${nomes} (${plural(viagens, 'viagem', 'viagens')}).`;
  }
  return `Seus modos mais usados ${quando} ${emAndamento ? 'são' : 'foram'} ${nomes} (${plural(viagens, 'viagem', 'viagens')} cada).`;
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

  const fraseModos = fraseModosMaisUsados(resumo, emAndamento);
  if (fraseModos) frases.push(fraseModos);

  if (resumo.economiaCentavos > 0) {
    frases.push(
      `Suas escolhas economizaram cerca de ${formatarCentavos(resumo.economiaCentavos)} em relação à opção mais cara de cada viagem.`
    );
  }

  return frases;
}
