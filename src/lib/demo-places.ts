/**
 * Locais salvos de demonstração, para os prints e GIFs nunca mostrarem endereços reais.
 * Ficam em pontos PÚBLICOS de Manaus, com nome, endereço e coordenadas do OpenStreetMap
 * (conferidos no Nominatim em 03/12/2026). Lógica pura (sem React nem banco).
 *
 * Casa → Trabalho foi escolhido para a demonstração render: a rota do OSRM (6,2 km) passa pela
 * Av. Constantino Nery, um corredor crítico, e vai no sentido bairro→centro, o congestionado no
 * pico da manhã.
 */

import type { Coordinates } from '@/lib/address';
import { distanciaEmMetros } from '@/lib/geo';
import { isUniquePlaceType, type PlaceInput, type PlaceType } from '@/lib/places';

export const LOCAIS_DE_EXEMPLO: readonly PlaceInput[] = [
  {
    nome: 'Casa (exemplo)',
    tipo: 'casa',
    endereco: 'Arena da Amazônia, Avenida Constantino Nery, Flores, Manaus',
    latitude: -3.0831132,
    longitude: -60.0280052,
  },
  {
    nome: 'Trabalho (exemplo)',
    tipo: 'trabalho',
    endereco: 'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus',
    latitude: -3.1302835,
    longitude: -60.0234054,
  },
  {
    nome: 'Parque do Mindu (exemplo)',
    tipo: 'outro',
    endereco: 'Parque Municipal do Mindu, Parque Dez de Novembro, Manaus',
    latitude: -3.0810263,
    longitude: -60.0033728,
  },
];

/**
 * Locais de exemplo para criar, dado o que já está salvo. Casa e Trabalho só podem ter um local
 * cada: se o usuário já tem o seu, o de exemplo entra como "Outro" (mantendo o nome), e o tipo
 * aparece em `convertidos` para a tela avisar.
 */
export function gerarLocaisDeExemplo(tiposOcupados: readonly PlaceType[]): {
  locais: PlaceInput[];
  convertidos: PlaceType[];
} {
  const convertidos: PlaceType[] = [];
  const locais = LOCAIS_DE_EXEMPLO.map((local) => {
    if (isUniquePlaceType(local.tipo) && tiposOcupados.includes(local.tipo)) {
      convertidos.push(local.tipo);
      return { ...local, tipo: 'outro' as const };
    }
    return { ...local };
  });
  return { locais, convertidos };
}

/** Pontos a menos disso são o mesmo lugar (arredondamentos nas telas e nos links). */
const TOLERANCIA_METROS = 2;

/**
 * Se o ponto é um dos locais de exemplo. Serve para só registrar no log (ex.: o link do Uber)
 * quando ele não contém coordenadas reais do usuário.
 */
export function ehLocalDeExemplo(ponto: Coordinates): boolean {
  return LOCAIS_DE_EXEMPLO.some((local) => distanciaEmMetros(local, ponto) < TOLERANCIA_METROS);
}
