/**
 * Exportação das viagens em CSV para abrir direto no Excel em português. Lógica pura.
 *
 * - Separador ";" e vírgula decimal (padrão do Excel em pt-BR), sem separador de milhar.
 * - BOM UTF-8 no início: sem ele, o Excel lê os acentos errado ("Ã”nibus").
 * - Quebra de linha CRLF.
 * - Campos com ";", aspas ou quebra de linha vão entre aspas (aspas internas duplicadas).
 * - Textos digitados que começam com =, +, - ou @ ganham um apóstrofo na frente, para o Excel
 *   não executá-los como fórmula (injeção de CSV, recomendação da OWASP).
 */

import { chaveDoMes, formatarData, formatarHora, type MesRef } from '@/lib/calendar';
import { centavosParaTexto } from '@/lib/currency';
import { custoConsideradoCentavos, TRIP_MODE_LABELS, type Trip } from '@/lib/trips';

const BOM = '﻿';
const SEPARADOR = ';';
const QUEBRA = '\r\n';

const KM = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
});

export const CABECALHO_CSV = [
  'Data',
  'Hora',
  'Origem',
  'Destino',
  'Modo',
  'Distância (km)',
  'Custo estimado (R$)',
  'Valor pago (R$)',
  'Custo considerado (R$)',
  'Tempo estimado (min)',
  'Economia estimada (R$)',
  'Observação',
] as const;

/** Evita que o Excel interprete um texto do usuário como fórmula. */
function neutralizarFormula(texto: string): string {
  return /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
}

/** Coloca o campo entre aspas quando ele tem separador, aspas ou quebra de linha. */
export function escaparCampoCsv(valor: string): string {
  return /[;"\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

function linha(campos: readonly string[]): string {
  return campos.map(escaparCampoCsv).join(SEPARADOR);
}

/** Uma viagem como linha do CSV (sem a quebra de linha). */
function linhaDaViagem(viagem: Trip): string {
  const quando = new Date(viagem.realizadaEm);
  return linha([
    formatarData(quando),
    formatarHora(quando),
    neutralizarFormula(viagem.origemNome),
    neutralizarFormula(viagem.destinoNome),
    TRIP_MODE_LABELS[viagem.modo],
    KM.format(viagem.distanciaM / 1000),
    centavosParaTexto(viagem.custoEstimadoCentavos),
    viagem.custoRealCentavos === null ? '' : centavosParaTexto(viagem.custoRealCentavos),
    centavosParaTexto(custoConsideradoCentavos(viagem)),
    String(Math.round(viagem.duracaoEstimadaS / 60)),
    centavosParaTexto(viagem.economiaEstimadaCentavos),
    viagem.observacao === null ? '' : neutralizarFormula(viagem.observacao),
  ]);
}

/** CSV das viagens, da mais antiga para a mais recente, com cabeçalho e BOM. */
export function gerarCsvViagens(viagens: readonly Trip[]): string {
  const ordenadas = [...viagens].sort(
    (a, b) => a.realizadaEm.localeCompare(b.realizadaEm) || a.id - b.id
  );
  return BOM + [linha(CABECALHO_CSV), ...ordenadas.map(linhaDaViagem)].join(QUEBRA) + QUEBRA;
}

/** Nome do arquivo: "rota-certa-viagens-2026-12.csv" ou "rota-certa-viagens-todas.csv". */
export function nomeArquivoCsv(escopo: MesRef | 'todas'): string {
  return `rota-certa-viagens-${escopo === 'todas' ? 'todas' : chaveDoMes(escopo)}.csv`;
}
