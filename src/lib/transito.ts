/**
 * Trânsito estimado por horário e sentido da viagem. Lógica pura.
 *
 * O pico tem sentido: nas cidades configuradas (src/constants/cidades.ts), o congestionamento é
 * maior em direção ao centro de manhã e se afastando dele à tarde. Quem vai no sentido contrário
 * (contrafluxo) pega um fator menor. Sem sentido definido — viagem transversal, cidade sem
 * configuração ou coordenadas desconhecidas — vale o fator de pico cheio, a estimativa
 * conservadora.
 */

import {
  CIDADES,
  type Cidade,
  type PeriodoDoPico,
  type SentidoViagem,
} from '@/constants/cidades';
import type { Coordinates } from '@/lib/address';
import { distanciaEmMetros, type Trajeto } from '@/lib/geo';
import { MINUTES_PER_DAY, storedTimeToMinutes, type TrafficSettings } from '@/lib/settings';

// ---------------------------------------------------------------------------
// Premissas
// ---------------------------------------------------------------------------

/**
 * A viagem só tem sentido se o destino ficar bem mais perto (ou mais longe) do centro que a
 * origem: pelo menos esta diferença, em metros...
 */
export const DIFERENCA_MINIMA_METROS = 500;

/** ...e pelo menos esta fração da distância em linha reta entre a origem e o destino. */
export const DIFERENCA_MINIMA_RELATIVA = 0.25;

// ---------------------------------------------------------------------------
// Horário
// ---------------------------------------------------------------------------

/** Minutos desde a meia-noite de uma data (no fuso do aparelho). */
export function minutosDoDia(data: Date): number {
  return data.getHours() * 60 + data.getMinutes();
}

function normalizarMinutos(minutos: number): number {
  return ((Math.floor(minutos) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** Em que pico o horário está, ou `null`. O início do pico conta como pico; o fim, não. */
export function periodoDoPico(minutos: number, transito: TrafficSettings): PeriodoDoPico | null {
  const horario = normalizarMinutos(minutos);
  const contem = (inicio: string, fim: string) => {
    const start = storedTimeToMinutes(inicio);
    const end = storedTimeToMinutes(fim);
    return start !== null && end !== null && horario >= start && horario < end;
  };

  if (contem(transito.morningPeakStart, transito.morningPeakEnd)) return 'manha';
  if (contem(transito.eveningPeakStart, transito.eveningPeakEnd)) return 'tarde';
  return null;
}

/** Se o horário está num pico, em qualquer sentido. */
export function isHorarioDePico(minutos: number, transito: TrafficSettings): boolean {
  return periodoDoPico(minutos, transito) !== null;
}

// ---------------------------------------------------------------------------
// Cidade e sentido
// ---------------------------------------------------------------------------

/** A cidade configurada em que a viagem começa e termina, ou `null`. */
export function cidadeDaViagem(
  trajeto: Trajeto | null,
  cidades: readonly Cidade[] = CIDADES
): Cidade | null {
  if (!trajeto) return null;
  return (
    cidades.find(
      ({ centro, raioMetros }) =>
        distanciaEmMetros(trajeto.origem, centro) <= raioMetros &&
        distanciaEmMetros(trajeto.destino, centro) <= raioMetros
    ) ?? null
  );
}

/**
 * Se a viagem vai em direção ao centro ou se afasta dele, pela diferença entre as distâncias da
 * origem e do destino ao centro. Diferença pequena (viagem quase transversal): `null`.
 */
export function sentidoDaViagem(trajeto: Trajeto, centro: Coordinates): SentidoViagem | null {
  const diferenca =
    distanciaEmMetros(trajeto.origem, centro) - distanciaEmMetros(trajeto.destino, centro);
  const minima = Math.max(
    DIFERENCA_MINIMA_METROS,
    DIFERENCA_MINIMA_RELATIVA * distanciaEmMetros(trajeto.origem, trajeto.destino)
  );

  if (Math.abs(diferenca) < minima) return null;
  return diferenca > 0 ? 'centro' : 'bairro';
}

// ---------------------------------------------------------------------------
// Situação do trânsito
// ---------------------------------------------------------------------------

export type SituacaoPico = 'fora-do-pico' | 'no-sentido' | 'contrafluxo' | 'sem-sentido';

export const SITUACAO_LABELS: Record<SituacaoPico, string> = {
  'fora-do-pico': 'Fora do pico',
  'no-sentido': 'Horário de pico no seu sentido',
  contrafluxo: 'Você está no contrafluxo',
  'sem-sentido': 'Horário de pico',
};

/** Como o horário de partida e o sentido da viagem se combinam. */
export function situacaoDoPico(
  partidaMinutos: number,
  trajeto: Trajeto | null,
  transito: TrafficSettings,
  cidades: readonly Cidade[] = CIDADES
): SituacaoPico {
  const periodo = periodoDoPico(partidaMinutos, transito);
  if (!periodo) return 'fora-do-pico';

  const cidade = cidadeDaViagem(trajeto, cidades);
  const sentido = trajeto && cidade ? sentidoDaViagem(trajeto, cidade.centro) : null;
  if (!cidade || !sentido) return 'sem-sentido';

  return sentido === cidade.picos[periodo].sentidoCongestionado ? 'no-sentido' : 'contrafluxo';
}

/**
 * Sentido em que o trânsito é mais intenso no pico do horário, ou `null` (fora do pico ou sem
 * cidade configurada).
 */
export function sentidoCongestionado(
  minutos: number,
  cidade: Cidade | null,
  transito: TrafficSettings
): SentidoViagem | null {
  const periodo = periodoDoPico(minutos, transito);
  return cidade && periodo ? cidade.picos[periodo].sentidoCongestionado : null;
}

/** Fator que multiplica a duração sem trânsito em cada situação. */
export function fatorDaSituacao(situacao: SituacaoPico, transito: TrafficSettings): number {
  switch (situacao) {
    case 'fora-do-pico':
      return transito.offPeakFactor;
    case 'contrafluxo':
      return transito.contraflowFactor;
    case 'no-sentido':
    case 'sem-sentido':
      return transito.peakFactor;
  }
}
