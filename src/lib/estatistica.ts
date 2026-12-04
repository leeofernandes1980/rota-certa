/**
 * Estatística pequena para a calibração das tarifas, sem dependências: mediana, MAD, mínimos
 * quadrados (com e sem restrição de sinal) e número de condição. Lógica pura.
 *
 * Os problemas aqui têm no máximo 3 parâmetros e algumas dezenas de pontos, então as equações
 * normais (XᵀX β = Xᵀy) com eliminação de Gauss são suficientes e simples de conferir.
 */

/** Mediana; `null` para lista vazia. */
export function mediana(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 1 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

/** Média; `null` para lista vazia. */
export function media(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

/**
 * Fator que transforma o MAD em estimativa do desvio-padrão quando os dados são normais
 * (1 / Φ⁻¹(3/4)). Assim "3 MAD" equivale a cerca de 3 desvios-padrão.
 */
export const FATOR_MAD_NORMAL = 1.4826;

/** Desvio absoluto mediano (escalonado para o desvio-padrão); `null` para lista vazia. */
export function madEscalonado(valores: readonly number[]): number | null {
  const centro = mediana(valores);
  if (centro === null) return null;
  const desvios = valores.map((valor) => Math.abs(valor - centro));
  return FATOR_MAD_NORMAL * (mediana(desvios) ?? 0);
}

/**
 * Índices dos valores fora de `centro ± limite × dispersão`. A dispersão tem um piso para que,
 * com dados quase perfeitos (MAD perto de zero), um desvio minúsculo não vire outlier.
 */
export function indicesForaDoIntervalo(
  valores: readonly number[],
  limite: number,
  pisoDaDispersao: number
): number[] {
  const centro = mediana(valores);
  const dispersao = madEscalonado(valores);
  if (centro === null || dispersao === null) return [];
  const raio = limite * Math.max(dispersao, pisoDaDispersao);
  return valores.flatMap((valor, indice) => (Math.abs(valor - centro) > raio ? [indice] : []));
}

// ---------------------------------------------------------------------------
// Álgebra linear pequena
// ---------------------------------------------------------------------------

export type Matriz = readonly (readonly number[])[];

/** Pivô abaixo disto é tratado como zero (sistema singular). */
const EPSILON_PIVO = 1e-12;

/** Resolve A x = b por eliminação de Gauss com pivoteamento parcial; `null` se singular. */
export function resolverSistema(a: Matriz, b: readonly number[]): number[] | null {
  const n = b.length;
  const m = a.map((linha, i) => [...linha, b[i]]);
  const escala = Math.max(1, ...a.flat().map(Math.abs));

  for (let coluna = 0; coluna < n; coluna += 1) {
    let pivo = coluna;
    for (let linha = coluna + 1; linha < n; linha += 1) {
      if (Math.abs(m[linha][coluna]) > Math.abs(m[pivo][coluna])) pivo = linha;
    }
    if (Math.abs(m[pivo][coluna]) <= EPSILON_PIVO * escala) return null;
    [m[coluna], m[pivo]] = [m[pivo], m[coluna]];

    for (let linha = coluna + 1; linha < n; linha += 1) {
      const fator = m[linha][coluna] / m[coluna][coluna];
      for (let k = coluna; k <= n; k += 1) m[linha][k] -= fator * m[coluna][k];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let linha = n - 1; linha >= 0; linha -= 1) {
    let soma = m[linha][n];
    for (let k = linha + 1; k < n; k += 1) soma -= m[linha][k] * x[k];
    x[linha] = soma / m[linha][linha];
  }
  return x;
}

/** XᵀX e Xᵀy. */
function equacoesNormais(x: Matriz, y: readonly number[]): { xtx: number[][]; xty: number[] } {
  const p = x[0]?.length ?? 0;
  const xtx = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const xty = new Array<number>(p).fill(0);
  x.forEach((linha, i) => {
    for (let a = 0; a < p; a += 1) {
      xty[a] += linha[a] * y[i];
      for (let b = 0; b < p; b += 1) xtx[a][b] += linha[a] * linha[b];
    }
  });
  return { xtx, xty };
}

/** Mínimos quadrados comuns (β que minimiza ‖Xβ − y‖²); `null` se as colunas forem dependentes. */
export function minimosQuadrados(x: Matriz, y: readonly number[]): number[] | null {
  if (x.length === 0) return null;
  const { xtx, xty } = equacoesNormais(x, y);
  return resolverSistema(xtx, xty);
}

/** Soma dos quadrados dos resíduos y − Xβ. */
export function somaDosQuadrados(x: Matriz, y: readonly number[], beta: readonly number[]): number {
  return x.reduce((soma, linha, i) => {
    const previsto = linha.reduce((acc, valor, j) => acc + valor * beta[j], 0);
    return soma + (y[i] - previsto) ** 2;
  }, 0);
}

/**
 * Mínimos quadrados com todos os coeficientes ≥ 0, pelo método dos **subconjuntos ativos
 * exaustivos**: para cada subconjunto de colunas livres (as outras fixas em zero), resolve os
 * mínimos quadrados comuns; das soluções viáveis (todos ≥ 0), fica a de menor erro. Com p
 * parâmetros são 2^p sistemas (8 para p = 3), e o resultado é o ótimo exato do problema com
 * restrição: o ótimo é a solução comum sobre o seu próprio conjunto de coeficientes positivos,
 * e por isso está entre os candidatos.
 */
export function minimosQuadradosNaoNegativos(x: Matriz, y: readonly number[]): number[] {
  const p = x[0]?.length ?? 0;
  let melhor: { beta: number[]; erro: number } = {
    beta: new Array<number>(p).fill(0),
    erro: somaDosQuadrados(x, y, new Array<number>(p).fill(0)),
  };

  for (let mascara = 1; mascara < 1 << p; mascara += 1) {
    const livres = Array.from({ length: p }, (_, j) => j).filter((j) => mascara & (1 << j));
    const parcial = minimosQuadrados(
      x.map((linha) => livres.map((j) => linha[j])),
      y
    );
    if (!parcial || parcial.some((valor) => valor < 0)) continue;

    const beta = new Array<number>(p).fill(0);
    livres.forEach((j, k) => {
      beta[j] = parcial[k];
    });
    const erro = somaDosQuadrados(x, y, beta);
    if (erro < melhor.erro) melhor = { beta, erro };
  }
  return melhor.beta;
}

/** Autovalores de uma matriz simétrica, pelo método de Jacobi (matrizes pequenas). */
export function autovaloresSimetrica(matriz: Matriz): number[] {
  const n = matriz.length;
  const a = matriz.map((linha) => [...linha]);

  for (let varredura = 0; varredura < 100; varredura += 1) {
    let foraDaDiagonal = 0;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) foraDaDiagonal += a[i][j] ** 2;
    }
    if (foraDaDiagonal < 1e-22) break;

    for (let p = 0; p < n; p += 1) {
      for (let q = p + 1; q < n; q += 1) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k += 1) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k += 1) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
      }
    }
  }
  return a.map((linha, i) => linha[i]);
}

/**
 * Número de condição (norma 2) da matriz de projeto X com cada coluna **padronizada para norma
 * 1** (equilíbrio de colunas): √(λmax/λmin) de XᵀX. A padronização tira o efeito das unidades
 * (km e minutos) e deixa só a dependência entre as colunas: perto de 1, colunas independentes;
 * muito alto, colunas quase proporcionais (ex.: minutos sempre ≈ 2 × km). `Infinity` se alguma
 * coluna for nula ou se as colunas forem dependentes. (A coluna constante, da bandeirada, não
 * pode ser centrada; por isso a padronização é pela norma, e não pela média e desvio.)
 */
export function numeroDeCondicao(x: Matriz): number {
  const p = x[0]?.length ?? 0;
  if (x.length < p || p === 0) return Infinity;
  const normas = Array.from({ length: p }, (_, j) => Math.sqrt(x.reduce((s, linha) => s + linha[j] ** 2, 0)));
  if (normas.some((norma) => norma === 0)) return Infinity;

  const padronizada = x.map((linha) => linha.map((valor, j) => valor / normas[j]));
  const { xtx } = equacoesNormais(padronizada, new Array<number>(x.length).fill(0));
  const autovalores = autovaloresSimetrica(xtx);
  const maior = Math.max(...autovalores);
  const menor = Math.min(...autovalores);
  if (menor <= maior * 1e-14) return Infinity;
  return Math.sqrt(maior / menor);
}
