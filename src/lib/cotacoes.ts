/**
 * Cotações: o preço que o usuário viu no app de corrida, registrado ao voltar para o Rota Certa.
 * Servem para mostrar "Cotado agora" na Comparar e, no futuro, calibrar as estimativas.
 *
 * Como nas viagens, nenhuma coordenada é guardada: a rota é identificada só pela distância e
 * pela duração sem trânsito que o serviço de rotas devolveu (a mesma rota dá os mesmos valores).
 * Lógica pura.
 */

import { APPS_DE_CORRIDA, isAppDeCorridaId, type AppDeCorridaId } from '@/lib/apps-de-corrida';
import type { Modo, OpcaoTransporte } from '@/lib/comparador';
import { MINUTES_PER_DAY, type RideAppRates } from '@/lib/settings';
import { TRIP_MAX_CENTAVOS, tripModeDoComparador } from '@/lib/trips';

/** Modos com cotação: os mesmos nomes guardados nas viagens. */
export const QUOTE_MODES = ['app_carro', 'app_moto'] as const;
export type QuoteMode = (typeof QUOTE_MODES)[number];

export const QUOTE_MODE_LABELS: Record<QuoteMode, string> = {
  app_carro: 'Carro por app',
  app_moto: 'Moto por app',
};

export function isQuoteMode(value: unknown): value is QuoteMode {
  return typeof value === 'string' && (QUOTE_MODES as readonly string[]).includes(value);
}

/** Modo do comparador → modo da cotação; `null` para quem não tem app (carro e ônibus). */
export function quoteModeDoComparador(modo: Modo): QuoteMode | null {
  const tripMode = tripModeDoComparador(modo);
  return isQuoteMode(tripMode) ? tripMode : null;
}

export type QuoteInput = {
  app: AppDeCorridaId;
  modo: QuoteMode;
  /** Distância da rota de carro, em metros inteiros. */
  distanciaM: number;
  /** Duração da rota sem trânsito, em segundos inteiros. */
  duracaoS: number;
  /** Hora local da cotação, em minutos desde a meia-noite (0 a 1439). */
  horario: number;
  /** Valor visto no app. */
  valorCentavos: number;
  /** Estimativa do Rota Certa para a mesma corrida (valor central), para comparar depois. */
  estimativaCentavos: number;
  /**
   * Tempo de viagem (com trânsito, sem a espera pelo motorista) que a estimativa usou, em
   * segundos inteiros: são os minutos da fórmula da tarifa, que a calibração precisa. `null`
   * nas cotações da versão 4 do banco, que não o guardavam.
   */
  viagemS: number | null;
};

export type Quote = QuoteInput & {
  id: number;
  /** ISO 8601 UTC. */
  criadoEm: string;
  /** Cotação de demonstração (apagada junto com os outros dados de exemplo). */
  exemplo: boolean;
};

/** Cotação com a data já definida (dados de exemplo). */
export type QuoteSeed = QuoteInput & { criadoEm: string; exemplo: boolean };

/** Tempo de viagem de uma opção de app: o porta a porta menos a espera pelo motorista. */
export function viagemDaOpcao(opcao: Pick<OpcaoTransporte, 'tempoSegundos'>, tarifas: RideAppRates): number {
  return Math.max(0, Math.round(opcao.tempoSegundos - tarifas.waitMinutes * 60));
}

/** Diferença do valor real para a estimativa, em %: +10 = 10% acima. `null` sem estimativa. */
export function diferencaPercentual(quote: Pick<Quote, 'valorCentavos' | 'estimativaCentavos'>): number | null {
  if (quote.estimativaCentavos <= 0) return null;
  return (quote.valorCentavos / quote.estimativaCentavos - 1) * 100;
}

/** "Cotado agora": cotações de até 15 minutos atrás. */
export const JANELA_COTACAO_MS = 15 * 60_000;

function isInteiroNaoNegativo(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/** Valor de cotação: inteiro, maior que zero e plausível para uma corrida. */
export function validarValorCotacao(valorCentavos: number | null): string | null {
  if (valorCentavos === null || !Number.isInteger(valorCentavos) || valorCentavos <= 0) {
    return 'Informe o valor, como 23,50.';
  }
  if (valorCentavos > TRIP_MAX_CENTAVOS) return 'Confira o valor: parece alto demais para uma corrida.';
  return null;
}

/** Primeiro problema da cotação, ou `null` se estiver válida. */
export function validateQuoteInput(input: QuoteInput): string | null {
  if (!isAppDeCorridaId(input.app)) return 'App de corrida inválido.';
  if (!isQuoteMode(input.modo)) return 'Modo inválido.';
  const valor = validarValorCotacao(input.valorCentavos);
  if (valor) return valor;
  if (
    !isInteiroNaoNegativo(input.distanciaM) ||
    !isInteiroNaoNegativo(input.duracaoS) ||
    !isInteiroNaoNegativo(input.estimativaCentavos) ||
    (input.viagemS !== null && !isInteiroNaoNegativo(input.viagemS)) ||
    !Number.isInteger(input.horario) ||
    input.horario < 0 ||
    input.horario >= MINUTES_PER_DAY
  ) {
    return 'Os dados da rota da cotação são inválidos.';
  }
  return null;
}

/** Rota comparada, como a cotação a identifica. */
export type RotaDaCotacao = { distanciaM: number; duracaoS: number };

/** Distância e duração arredondadas para inteiros, como são guardadas. */
export function rotaDaCotacao(distanciaMetros: number, duracaoSegundos: number): RotaDaCotacao {
  return { distanciaM: Math.round(distanciaMetros), duracaoS: Math.round(duracaoSegundos) };
}

/**
 * Cotações recentes (até `JANELA_COTACAO_MS`) da mesma rota e do mesmo modo: a mais nova de cada
 * app, na ordem dos apps. Cotações "no futuro" (relógio mudado) não contam.
 */
export function cotacoesRecentes(
  quotes: readonly Quote[],
  { modo, rota, agora }: { modo: QuoteMode; rota: RotaDaCotacao; agora: Date }
): Quote[] {
  const limite = agora.getTime() - JANELA_COTACAO_MS;
  const maisNovaPorApp = new Map<AppDeCorridaId, Quote>();

  for (const quote of quotes) {
    const quando = new Date(quote.criadoEm).getTime();
    if (
      quote.modo !== modo ||
      quote.distanciaM !== rota.distanciaM ||
      quote.duracaoS !== rota.duracaoS ||
      !(quando >= limite && quando <= agora.getTime())
    ) {
      continue;
    }
    const atual = maisNovaPorApp.get(quote.app);
    if (!atual || quote.criadoEm > atual.criadoEm || (quote.criadoEm === atual.criadoEm && quote.id > atual.id)) {
      maisNovaPorApp.set(quote.app, quote);
    }
  }

  // A lista fixa dá a ordem: em `Object.keys(APPS)`, a chave "99" (numérica) viria primeiro.
  return APPS_DE_CORRIDA.map((app) => maisNovaPorApp.get(app)).filter(
    (quote): quote is Quote => quote !== undefined
  );
}

// ---------------------------------------------------------------------------
// "Quanto deu no app?" ao voltar para o Rota Certa
// ---------------------------------------------------------------------------

/** O que a tela sabe da corrida enquanto o usuário confere o preço no outro app. */
export type CotacaoPendente = {
  app: AppDeCorridaId;
  modo: QuoteMode;
  rota: RotaDaCotacao;
  estimativaCentavos: number;
  /** Tempo de viagem da estimativa, em segundos (ver `QuoteInput.viagemS`). */
  viagemS: number;
  /** Quando o app de corrida foi aberto pelo botão (ms desde 1970). */
  abertoEm: number;
};

/** Depois disso a pendência vence: voltar ao Rota Certa não pergunta mais o valor. */
export const VALIDADE_PENDENTE_MS = 30 * 60_000;

/**
 * - `parado`: nada pendente.
 * - `abriu`: o app de corrida está sendo aberto.
 * - `fora`: o Rota Certa foi para o segundo plano.
 * - `perguntar`: voltou; mostra "Quanto deu no [app]?".
 */
export type EsperaCotacao =
  | { fase: 'parado' }
  | { fase: 'abriu' | 'fora' | 'perguntar'; pendente: CotacaoPendente };

export type EventoCotacao =
  | { tipo: 'abriu'; pendente: CotacaoPendente }
  /**
   * Estado do app (AppState do React Native): `active`, `background` ou `inactive`. `agora` em
   * ms desde 1970, para vencer a pendência.
   */
  | { tipo: 'estadoDoApp'; estado: string; agora: number }
  /** Salvou, ignorou ou a abertura falhou. */
  | { tipo: 'fechar' };

export const ESPERA_PARADA: EsperaCotacao = { fase: 'parado' };

/**
 * Pergunta o valor só quando o usuário abriu um app de corrida pelo botão, saiu para ele e
 * voltou: não a cada volta do Rota Certa ao primeiro plano. O `inactive` (iOS, na troca de apps;
 * ou um aviso do sistema por cima) não conta como saída. Abrir outro app substitui a pergunta
 * anterior; salvar ou ignorar limpa; depois de `VALIDADE_PENDENTE_MS` a pendência vence.
 */
export function esperaCotacao(estado: EsperaCotacao, evento: EventoCotacao): EsperaCotacao {
  switch (evento.tipo) {
    case 'abriu':
      return { fase: 'abriu', pendente: evento.pendente };
    case 'fechar':
      return ESPERA_PARADA;
    case 'estadoDoApp':
      if (estado.fase === 'parado') return estado;
      if (evento.agora - estado.pendente.abertoEm > VALIDADE_PENDENTE_MS) return ESPERA_PARADA;
      if (estado.fase === 'abriu' && evento.estado === 'background') {
        return { fase: 'fora', pendente: estado.pendente };
      }
      if (estado.fase === 'fora' && evento.estado === 'active') {
        return { fase: 'perguntar', pendente: estado.pendente };
      }
      return estado;
  }
}
