import { addDatabaseChangeListener } from 'expo-sqlite';

import { mudancasNoBanco, type TabelaObservada } from '@/db/avisos';

/**
 * Chama `aoMudar` quando a tabela muda: pelo listener do expo-sqlite (gravações comuns) ou pelo
 * aviso do app (transações exclusivas e exclusões em massa, ver src/db/avisos.ts). Devolve a
 * função que para de ouvir os dois.
 */
export function ouvirTabela(tabela: TabelaObservada, aoMudar: () => void): () => void {
  const listener = addDatabaseChangeListener((event) => {
    if (event.tableName === tabela) aoMudar();
  });
  const pararAviso = mudancasNoBanco.ouvir((tabelas) => {
    if (tabelas.has(tabela)) aoMudar();
  });
  return () => {
    listener.remove();
    pararAviso();
  };
}
