/**
 * "Quando sai mais caro para você": a tarifa dinâmica observada nas cotações do usuário. Lógica
 * pura.
 *
 * Para cada cotação, a razão valor ÷ estimativa (a que o Rota Certa mostrou na hora) mede o
 * quanto o app cobrou acima ou abaixo do esperado. As razões são agrupadas por faixa de 1 hora
 * (pelo horário local da cotação) e por tipo de dia (útil ou fim de semana); cada faixa usa a
 * mediana. Carro e moto por app entram juntos ("suas corridas"). Feriados contam como dia útil.
 *
 * Nada é inventado sem dados: uma faixa só aparece com `MIN_COTACOES_POR_FAIXA` cotações, e a
 * dica da Comparar só aparece com as duas faixas comparadas cheias e uma diferença de pelo menos
 * `DIFERENCA_MINIMA_DICA`.
 */

import type { Quote } from '@/lib/cotacoes';
import { mediana } from '@/lib/estatistica';
import { formatTimeHHMM } from '@/lib/settings';

/** Uma faixa só aparece (no gráfico e na dica) com pelo menos 3 cotações. */
export const MIN_COTACOES_POR_FAIXA = 3;
/** A dica só aparece se a faixa seguinte sair pelo menos 10% mais barata. */
export const DIFERENCA_MINIMA_DICA = 0.1;
/** A dica olha a saída de daqui a 20 a 60 minutos. */
export const ADIAMENTO_MINIMO_MIN = 20;
export const ADIAMENTO_MAXIMO_MIN = 60;

export type TipoDeDia = 'util' | 'fimDeSemana';

export const TIPO_DE_DIA_LABELS: Record<TipoDeDia, string> = {
  util: 'Dias úteis',
  fimDeSemana: 'Fim de semana',
};

/** Sábado e domingo são fim de semana (no fuso do aparelho). */
export function tipoDeDia(data: Date): TipoDeDia {
  const dia = data.getDay();
  return dia === 0 || dia === 6 ? 'fimDeSemana' : 'util';
}

export type FaixaDeHorario = {
  tipo: TipoDeDia;
  /** Hora de início da faixa (0 a 23). */
  hora: number;
  cotacoes: number;
  /** Mediana da razão valor ÷ estimativa (1,2 = 20% acima do estimado). */
  razaoMediana: number;
};

function chave(tipo: TipoDeDia, hora: number): string {
  return `${tipo}-${hora}`;
}

/** Razões valor ÷ estimativa por faixa (só cotações com estimativa). */
function razoesPorFaixa(quotes: readonly Quote[]): Map<string, number[]> {
  const grupos = new Map<string, number[]>();
  for (const quote of quotes) {
    if (quote.estimativaCentavos <= 0) continue;
    const k = chave(tipoDeDia(new Date(quote.criadoEm)), Math.floor(quote.horario / 60));
    grupos.set(k, [...(grupos.get(k) ?? []), quote.valorCentavos / quote.estimativaCentavos]);
  }
  return grupos;
}

function faixa(grupos: Map<string, number[]>, tipo: TipoDeDia, hora: number): FaixaDeHorario | null {
  const razoes = grupos.get(chave(tipo, hora)) ?? [];
  const razaoMediana = mediana(razoes);
  if (razoes.length < MIN_COTACOES_POR_FAIXA || razaoMediana === null) return null;
  return { tipo, hora, cotacoes: razoes.length, razaoMediana };
}

/** Faixas do tipo de dia com cotações suficientes, da madrugada para a noite. */
export function faixasDeHorario(quotes: readonly Quote[], tipo: TipoDeDia): FaixaDeHorario[] {
  const grupos = razoesPorFaixa(quotes);
  return Array.from({ length: 24 }, (_, hora) => faixa(grupos, tipo, hora)).filter(
    (item): item is FaixaDeHorario => item !== null
  );
}

/** "07:00–08:00". */
export function rotuloDaFaixa(hora: number): string {
  return `${formatTimeHHMM(hora * 60)}–${formatTimeHHMM(((hora + 1) % 24) * 60)}`;
}

/** "+12%" / "−8%" / "0%": a mediana da faixa em relação à estimativa. */
export function rotuloDaRazao(razao: number): string {
  const x = Math.round((razao - 1) * 100);
  if (x === 0) return '0%';
  return x > 0 ? `+${x}%` : `−${Math.abs(x)}%`;
}

export type DicaDeHorario = {
  /** Horário sugerido de saída, em minutos desde a meia-noite. */
  saidaMinutos: number;
  /** Quanto mais barato, em % (inteiro). */
  percentual: number;
  /** Cotações das duas faixas comparadas. */
  base: number;
};

/**
 * Se sair um pouco depois (de 20 a 60 minutos) cai numa faixa pelo menos 10% mais barata.
 * A faixa de daqui a 20–60 min é sempre a hora seguinte à da partida; a saída sugerida é o
 * início dela, ou daqui a 20 minutos se o início estiver mais perto. `null` se faltar
 * cotação em qualquer das faixas, se a diferença for pequena, se a faixa seguinte for mais
 * cara ou se ela passar da meia-noite (outro dia).
 */
export function dicaDeHorario(
  quotes: readonly Quote[],
  partidaMinutos: number,
  hoje: Date
): DicaDeHorario | null {
  const hora = Math.floor(partidaMinutos / 60);
  const seguinte = hora + 1;
  if (seguinte > 23) return null;

  const grupos = razoesPorFaixa(quotes);
  const tipo = tipoDeDia(hoje);
  const atual = faixa(grupos, tipo, hora);
  const depois = faixa(grupos, tipo, seguinte);
  if (!atual || !depois) return null;

  const diferenca = depois.razaoMediana / atual.razaoMediana - 1;
  // A tolerância evita que exatamente 10% vire 9,9999…% no ponto flutuante.
  if (diferenca > -DIFERENCA_MINIMA_DICA + 1e-9) return null;

  const saidaMinutos = Math.max(seguinte * 60, partidaMinutos + ADIAMENTO_MINIMO_MIN);
  if (saidaMinutos - partidaMinutos > ADIAMENTO_MAXIMO_MIN) return null;
  return {
    saidaMinutos,
    percentual: Math.round(Math.abs(diferenca) * 100),
    base: atual.cotacoes + depois.cotacoes,
  };
}

/** "Saindo às 18:00, suas corridas costumam sair cerca de 15% mais baratas (base: 8 corridas)." */
export function fraseDaDica(dica: DicaDeHorario): string {
  return `Saindo às ${formatTimeHHMM(dica.saidaMinutos)}, suas corridas costumam sair cerca de ${dica.percentual}% mais baratas (base: ${dica.base} corridas).`;
}

/**
 * O que o botão "Comparar saindo às HH:MM" faz: só troca o horário de partida da Comparar
 * (estado da tela). Não grava nada: nem viagens, nem cotações, nem ajustes.
 */
export function partidaDaDica(dica: DicaDeHorario): { tipo: 'horario'; minutos: number } {
  return { tipo: 'horario', minutos: dica.saidaMinutos };
}
