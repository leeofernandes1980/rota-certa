/**
 * Meses e dias no calendário local do aparelho, com nomes em pt-BR. Lógica pura.
 *
 * Os nomes ficam fixos aqui (em vez de `Intl.DateTimeFormat`) para o resultado ser o mesmo em
 * qualquer motor JavaScript e nos testes.
 */

/** Mês do calendário. `mes` vai de 0 (janeiro) a 11 (dezembro), como no `Date`. */
export type MesRef = { ano: number; mes: number };

const NOMES_DOS_MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

const DIAS_DA_SEMANA = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function doisDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

/** Mês (local) de uma data. */
export function mesDe(data: Date): MesRef {
  return { ano: data.getFullYear(), mes: data.getMonth() };
}

/** Soma (ou subtrai) meses, passando de ano quando preciso. */
export function somarMeses({ ano, mes }: MesRef, quantidade: number): MesRef {
  const total = ano * 12 + mes + quantidade;
  return { ano: Math.floor(total / 12), mes: ((total % 12) + 12) % 12 };
}

/** Negativo se `a` vem antes de `b`, zero se são o mesmo mês, positivo se vem depois. */
export function compararMeses(a: MesRef, b: MesRef): number {
  return a.ano * 12 + a.mes - (b.ano * 12 + b.mes);
}

/** Primeiro instante do mês, no horário local. */
export function inicioDoMes({ ano, mes }: MesRef): Date {
  return new Date(ano, mes, 1);
}

/** Primeiro instante do mês seguinte (fim exclusivo do mês). */
export function fimDoMes(mes: MesRef): Date {
  return inicioDoMes(somarMeses(mes, 1));
}

export function diasNoMes({ ano, mes }: MesRef): number {
  return new Date(ano, mes + 1, 0).getDate();
}

export function estaNoMes(data: Date, mes: MesRef): boolean {
  return data.getFullYear() === mes.ano && data.getMonth() === mes.mes;
}

/** "novembro" */
export function nomeDoMes({ mes }: MesRef): string {
  return NOMES_DOS_MESES[mes];
}

/** "Novembro de 2026" */
export function rotuloDoMes(mes: MesRef): string {
  return `${capitalizar(nomeDoMes(mes))} de ${mes.ano}`;
}

/** "nov" */
export function abreviacaoDoMes(mes: MesRef): string {
  return nomeDoMes(mes).slice(0, 3);
}

/** "2026-11", para nomes de arquivo e chaves. */
export function chaveDoMes({ ano, mes }: MesRef): string {
  return `${ano}-${doisDigitos(mes + 1)}`;
}

/** "02/12/2026" */
export function formatarData(data: Date): string {
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;
}

/** "07:05" */
export function formatarHora(data: Date): string {
  return `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

/** Mesmo dia do calendário local. */
export function mesmoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

/** Chave do dia local, ex.: "2026-12-02", para agrupar. */
export function chaveDoDia(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

/**
 * Rótulo de um dia em relação a hoje: "Hoje", "Ontem" ou "Segunda-feira, 1 de dezembro"
 * (com o ano quando não for o ano de `hoje`).
 */
export function rotuloDoDia(data: Date, hoje: Date): string {
  if (mesmoDia(data, hoje)) return 'Hoje';
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (mesmoDia(data, ontem)) return 'Ontem';

  const base = `${capitalizar(DIAS_DA_SEMANA[data.getDay()])}, ${data.getDate()} de ${NOMES_DOS_MESES[data.getMonth()]}`;
  return data.getFullYear() === hoje.getFullYear() ? base : `${base} de ${data.getFullYear()}`;
}
