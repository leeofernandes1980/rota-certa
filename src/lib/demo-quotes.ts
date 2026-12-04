/**
 * Cotações de demonstração para os prints da calibração, do comparativo por app e da dica de
 * horário. Lógica pura e determinística: a mesma data e a mesma semente geram sempre as mesmas
 * cotações. Nenhum dado pessoal: só distância, tempo, horário e valores.
 *
 * Os valores vêm de uma tarifa conhecida (`TARIFA_DE_EXEMPLO`, acima dos ajustes padrão), com:
 * - tarifa dinâmica só nos picos (`DINAMICA`): +10% às 7h, +20% às 17h e +4% às 18h;
 * - a 99 cerca de 8% abaixo do Uber;
 * - ruído de ±1%;
 * - 1 cotação fora do padrão (valor × 2,5, como um engano de digitação).
 * A estimativa gravada é a dos ajustes padrão, como se o usuário nunca tivesse calibrado.
 */

import { criarAleatorio } from '@/lib/aleatorio';
import type { AppDeCorridaId } from '@/lib/apps-de-corrida';
import { custoCorrida } from '@/lib/comparador';
import type { QuoteSeed } from '@/lib/cotacoes';
import { centavos } from '@/lib/currency';
import { DEFAULT_SETTINGS } from '@/lib/settings';

/** Tarifa "real" dos exemplos, em R$. */
export const TARIFA_DE_EXEMPLO = { bandeirada: 3.5, porKm: 1.75, porMinuto: 0.22 } as const;

/** A 99 dos exemplos cobra 8% menos que o Uber. */
const FATOR_DO_APP: Record<AppDeCorridaId, number> = { uber: 1, '99': 0.92, indrive: 0.95 };

/**
 * Multiplicador da tarifa dinâmica por tipo de dia e hora: só nos picos dos dias úteis (07h,
 * 17h e 18h). Fora do pico vale a tarifa, como a calibração supõe ao ajustar a tarifa base.
 */
const DINAMICA: Record<'util' | 'fimDeSemana', Record<number, number>> = {
  util: { 7: 1.1, 17: 1.2, 18: 1.04 },
  fimDeSemana: {},
};

type Modelo = {
  dia: 'util' | 'fimDeSemana';
  hora: number;
  km: number;
  /**
   * Ritmo em min/km. No pico, mais lento (o trânsito). Fora do pico, rápido e lento nos dois
   * apps, com médias parecidas: se a 99 (mais barata) só tivesse corridas rápidas, a regressão
   * confundiria o desconto do app com o preço por minuto.
   */
  ritmo: number;
  app: AppDeCorridaId;
};

/** 26 corridas de carro por app, em horários e distâncias variados. */
const CORRIDAS: readonly Modelo[] = [
  // Pico da manhã (dinâmica 1,10).
  { dia: 'util', hora: 7, km: 14.2, ritmo: 3.1, app: 'uber' },
  { dia: 'util', hora: 7, km: 9.8, ritmo: 2.9, app: '99' },
  { dia: 'util', hora: 7, km: 6.5, ritmo: 3.0, app: 'uber' },
  // Fora do pico.
  { dia: 'util', hora: 9, km: 4.2, ritmo: 2.4, app: 'uber' },
  { dia: 'util', hora: 9, km: 15.0, ritmo: 1.8, app: '99' },
  { dia: 'util', hora: 12, km: 7.4, ritmo: 2.0, app: '99' },
  { dia: 'util', hora: 12, km: 3.6, ritmo: 3.3, app: 'uber' },
  { dia: 'util', hora: 12, km: 11.5, ritmo: 1.7, app: '99' },
  { dia: 'util', hora: 12, km: 21.5, ritmo: 2.6, app: 'uber' },
  { dia: 'util', hora: 12, km: 5.5, ritmo: 3.2, app: '99' },
  // Pico da tarde (dinâmica 1,20 às 17h e 1,04 às 18h).
  { dia: 'util', hora: 17, km: 13.1, ritmo: 3.3, app: 'uber' },
  { dia: 'util', hora: 17, km: 8.3, ritmo: 2.6, app: '99' },
  { dia: 'util', hora: 17, km: 16.9, ritmo: 2.9, app: 'uber' },
  { dia: 'util', hora: 17, km: 5.1, ritmo: 2.8, app: '99' },
  { dia: 'util', hora: 18, km: 12.4, ritmo: 2.4, app: '99' },
  { dia: 'util', hora: 18, km: 6.9, ritmo: 2.6, app: 'uber' },
  { dia: 'util', hora: 18, km: 15.6, ritmo: 3.2, app: '99' },
  { dia: 'util', hora: 18, km: 9.1, ritmo: 2.4, app: 'uber' },
  // Fim de semana, fora do pico.
  { dia: 'fimDeSemana', hora: 10, km: 21.5, ritmo: 1.6, app: 'uber' },
  { dia: 'fimDeSemana', hora: 10, km: 7.4, ritmo: 3.1, app: '99' },
  { dia: 'fimDeSemana', hora: 10, km: 13.1, ritmo: 2.5, app: 'uber' },
  { dia: 'fimDeSemana', hora: 20, km: 9.8, ritmo: 2.0, app: '99' },
  { dia: 'fimDeSemana', hora: 20, km: 16.9, ritmo: 2.8, app: 'uber' },
  { dia: 'fimDeSemana', hora: 20, km: 4.8, ritmo: 2.4, app: '99' },
  { dia: 'fimDeSemana', hora: 20, km: 18.0, ritmo: 1.9, app: 'uber' },
  // Fora do padrão: valor × 2,5.
  { dia: 'util', hora: 12, km: 8.0, ritmo: 2.1, app: 'uber' },
];

/** Índice (em `CORRIDAS`) da cotação fora do padrão. */
export const INDICE_OUTLIER_DE_EXEMPLO = CORRIDAS.length - 1;
const FATOR_OUTLIER = 2.5;

/** Fator de trânsito usado para voltar da duração com trânsito para a sem trânsito. */
function fatorDeTransito(dia: Modelo['dia'], hora: number): number {
  return dia === 'util' && (hora === 7 || hora === 17) ? 1.6 : 1.15;
}

/** O n-ésimo dia (1 = o mais recente) do tipo pedido, estritamente antes de `hoje`. */
function diaAnterior(hoje: Date, tipo: Modelo['dia'], n: number): Date {
  let encontrados = 0;
  for (let atras = 1; ; atras += 1) {
    const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - atras);
    const fimDeSemana = dia.getDay() === 0 || dia.getDay() === 6;
    if ((tipo === 'fimDeSemana') === fimDeSemana) encontrados += 1;
    if (encontrados === n) return dia;
  }
}

/** Cerca de 25 cotações de exemplo (26) nas últimas semanas, todas marcadas como `exemplo`. */
export function gerarCotacoesDeExemplo(hoje: Date, semente = 2026): QuoteSeed[] {
  const aleatorio = criarAleatorio(semente);
  const contagem = { util: 0, fimDeSemana: 0 };

  return CORRIDAS.map((corrida, indice) => {
    contagem[corrida.dia] += 1;
    // Espalha pelas últimas semanas: um dia diferente a cada corrida do mesmo tipo.
    const dia = diaAnterior(hoje, corrida.dia, contagem[corrida.dia]);
    const horario = corrida.hora * 60 + Math.floor(aleatorio() * 50);
    const quando = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, horario);

    const minutos = corrida.km * corrida.ritmo;
    const viagemS = Math.round(minutos * 60);
    const precoBase =
      TARIFA_DE_EXEMPLO.bandeirada + TARIFA_DE_EXEMPLO.porKm * corrida.km + TARIFA_DE_EXEMPLO.porMinuto * minutos;
    const ruido = 1 + (aleatorio() * 2 - 1) * 0.01;
    const valor =
      precoBase *
      (DINAMICA[corrida.dia][corrida.hora] ?? 1) *
      FATOR_DO_APP[corrida.app] *
      ruido *
      (indice === INDICE_OUTLIER_DE_EXEMPLO ? FATOR_OUTLIER : 1);

    return {
      criadoEm: quando.toISOString(),
      app: corrida.app,
      modo: 'app_carro',
      distanciaM: Math.round(corrida.km * 1000),
      duracaoS: Math.round(viagemS / fatorDeTransito(corrida.dia, corrida.hora)),
      horario,
      valorCentavos: centavos(valor),
      estimativaCentavos: centavos(custoCorrida(corrida.km, viagemS / 60, DEFAULT_SETTINGS.rideCar)),
      viagemS,
      exemplo: true,
    };
  });
}
