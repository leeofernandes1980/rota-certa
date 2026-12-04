/**
 * Aviso de mudanças que o `addDatabaseChangeListener` do expo-sqlite não percebe. Lógica pura.
 *
 * O listener do expo-sqlite vem do update hook do SQLite, na conexão aberta pelo app. Ele não
 * dispara em dois casos que o app usa:
 * - transações de `withExclusiveTransactionAsync`, que rodam numa **outra conexão** (gerar e
 *   apagar dados de exemplo, em src/db/demo-data.ts);
 * - `DELETE FROM tabela` sem `WHERE`, que o SQLite executa pela otimização de truncate, sem
 *   chamar o update hook (excluir todas as cotações).
 * Nesses casos, quem grava chama `mudancasNoBanco.avisar([...])` depois de concluir, e as telas
 * recarregam como se o listener tivesse disparado (ver `ouvirTabela` em src/db/ouvir-tabela.ts).
 */

export type TabelaObservada = 'trips' | 'places' | 'quotes';

export type OuvinteDeMudancas = (tabelas: ReadonlySet<TabelaObservada>) => void;

export type AvisoDeMudancas = {
  /** Passa a ouvir os avisos; devolve a função que para de ouvir. */
  ouvir(ouvinte: OuvinteDeMudancas): () => void;
  /** Avisa todos os ouvintes de que as tabelas mudaram. */
  avisar(tabelas: readonly TabelaObservada[]): void;
};

export function criarAvisoDeMudancas(): AvisoDeMudancas {
  const ouvintes = new Set<OuvinteDeMudancas>();
  return {
    ouvir(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
    avisar(tabelas) {
      if (tabelas.length === 0) return;
      const mudaram = new Set(tabelas);
      // Cópia: um ouvinte pode parar de ouvir durante o aviso.
      for (const ouvinte of [...ouvintes]) {
        // Um ouvinte com erro não impede os outros de recarregar.
        try {
          ouvinte(mudaram);
        } catch (error) {
          console.warn('Falha ao avisar uma tela sobre mudanças no banco.', error);
        }
      }
    },
  };
}

/** O aviso usado pelo app (uma instância só, como o banco). */
export const mudancasNoBanco = criarAvisoDeMudancas();
