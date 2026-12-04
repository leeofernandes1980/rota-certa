/**
 * Dados de demonstração (viagens, locais salvos e cotações de exemplo), gerados e apagados
 * juntos, numa transação só: ou entra tudo, ou nada. Nada aqui toca nos dados reais do usuário.
 */

import { mudancasNoBanco } from '@/db/avisos';
import type { DatabaseConnection } from '@/db/connection';
import { createPlacesRepository } from '@/db/places-repository';
import { createQuotesRepository } from '@/db/quotes-repository';
import { createTripsRepository } from '@/db/trips-repository';
import { gerarLocaisDeExemplo } from '@/lib/demo-places';
import { gerarCotacoesDeExemplo } from '@/lib/demo-quotes';
import { gerarViagensDeExemplo } from '@/lib/demo-trips';
import { getTakenUniqueTypes, type PlaceType } from '@/lib/places';

/** Tabelas com dados de exemplo (as telas abertas recarregam depois de gerar ou apagar). */
const TABELAS_DE_EXEMPLO = ['trips', 'places', 'quotes'] as const;

export type ContagemExemplos = { viagens: number; locais: number; cotacoes: number };

export async function contarDadosDeExemplo(db: DatabaseConnection): Promise<ContagemExemplos> {
  const [viagens, locais, cotacoes] = await Promise.all([
    createTripsRepository(db).contarExemplos(),
    createPlacesRepository(db).contarExemplos(),
    createQuotesRepository(db).contarExemplos(),
  ]);
  return { viagens, locais, cotacoes };
}

/**
 * Cria as viagens e os locais de exemplo. `convertidos` lista Casa/Trabalho que o usuário já
 * tinha: nesses casos o local de exemplo entrou como "Outro".
 */
export async function gerarDadosDeExemplo(
  db: DatabaseConnection,
  hoje: Date = new Date()
): Promise<ContagemExemplos & { convertidos: PlaceType[] }> {
  let resultado: ContagemExemplos & { convertidos: PlaceType[] } = {
    viagens: 0,
    locais: 0,
    cotacoes: 0,
    convertidos: [],
  };

  await db.withExclusiveTransactionAsync(async (txn) => {
    const places = createPlacesRepository(txn);
    const trips = createTripsRepository(txn);

    const { locais, convertidos } = gerarLocaisDeExemplo(getTakenUniqueTypes(await places.listar()));
    for (const local of locais) {
      await places.criar(local, { exemplo: true });
    }
    const viagens = await trips.criarVariasNaTransacao(gerarViagensDeExemplo(hoje), hoje);
    const cotacoes = await createQuotesRepository(txn).inserirVariasNaTransacao(
      gerarCotacoesDeExemplo(hoje)
    );

    resultado = { viagens, locais: locais.length, cotacoes, convertidos };
  });
  // A transação exclusiva roda em outra conexão: o listener do expo-sqlite não a vê.
  mudancasNoBanco.avisar(TABELAS_DE_EXEMPLO);

  return resultado;
}

/** Apaga as viagens, os locais e as cotações de exemplo. Retorna quantos de cada apagou. */
export async function apagarDadosDeExemplo(db: DatabaseConnection): Promise<ContagemExemplos> {
  let resultado: ContagemExemplos = { viagens: 0, locais: 0, cotacoes: 0 };

  await db.withExclusiveTransactionAsync(async (txn) => {
    const viagens = await createTripsRepository(txn).excluirExemplos();
    const locais = await createPlacesRepository(txn).excluirExemplos();
    const cotacoes = await createQuotesRepository(txn).excluirExemplos();
    resultado = { viagens, locais, cotacoes };
  });
  mudancasNoBanco.avisar(TABELAS_DE_EXEMPLO);

  return resultado;
}
