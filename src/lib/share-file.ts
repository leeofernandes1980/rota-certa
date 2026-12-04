/**
 * Grava um arquivo de texto no cache e abre a folha de compartilhamento do sistema
 * (expo-file-system e expo-sharing, incluídos no Expo Go). Não é lógica pura: o conteúdo vem
 * pronto de funções testadas, como `gerarCsvViagens`.
 */

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export class ShareUnavailableError extends Error {
  constructor() {
    super('O compartilhamento de arquivos não está disponível neste aparelho.');
    this.name = 'ShareUnavailableError';
  }
}

/** Salva o CSV (UTF-8) no cache do app e compartilha. O sistema pode apagar o cache depois. */
export async function compartilharCsv(
  nomeArquivo: string,
  conteudo: string,
  titulo = 'Exportar viagens'
): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new ShareUnavailableError();

  const arquivo = new File(Paths.cache, nomeArquivo);
  arquivo.create({ overwrite: true });
  await arquivo.write(conteudo);

  await Sharing.shareAsync(arquivo.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: titulo,
  });
}
