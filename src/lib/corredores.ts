/**
 * Corredores críticos no caminho: compara os nomes das ruas da rota com a lista da cidade
 * (src/constants/cidades.ts). Lógica pura.
 */

import type { Cidade, CorredorCritico } from '@/constants/cidades';
import { withoutAccents } from '@/lib/address';

/** Abreviações comuns em nomes de vias, por extenso. */
const ABREVIACOES: Record<string, string> = {
  cel: 'coronel',
  dr: 'doutor',
  gal: 'general',
  gen: 'general',
  gov: 'governador',
  pres: 'presidente',
  prof: 'professor',
};

/**
 * Nome de avenida para comparação: sem acentos, maiúsculas, pontuação e o prefixo "Av."/"Avenida",
 * com as abreviações por extenso. `"AV. GOV. JOSÉ LINDÔSO"` → `"governador jose lindoso"`.
 *
 * Outros tipos de via ficam no nome: "Rua Djalma Batista" não é a Av. Djalma Batista.
 */
export function normalizarVia(nome: string): string {
  const palavras = withoutAccents(nome)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ');
  if (palavras.length > 1 && /^(av|ave|avenida)$/.test(palavras[0])) palavras.shift();
  return palavras.map((palavra) => ABREVIACOES[palavra] ?? palavra).join(' ');
}

/** Corredores críticos da cidade por onde a rota passa, na ordem da rota. */
export function corredoresDaRota(
  ruas: readonly string[],
  cidade: Cidade | null
): CorredorCritico[] {
  if (!cidade) return [];

  const encontrados = new Set<CorredorCritico>();
  for (const rua of ruas) {
    const via = normalizarVia(rua);
    const corredor = cidade.corredores.find(({ nome, outrosNomes }) =>
      [nome, ...outrosNomes].some((candidato) => normalizarVia(candidato) === via)
    );
    if (corredor) encontrados.add(corredor);
  }
  return [...encontrados];
}

/** Corredores da cidade pelos ids (na ordem dos ids); ids desconhecidos são ignorados. */
export function corredoresPorId(ids: readonly string[], cidade: Cidade | null): CorredorCritico[] {
  return ids.flatMap((id) => cidade?.corredores.find((corredor) => corredor.id === id) ?? []);
}

/** `["a", "b", "c"]` → `"a, b e c"`. */
function enumerar(itens: readonly string[]): string {
  return itens.length < 2
    ? itens.join('')
    : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/**
 * Aviso dos corredores no caminho, ou `null` se não houver nenhum. No pico é uma frase completa;
 * fora dele, uma menção curta.
 */
export function avisoDeCorredores(
  corredores: readonly CorredorCritico[],
  emPico: boolean
): string | null {
  if (corredores.length === 0) return null;

  const fontes = enumerar([...new Set(corredores.map(({ fonte }) => fonte.curta))]);
  if (!emPico) {
    const nomes = enumerar(corredores.map(({ nome }) => nome));
    return `No caminho: ${nomes}, com trânsito intenso no pico (fonte: ${fontes})`;
  }

  const trecho = enumerar(corredores.map(({ nome }) => `pela ${nome}`));
  const corredor = corredores.length > 1 ? 'corredores' : 'corredor';
  return `Sua rota passa ${trecho}, ${corredor} com trânsito intenso no pico (fonte: ${fontes}).`;
}
