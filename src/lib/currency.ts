/** Valores em reais formatados com Intl (pt-BR). Lógica pura. */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const TWO_DECIMALS = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Arredonda para centavos pela representação decimal do número, como se faz no papel:
 * `20.025` → `2003`. Multiplicar direto erraria nos meios-centavos, porque `20.025` em binário
 * vale `20.02499999…` e `Math.round(20.025 * 100)` dá `2002`. Deslocar a vírgula no texto
 * (`"20.025e2"`) evita esse erro. Números em notação científica (muito pequenos ou muito
 * grandes) não têm meio-centavo ambíguo e usam a conta direta.
 */
export function centavos(valor: number): number {
  const texto = String(valor);
  return texto.includes('e') ? Math.round(valor * 100) : Math.round(Number(`${texto}e2`));
}

/** `12.3` → `"R$ 12,30"`; `1234.5` → `"R$ 1.234,50"` (o espaço após "R$" é inquebrável). */
export function formatarReais(valor: number): string {
  if (!Number.isFinite(valor)) return '—';
  return BRL.format(centavos(valor) / 100);
}

/**
 * Faixa para o leitor de tela: `"de R$ 20,03 a R$ 27,81"` (o traço não é lido bem). Se os dois
 * arredondarem para o mesmo centavo, um valor só.
 */
export function descreverFaixaReais(minimo: number, maximo: number): string {
  if (centavos(minimo) === centavos(maximo)) return formatarReais(minimo);
  return `de ${formatarReais(minimo)} a ${formatarReais(maximo)}`;
}

/**
 * Faixa de valores: `"R$ 20,03 – 27,81"`. Se os dois arredondarem para o mesmo centavo,
 * mostra um valor só.
 */
export function formatarFaixaReais(minimo: number, maximo: number): string {
  if (!Number.isFinite(minimo) || !Number.isFinite(maximo)) return '—';
  if (centavos(minimo) === centavos(maximo)) return formatarReais(minimo);
  return `${formatarReais(minimo)} – ${TWO_DECIMALS.format(centavos(maximo) / 100)}`;
}
