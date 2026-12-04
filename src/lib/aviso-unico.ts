/**
 * Aviso que só aparece até o usuário aceitar uma vez (ex.: "A origem e o destino serão enviados
 * ao Google Maps."). Lógica pura: quem chama passa o armazenamento e a forma de perguntar.
 */

/** Armazenamento de chave e valor (expo-sqlite/kv-store no app). */
export type Armazenamento = {
  getItemAsync(chave: string): Promise<string | null>;
  setItemAsync(chave: string, valor: string): Promise<void>;
};

/** Mostra o aviso e devolve se o usuário quis continuar. */
export type Confirmar = (aviso: string) => Promise<boolean>;

/**
 * Devolve se pode seguir: `true` se o aviso já foi aceito antes ou se o usuário aceitou agora.
 * O aviso só deixa de aparecer depois de aceito.
 */
export async function confirmarUmaVez(
  armazenamento: Armazenamento,
  chave: string,
  aviso: string,
  confirmar: Confirmar
): Promise<boolean> {
  // Sem conseguir ler, avisa de novo: é melhor repetir o aviso que enviar sem avisar.
  const aceito = await armazenamento.getItemAsync(chave).catch(() => null);
  if (aceito) return true;
  if (!(await confirmar(aviso))) return false;
  // Se não salvar, o aviso só aparece de novo na próxima vez.
  await armazenamento.setItemAsync(chave, 'aceito').catch(() => {});
  return true;
}
