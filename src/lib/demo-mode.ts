/**
 * Modo demonstração: liga a seção "Dados de demonstração" dos Ajustes fora do desenvolvimento.
 * No APK de vitrine, vem da variável `EXPO_PUBLIC_MODO_DEMO=true` do ambiente `preview` do EAS
 * (o ambiente `production` não a define, então a loja nunca mostra a seção).
 */

/** Só o texto exato "true" liga o modo (sem espaços nem maiúsculas). */
export function modoDemoAtivo(valor: string | undefined): boolean {
  return valor === 'true';
}

/** A seção de dados de demonstração aparece em desenvolvimento ou no modo demonstração. */
export function mostrarDadosDeDemonstracao(desenvolvimento: boolean, valorModoDemo: string | undefined): boolean {
  return desenvolvimento || modoDemoAtivo(valorModoDemo);
}
