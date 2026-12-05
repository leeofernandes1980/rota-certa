/**
 * Orçamento mensal dos apps de corrida: quanto já foi gasto no mês com carro e moto por app,
 * quanto do orçamento isso representa, a projeção de fim de mês e o peso de uma corrida nova.
 * Lógica pura.
 *
 * - Dinheiro em centavos inteiros. O gasto de cada viagem é o valor pago, se informado; senão,
 *   a estimativa (`custoConsideradoCentavos`), e as duas partes são somadas à parte.
 * - O mês é o do calendário do aparelho (src/lib/calendar.ts), como no resto do histórico.
 * - Os limites (80% e 100%) são comparados em inteiros, sem arredondar: 79,9% ainda é normal.
 */

import { diasNoMes, estaNoMes, mesDe, type MesRef } from '@/lib/calendar';
import { formatarCentavos } from '@/lib/currency';
import { DIA_MINIMO_PROJECAO, projetarPeloRitmo, viagensDoMes, type ViagemAnalisada } from '@/lib/insights';
import type { AppBudgetSettings } from '@/lib/settings';
import type { TripMode } from '@/lib/trips';

/** Modos que entram no orçamento: as corridas pagas nos apps. */
export const MODOS_DO_ORCAMENTO: readonly TripMode[] = ['app_carro', 'app_moto'];

/** A partir deste percentual do orçamento, o cartão fica em alerta. */
export const PERCENTUAL_ALERTA = 80;
/** A partir deste percentual, o orçamento está excedido (100% = atingido). */
export const PERCENTUAL_EXCEDIDO = 100;
/**
 * Antes do 5º dia (`DIA_MINIMO_PROJECAO`), a projeção só aparece com este número de corridas
 * de app no mês: com poucas, o ritmo engana.
 */
export const MIN_VIAGENS_PROJECAO_ORCAMENTO = 3;

export type GastoDeApps = {
  totalCentavos: number;
  /** Parte do total com o valor pago informado. */
  pagoCentavos: number;
  /** Parte do total que é só estimativa (viagens sem o valor pago). */
  estimadoCentavos: number;
  viagens: number;
  viagensPagas: number;
  viagensEstimadas: number;
};

export function isModoDoOrcamento(modo: TripMode): boolean {
  return MODOS_DO_ORCAMENTO.includes(modo);
}

/** Gasto com carro e moto por app no mês, separado em pago e estimado. */
export function gastoDeAppsDoMes(viagens: readonly ViagemAnalisada[], mes: MesRef): GastoDeApps {
  const gasto: GastoDeApps = {
    totalCentavos: 0,
    pagoCentavos: 0,
    estimadoCentavos: 0,
    viagens: 0,
    viagensPagas: 0,
    viagensEstimadas: 0,
  };
  for (const viagem of viagensDoMes(viagens, mes)) {
    if (!isModoDoOrcamento(viagem.modo)) continue;
    gasto.viagens += 1;
    if (viagem.custoRealCentavos !== null) {
      gasto.pagoCentavos += viagem.custoRealCentavos;
      gasto.viagensPagas += 1;
    } else {
      gasto.estimadoCentavos += viagem.custoEstimadoCentavos;
      gasto.viagensEstimadas += 1;
    }
  }
  gasto.totalCentavos = gasto.pagoCentavos + gasto.estimadoCentavos;
  return gasto;
}

export type NivelDoOrcamento = 'normal' | 'alerta' | 'excedido';

/** Normal abaixo de 80%, alerta de 80% até antes de 100%, excedido a partir de 100%. */
export function nivelDoOrcamento(gastoCentavos: number, orcamentoCentavos: number): NivelDoOrcamento {
  if (gastoCentavos * 100 >= orcamentoCentavos * PERCENTUAL_EXCEDIDO) return 'excedido';
  if (gastoCentavos * 100 >= orcamentoCentavos * PERCENTUAL_ALERTA) return 'alerta';
  return 'normal';
}

/**
 * Percentual inteiro do orçamento, arredondado para baixo: 99,6% aparece como 99%, para nunca
 * mostrar "100%" com o orçamento ainda não atingido.
 */
export function percentualDoOrcamento(gastoCentavos: number, orcamentoCentavos: number): number {
  return Math.floor((gastoCentavos * 100) / orcamentoCentavos);
}

export type ProjecaoDoOrcamento =
  /** No ritmo atual o gasto passa do orçamento no `dia` do mês. */
  | { tipo: 'estoura'; dia: number; fechamentoCentavos: number }
  /** No ritmo atual o mês fecha em `fechamentoCentavos` (também quando já passou). */
  | { tipo: 'fecha'; fechamentoCentavos: number };

/**
 * Projeção do orçamento pelo ritmo do mês (gasto ÷ dias decorridos, contando hoje). Só no mês
 * em andamento, com alguma corrida de app e a partir do 5º dia **ou** com 3 corridas no mês.
 *
 * O dia em que passa do orçamento é o primeiro `d` com ritmo × d > orçamento. Se o gasto já
 * atingiu o orçamento, a projeção diz em quanto o mês fecha.
 */
export function projecaoDoOrcamento(
  gasto: GastoDeApps,
  orcamentoCentavos: number,
  mes: MesRef,
  hoje: Date
): ProjecaoDoOrcamento | null {
  if (!estaNoMes(hoje, mes) || gasto.viagens === 0) return null;
  const diasDecorridos = hoje.getDate();
  if (diasDecorridos < DIA_MINIMO_PROJECAO && gasto.viagens < MIN_VIAGENS_PROJECAO_ORCAMENTO) {
    return null;
  }

  const total = gasto.totalCentavos;
  const dias = diasNoMes(mes);
  const fechamentoCentavos = projetarPeloRitmo(total, diasDecorridos, dias);
  // Em inteiros: ritmo × dias > orçamento ⇔ total × dias > orçamento × dias decorridos.
  const estoura = total > 0 && total < orcamentoCentavos && total * dias > orcamentoCentavos * diasDecorridos;
  if (!estoura) return { tipo: 'fecha', fechamentoCentavos };

  const dia = Math.floor((orcamentoCentavos * diasDecorridos) / total) + 1;
  return { tipo: 'estoura', dia: Math.min(dia, dias), fechamentoCentavos };
}

export type ResumoDoOrcamento = {
  mes: MesRef;
  orcamentoCentavos: number;
  gasto: GastoDeApps;
  percentual: number;
  nivel: NivelDoOrcamento;
  /** Orçamento − gasto; negativo quando passou. */
  restanteCentavos: number;
  projecao: ProjecaoDoOrcamento | null;
};

/** Resumo do orçamento no mês de `hoje`; `null` com o orçamento desligado. */
export function resumirOrcamento(
  viagens: readonly ViagemAnalisada[],
  orcamento: AppBudgetSettings,
  hoje: Date
): ResumoDoOrcamento | null {
  if (!orcamento.enabled) return null;
  const mes = mesDe(hoje);
  const gasto = gastoDeAppsDoMes(viagens, mes);
  const orcamentoCentavos = orcamento.monthlyCentavos;
  return {
    mes,
    orcamentoCentavos,
    gasto,
    percentual: percentualDoOrcamento(gasto.totalCentavos, orcamentoCentavos),
    nivel: nivelDoOrcamento(gasto.totalCentavos, orcamentoCentavos),
    restanteCentavos: orcamentoCentavos - gasto.totalCentavos,
    projecao: projecaoDoOrcamento(gasto, orcamentoCentavos, mes, hoje),
  };
}

/**
 * Percentual do orçamento do mês depois de uma corrida de `corridaCentavos`; `null` com o
 * orçamento desligado.
 */
export function percentualComCorrida(
  gastoDoMesCentavos: number,
  corridaCentavos: number,
  orcamento: AppBudgetSettings
): number | null {
  if (!orcamento.enabled) return null;
  return percentualDoOrcamento(gastoDoMesCentavos + corridaCentavos, orcamento.monthlyCentavos);
}

// ---------------------------------------------------------------------------
// Frases
// ---------------------------------------------------------------------------

/** "No ritmo atual, você passa do orçamento no dia 23." / "…você fecha o mês em R$ 250,00." */
export function fraseDaProjecao(projecao: ProjecaoDoOrcamento): string {
  return projecao.tipo === 'estoura'
    ? `No ritmo atual, você passa do orçamento no dia ${projecao.dia}.`
    : `No ritmo atual, você fecha o mês em ${formatarCentavos(projecao.fechamentoCentavos)}.`;
}

/** "Faltam R$ 50,00." / "Você atingiu o orçamento." / "Passou R$ 12,30 do orçamento." */
export function fraseDoRestante(resumo: ResumoDoOrcamento): string {
  if (resumo.restanteCentavos > 0) return `Faltam ${formatarCentavos(resumo.restanteCentavos)}.`;
  if (resumo.restanteCentavos === 0) return 'Você atingiu o orçamento.';
  return `Passou ${formatarCentavos(-resumo.restanteCentavos)} do orçamento.`;
}

/** "Esta corrida leva você a 45% do orçamento do mês." */
export function fraseDaCorrida(percentual: number): string {
  return `Esta corrida leva você a ${percentual}% do orçamento do mês.`;
}
