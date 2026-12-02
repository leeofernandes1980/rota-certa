/**
 * Configuração por cidade: centro de referência, horários de pico, corredores críticos e app de
 * previsão de ônibus. Cada dado traz a fonte.
 *
 * Para incluir uma cidade, acrescente um item em `CIDADES`. Viagens fora das cidades
 * configuradas usam o comportamento geral: pico sem sentido, sem aviso de corredores e sem o
 * atalho do app de ônibus.
 */

import type { Coordinates } from '@/lib/address';

export type Fonte = {
  /** Como aparece nas telas (ex.: "SEINFRA/AM"). */
  curta: string;
  /** Referência por extenso, para a documentação. */
  completa: string;
};

/** Estudo da Secretaria de Infraestrutura do Amazonas sobre a mobilidade em Manaus. */
export const FONTE_SEINFRA_AM: Fonte = {
  curta: 'SEINFRA/AM',
  completa: 'Estudo de Mobilidade Urbana – Manaus/AM. SEINFRA/AM, 2025.',
};

export const FONTE_OSM: Fonte = {
  curta: 'OpenStreetMap',
  completa: '© colaboradores do OpenStreetMap (openstreetmap.org/copyright).',
};

/** Para onde a viagem vai: em direção ao centro ou se afastando dele. */
export type SentidoViagem = 'centro' | 'bairro';

export type PeriodoDoPico = 'manha' | 'tarde';

export type PicoDaCidade = {
  /** Horário usual, em "HH:MM" (o início entra no pico e o fim não). */
  inicio: string;
  fim: string;
  /** Sentido em que o congestionamento é maior; o outro é o contrafluxo. */
  sentidoCongestionado: SentidoViagem;
  fonte: Fonte;
};

export type CorredorCritico = {
  id: string;
  /** Nome para exibir. As frases usam "pela", então a via deve ser feminina ("Av. …"). */
  nome: string;
  /** Outros nomes da mesma via no mapa, além de `nome` (a comparação ignora acentos e "Av."). */
  outrosNomes: readonly string[];
  fonte: Fonte;
};

/** App de previsão de ônibus em tempo real, aberto por fora (sem integração de dados). */
export type AppDeOnibus = {
  nome: string;
  /** Pacote na Google Play. */
  androidPackage: string;
  /** Número do app na App Store. */
  appStoreId: string;
};

export type Cidade = {
  id: string;
  nome: string;
  centro: Coordinates & { nome: string; fonte: Fonte };
  /** A configuração vale para viagens com origem e destino até esta distância do centro. */
  raioMetros: number;
  picos: Record<PeriodoDoPico, PicoDaCidade>;
  corredores: readonly CorredorCritico[];
  appDeOnibus: AppDeOnibus | null;
};

export const MANAUS: Cidade = {
  id: 'manaus',
  nome: 'Manaus',
  // Teatro Amazonas. O estudo fala em "centro" sem dar um ponto; a coordenada vem do mapa.
  centro: {
    nome: 'Centro histórico',
    latitude: -3.1302835,
    longitude: -60.0234054,
    fonte: FONTE_OSM,
  },
  // Cobre a área urbana: os bairros mais distantes ficam a cerca de 20 km do centro.
  raioMetros: 25_000,
  picos: {
    manha: {
      inicio: '07:00',
      fim: '09:00',
      sentidoCongestionado: 'centro',
      fonte: FONTE_SEINFRA_AM,
    },
    tarde: {
      inicio: '17:00',
      fim: '19:00',
      sentidoCongestionado: 'bairro',
      fonte: FONTE_SEINFRA_AM,
    },
  },
  corredores: [
    {
      id: 'djalma-batista',
      nome: 'Av. Djalma Batista',
      outrosNomes: [],
      fonte: FONTE_SEINFRA_AM,
    },
    {
      id: 'constantino-nery',
      nome: 'Av. Constantino Nery',
      outrosNomes: [],
      fonte: FONTE_SEINFRA_AM,
    },
    {
      id: 'torquato-tapajos',
      nome: 'Av. Torquato Tapajós',
      outrosNomes: [],
      fonte: FONTE_SEINFRA_AM,
    },
    {
      // O estudo cita o "Trecho das Flores". No mapa, o nome vale para a avenida inteira (não dá
      // para separar o trecho) e "Avenida das Flores" é outra via, que não entra aqui.
      id: 'governador-jose-lindoso',
      nome: 'Av. Governador José Lindoso',
      outrosNomes: [],
      fonte: FONTE_SEINFRA_AM,
    },
    {
      id: 'max-teixeira',
      nome: 'Av. Max Teixeira',
      // Grafia alternativa registrada no OpenStreetMap.
      outrosNomes: ['Max Texeira'],
      fonte: FONTE_SEINFRA_AM,
    },
  ],
  appDeOnibus: {
    nome: 'Cadê Meu Ônibus',
    androidPackage: 'solucoes.zeno.sinetram',
    appStoreId: '1146645203',
  },
};

export const CIDADES: readonly Cidade[] = [MANAUS];
