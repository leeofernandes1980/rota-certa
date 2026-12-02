/**
 * Viagens registradas: tipos, rótulos, validação e a ponte com o comparador. Lógica pura.
 *
 * Regras de dados:
 * - Dinheiro sempre em centavos inteiros (nunca `number` com casas decimais).
 * - Origem e destino guardam só o NOME, copiado no momento do registro, nunca coordenadas: o
 *   histórico continua legível se um local for excluído e o app não guarda trajetos.
 */

import type { Modo, OpcaoTransporte } from '@/lib/comparador';
import { centavos } from '@/lib/currency';

export const TRIP_MODES = ['carro', 'onibus', 'app_carro', 'app_moto'] as const;
export type TripMode = (typeof TRIP_MODES)[number];

export const TRIP_MODE_LABELS: Record<TripMode, string> = {
  carro: 'Carro próprio',
  onibus: 'Ônibus',
  app_carro: 'Carro por app',
  app_moto: 'Moto por app',
};

const DO_COMPARADOR: Record<Modo, TripMode> = {
  carro: 'carro',
  onibus: 'onibus',
  app: 'app_carro',
  moto: 'app_moto',
};

const PARA_O_COMPARADOR: Record<TripMode, Modo> = {
  carro: 'carro',
  onibus: 'onibus',
  app_carro: 'app',
  app_moto: 'moto',
};

/** Modo do comparador → modo guardado na viagem. */
export function tripModeDoComparador(modo: Modo): TripMode {
  return DO_COMPARADOR[modo];
}

/** Modo guardado na viagem → modo do comparador (para ícones e rótulos compartilhados). */
export function modoDoComparador(modo: TripMode): Modo {
  return PARA_O_COMPARADOR[modo];
}

export function isTripMode(value: unknown): value is TripMode {
  return typeof value === 'string' && (TRIP_MODES as readonly string[]).includes(value);
}

export type Trip = {
  id: number;
  /** Quando a viagem foi feita: ISO 8601 em UTC. */
  realizadaEm: string;
  origemNome: string;
  destinoNome: string;
  distanciaM: number;
  modo: TripMode;
  custoEstimadoCentavos: number;
  /** Valor pago de fato, se o usuário informou. */
  custoRealCentavos: number | null;
  duracaoEstimadaS: number;
  /** Custo central do modo mais caro naquela comparação − custo do modo escolhido. */
  economiaEstimadaCentavos: number;
  observacao: string | null;
  /** Registro gerado como dado de demonstração (pode ser apagado em lote). */
  exemplo: boolean;
  criadoEm: string;
  atualizadoEm: string;
};

/** Dados para registrar uma viagem. */
export type TripInput = Omit<Trip, 'id' | 'criadoEm' | 'atualizadoEm' | 'exemplo'> & {
  exemplo?: boolean;
};

/** O que pode ser editado depois: quando foi, quanto custou de fato e a observação. */
export type TripUpdate = Pick<TripInput, 'realizadaEm' | 'custoRealCentavos' | 'observacao'>;

export const TRIP_NAME_MAX_LENGTH = 120;
export const TRIP_NOTE_MAX_LENGTH = 200;
/** Teto de segurança por viagem (R$ 10.000,00), para pegar valores digitados errado. */
export const TRIP_MAX_CENTAVOS = 1_000_000;
/** Folga para o relógio: uma viagem pode estar até 5 minutos "no futuro". */
const FUTURE_TOLERANCE_MS = 5 * 60_000;

/** Custo considerado nas contas: o valor pago, se informado; senão, o estimado. */
export function custoConsideradoCentavos(
  trip: Pick<Trip, 'custoRealCentavos' | 'custoEstimadoCentavos'>
): number {
  return trip.custoRealCentavos ?? trip.custoEstimadoCentavos;
}

function limparTexto(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim();
}

function normalizarObservacao(texto: string | null): string | null {
  if (texto === null) return null;
  // Mantém quebras de linha simples, mas tira espaços nas pontas e linhas vazias extras.
  const limpo = texto.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return limpo === '' ? null : limpo;
}

function normalizarData(iso: string): string {
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? iso : data.toISOString();
}

/** Limpa espaços, troca observação vazia por `null` e padroniza a data em ISO UTC. */
export function normalizeTripInput(input: TripInput): TripInput {
  return {
    ...input,
    realizadaEm: normalizarData(input.realizadaEm),
    origemNome: limparTexto(input.origemNome),
    destinoNome: limparTexto(input.destinoNome),
    observacao: normalizarObservacao(input.observacao),
  };
}

export type TripInputErrors = Partial<
  Record<'realizadaEm' | 'origemNome' | 'destinoNome' | 'modo' | 'custoRealCentavos' | 'observacao' | 'valores', string>
>;

function isInteiroNaoNegativo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0;
}

function isCentavos(valor: unknown): valor is number {
  return isInteiroNaoNegativo(valor) && valor <= TRIP_MAX_CENTAVOS;
}

/** Valida uma viagem já normalizada. `agora` serve para recusar datas no futuro. */
export function validateTripInput(
  input: TripInput,
  agora: Date
): { valid: boolean; errors: TripInputErrors } {
  const errors: TripInputErrors = {};

  const quando = new Date(input.realizadaEm).getTime();
  if (Number.isNaN(quando)) {
    errors.realizadaEm = 'Escolha a data e a hora da viagem.';
  } else if (quando > agora.getTime() + FUTURE_TOLERANCE_MS) {
    errors.realizadaEm = 'A data da viagem não pode estar no futuro.';
  }

  for (const campo of ['origemNome', 'destinoNome'] as const) {
    const nome = input[campo];
    if (!nome) {
      errors[campo] = campo === 'origemNome' ? 'Informe a origem.' : 'Informe o destino.';
    } else if (nome.length > TRIP_NAME_MAX_LENGTH) {
      errors[campo] = `Use no máximo ${TRIP_NAME_MAX_LENGTH} caracteres.`;
    }
  }

  if (!isTripMode(input.modo)) errors.modo = 'Escolha como você foi.';

  if (input.custoRealCentavos !== null && !isCentavos(input.custoRealCentavos)) {
    errors.custoRealCentavos =
      Number.isInteger(input.custoRealCentavos) && input.custoRealCentavos > TRIP_MAX_CENTAVOS
        ? 'Confira o valor: parece alto demais para uma viagem.'
        : 'Informe um valor válido, como 23,50.';
  }

  if (input.observacao !== null && input.observacao.length > TRIP_NOTE_MAX_LENGTH) {
    errors.observacao = `Use no máximo ${TRIP_NOTE_MAX_LENGTH} caracteres.`;
  }

  if (
    !isCentavos(input.custoEstimadoCentavos) ||
    !isCentavos(input.economiaEstimadaCentavos) ||
    !isInteiroNaoNegativo(input.distanciaM) ||
    !isInteiroNaoNegativo(input.duracaoEstimadaS)
  ) {
    errors.valores = 'Os valores estimados da viagem são inválidos.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Valores estimados de uma escolha feita no comparador, já em inteiros: custo central em
 * centavos, duração em segundos e economia (custo central do modo mais caro − custo central
 * do escolhido, nunca negativa).
 */
export function registroDaOpcao(
  opcoes: readonly OpcaoTransporte[],
  modo: Modo
): Pick<TripInput, 'modo' | 'custoEstimadoCentavos' | 'duracaoEstimadaS' | 'economiaEstimadaCentavos'> {
  const escolhida = opcoes.find((opcao) => opcao.modo === modo);
  if (!escolhida) throw new Error(`Opção ${modo} não está na comparação.`);

  const maisCaro = Math.max(...opcoes.map((opcao) => centavos(opcao.custo)));
  const custo = centavos(escolhida.custo);
  return {
    modo: tripModeDoComparador(modo),
    custoEstimadoCentavos: custo,
    duracaoEstimadaS: Math.round(escolhida.tempoSegundos),
    economiaEstimadaCentavos: Math.max(0, maisCaro - custo),
  };
}
