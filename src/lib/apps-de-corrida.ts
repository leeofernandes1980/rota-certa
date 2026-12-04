/**
 * Atalhos para conferir o preço real nos apps de corrida (Uber, 99, inDrive). Só abre os apps:
 * nada de API de preço nem raspagem (os termos da API do Uber proíbem usá-la para comparar
 * preços com concorrentes). Lógica pura: quem chama passa as funções do aparelho.
 *
 * - Uber: link universal com origem e destino preenchidos, sem `client_id` (o repositório é
 *   público e o Uber não permite expor credenciais em código aberto).
 * - 99 e inDrive: não publicam um link com destino. O endereço do destino vai para a área de
 *   transferência e o app é aberto pelo pacote (Android) para o usuário colar.
 */

import { formatCoordinates, type Coordinates } from '@/lib/address';
import { confirmarUmaVez, type Armazenamento, type Confirmar } from '@/lib/aviso-unico';
import { isValidCoordinates } from '@/lib/geo';
import type { ComparisonRoute } from '@/lib/route-endpoints';

// ---------------------------------------------------------------------------
// Apps
// ---------------------------------------------------------------------------

export const APPS_DE_CORRIDA = ['uber', '99', 'indrive'] as const;
export type AppDeCorridaId = (typeof APPS_DE_CORRIDA)[number];

export type AppDeCorrida = {
  id: AppDeCorridaId;
  nome: string;
  /** Artigo do nome nas frases: "o Uber", "a 99", "o inDrive". */
  artigo: 'o' | 'a';
  /** Pacote na Google Play (conferido em 04/12/2026). */
  androidPackage: string;
  /** `link`: abre com origem e destino; `copiar`: copia o destino e abre o app. */
  abertura: 'link' | 'copiar';
};

export const APPS: Record<AppDeCorridaId, AppDeCorrida> = {
  uber: { id: 'uber', nome: 'Uber', artigo: 'o', androidPackage: 'com.ubercab', abertura: 'link' },
  '99': { id: '99', nome: '99', artigo: 'a', androidPackage: 'com.taxis99', abertura: 'copiar' },
  indrive: {
    id: 'indrive',
    nome: 'inDrive',
    artigo: 'o',
    androidPackage: 'sinet.startup.inDriver',
    abertura: 'copiar',
  },
};

/** Apps marcados nos Ajustes de quem nunca escolheu. */
export const APPS_PADRAO: readonly AppDeCorridaId[] = ['uber', '99'];

export function isAppDeCorridaId(value: unknown): value is AppDeCorridaId {
  return typeof value === 'string' && (APPS_DE_CORRIDA as readonly string[]).includes(value);
}

/**
 * Lista de apps salva: só ids válidos, sem repetição, na ordem de `APPS_DE_CORRIDA`. `null` se o
 * valor não for uma lista (aí vale o padrão).
 */
export function normalizarApps(value: unknown): AppDeCorridaId[] | null {
  if (!Array.isArray(value)) return null;
  return APPS_DE_CORRIDA.filter((id) => value.includes(id));
}

/** Liga ou desliga um app na lista, mantendo a ordem de `APPS_DE_CORRIDA`. */
export function alternarApp(
  apps: readonly AppDeCorridaId[],
  id: AppDeCorridaId
): AppDeCorridaId[] {
  const set = new Set(apps);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  return APPS_DE_CORRIDA.filter((item) => set.has(item));
}

// ---------------------------------------------------------------------------
// Pontos
// ---------------------------------------------------------------------------

/** Ponto fixo da corrida: coordenadas, nome para mostrar e endereço por extenso (se houver). */
export type PontoFixo = Coordinates & { nome: string; endereco: string | null };

/** Origem: a localização atual (o app de corrida descobre sozinho) ou um ponto fixo. */
export type OrigemCorrida = { tipo: 'atual' } | ({ tipo: 'ponto' } & PontoFixo);

function limpar(texto: string | null | undefined): string {
  return texto?.replace(/\s+/g, ' ').trim() ?? '';
}

/**
 * Origem e destino da corrida a partir da rota que a Comparar recebeu, ou `null` sem
 * coordenadas. "Minha localização" vira origem `atual`: as coordenadas do aparelho não vão para
 * o app de corrida, que descobre a posição sozinho.
 */
export function pontosDaCorrida(
  rota: ComparisonRoute
): { origem: OrigemCorrida; destino: PontoFixo } | null {
  if (!rota.trajeto) return null;
  const origem: OrigemCorrida = rota.origemAtual
    ? { tipo: 'atual' }
    : { tipo: 'ponto', ...rota.trajeto.origem, nome: rota.origemNome, endereco: rota.origemEndereco };
  const destino: PontoFixo = {
    ...rota.trajeto.destino,
    nome: rota.destinoNome,
    endereco: rota.destinoEndereco,
  };
  return { origem, destino };
}

// ---------------------------------------------------------------------------
// Uber
// ---------------------------------------------------------------------------

export const UBER_LINK_BASE = 'https://m.uber.com/ul/';

/** 6 casas decimais ≈ 0,1 m, sempre com ponto decimal (nunca a vírgula do pt-BR). */
function coordenada(valor: number): string {
  return valor.toFixed(6);
}

/** `chave=valor` com o valor codificado; a chave fica literal, com os colchetes. */
function parametro(chave: string, valor: string): string {
  return `${chave}=${encodeURIComponent(valor)}`;
}

function parametrosDoPonto(prefixo: 'pickup' | 'dropoff', ponto: PontoFixo): string[] {
  const nome = limpar(ponto.nome);
  const endereco = limpar(ponto.endereco);
  return [
    parametro(`${prefixo}[latitude]`, coordenada(ponto.latitude)),
    parametro(`${prefixo}[longitude]`, coordenada(ponto.longitude)),
    // O destino só aparece no app do Uber com um apelido ou um endereço.
    parametro(`${prefixo}[nickname]`, nome || endereco || formatCoordinates(ponto)),
    ...(endereco ? [parametro(`${prefixo}[formatted_address]`, endereco)] : []),
  ];
}

/**
 * Link universal do Uber com a origem e o destino preenchidos: abre o app, se instalado, ou o
 * site. "Minha localização" vira `pickup=my_location`. `null` se alguma coordenada for inválida.
 */
export function buildUberUrl(origem: OrigemCorrida, destino: PontoFixo): string | null {
  if (!isValidCoordinates(destino)) return null;
  if (origem.tipo === 'ponto' && !isValidCoordinates(origem)) return null;

  const pickup =
    origem.tipo === 'atual' ? [parametro('pickup', 'my_location')] : parametrosDoPonto('pickup', origem);
  return [`${UBER_LINK_BASE}?action=setPickup`, ...pickup, ...parametrosDoPonto('dropoff', destino)].join(
    '&'
  );
}

// ---------------------------------------------------------------------------
// 99 e inDrive
// ---------------------------------------------------------------------------

/**
 * O que vai para a área de transferência: o endereço do destino; sem ele, o nome com a cidade
 * (ex.: "Trabalho, Manaus"), para o app de corrida achar o lugar; sem cidade conhecida (ou sem
 * nome), `null`: não copia nada, porque o nome sozinho ("Casa") levaria a um lugar errado.
 */
export function textoDoDestino(destino: PontoFixo, cidade: string | null): string | null {
  const endereco = limpar(destino.endereco);
  if (endereco) return endereco;
  const nome = limpar(destino.nome);
  const nomeDaCidade = limpar(cidade);
  return nome && nomeDaCidade ? `${nome}, ${nomeDaCidade}` : null;
}

/** "no Uber", "na 99", "no inDrive". */
export function noApp(app: AppDeCorrida): string {
  return `${app.artigo === 'a' ? 'na' : 'no'} ${app.nome}`;
}

/**
 * Tempo na tela dos avisos de cópia: mais longo que o padrão, para dar tempo de ler o endereço
 * e a instrução antes de trocar de app (o leitor de tela também anuncia o texto).
 */
export const DURACAO_AVISO_COPIA_MS = 10_000;

/** Endereço com no máximo `max` caracteres: as duas primeiras partes, cortadas com "…". */
export function resumirEndereco(texto: string, max = 48): string {
  const partes = limpar(texto)
    .split(',')
    .map((parte) => parte.trim())
    .filter(Boolean);
  const resumo = partes.slice(0, 2).join(', ');
  return resumo.length <= max ? resumo : `${resumo.slice(0, max - 1).trimEnd()}…`;
}

/**
 * "Endereço copiado: Teatro Amazonas, Largo de São Sebastião. Toque em “Para onde?” e cole."
 * No iOS o app não abre sozinho: a mensagem diz para abri-lo.
 */
export function mensagemEnderecoCopiado(texto: string, app: AppDeCorrida, plataforma: string): string {
  const inicio = `Endereço copiado: ${resumirEndereco(texto)}.`;
  if (plataforma === 'android') return `${inicio} Toque em “Para onde?” e cole.`;
  return `${inicio} Abra ${app.artigo} ${app.nome}, toque em “Para onde?” e cole.`;
}

/** Sem endereço para copiar: o usuário digita o destino no app. */
export function mensagemSemEndereco(app: AppDeCorrida): string {
  return `Endereço do destino desconhecido: digite o destino ${noApp(app)}.`;
}

export function paginaNaPlayStore(app: AppDeCorrida): string {
  return `https://play.google.com/store/apps/details?id=${app.androidPackage}`;
}

// ---------------------------------------------------------------------------
// Abrir
// ---------------------------------------------------------------------------

export const AVISO_APPS_DE_CORRIDA = 'A origem e o destino serão enviados ao app escolhido.';

const CHAVE_AVISO_APPS_DE_CORRIDA = 'aviso-apps-de-corrida.v1';

export type AbrirAppDeCorrida = {
  app: AppDeCorrida;
  origem: OrigemCorrida;
  destino: PontoFixo;
  plataforma: string;
  /** Cidade da viagem (ex.: "Manaus"), para completar o nome quando falta o endereço. */
  cidade: string | null;
  armazenamento: Armazenamento;
  confirmar: Confirmar;
  /** Copia o texto para a área de transferência. */
  copiar: (texto: string) => Promise<unknown>;
  /** Mostra uma mensagem curta ao usuário. */
  avisar: (mensagem: string) => void;
  /** Abre um app Android pelo pacote; lança erro se não conseguir. */
  abrirPacote: (pacote: string) => void;
  abrirUrl: (url: string) => Promise<unknown>;
  /**
   * Chamado depois do aceite e antes de abrir o outro app. Antes, e não depois: o Android pode
   * mandar o Rota Certa para o segundo plano antes de a abertura terminar.
   */
  aoAbrir?: () => void;
};

/**
 * - `cancelado`: o usuário não aceitou o aviso.
 * - `link`: abriu o link do Uber.
 * - `app` / `loja`: abriu o app (ou a loja, se não estiver instalado), com o destino copiado
 *   ou, sem endereço, com o aviso para digitar.
 * - `copiado`: copiou o destino, sem abrir nada (iOS).
 * - `sem-endereco`: só avisou para digitar o destino, sem abrir nada (iOS).
 */
export type ResultadoAbertura = 'cancelado' | 'link' | 'app' | 'loja' | 'copiado' | 'sem-endereco';

/**
 * Abre o app de corrida para conferir o preço. Antes da primeira vez, avisa que a origem e o
 * destino serão enviados.
 */
export async function abrirAppDeCorrida(opcoes: AbrirAppDeCorrida): Promise<ResultadoAbertura> {
  const { app, origem, destino, plataforma, armazenamento, confirmar } = opcoes;

  const aceito = await confirmarUmaVez(
    armazenamento,
    CHAVE_AVISO_APPS_DE_CORRIDA,
    AVISO_APPS_DE_CORRIDA,
    confirmar
  );
  if (!aceito) return 'cancelado';
  opcoes.aoAbrir?.();

  if (app.abertura === 'link') {
    const url = buildUberUrl(origem, destino);
    if (!url) throw new Error('Coordenadas inválidas para abrir o app de corrida.');
    await opcoes.abrirUrl(url);
    return 'link';
  }

  const texto = textoDoDestino(destino, opcoes.cidade);
  if (texto === null) {
    opcoes.avisar(mensagemSemEndereco(app));
    if (plataforma !== 'android') return 'sem-endereco';
  } else {
    await opcoes.copiar(texto);
    opcoes.avisar(mensagemEnderecoCopiado(texto, app, plataforma));
    if (plataforma !== 'android') return 'copiado';
  }

  try {
    opcoes.abrirPacote(app.androidPackage);
    return 'app';
  } catch {
    // Não instalado (ou não visível para este app): abre a loja.
  }
  await opcoes.abrirUrl(paginaNaPlayStore(app));
  return 'loja';
}
