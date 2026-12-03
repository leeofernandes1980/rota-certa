import { StatusBar } from 'expo-status-bar';

import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Barra de status com ícones que contrastam com o tema do app: escuros no claro, claros no
 * escuro. Sem ela, o APK fica com o padrão do tema nativo do Android (ícones claros), ilegíveis
 * sobre o fundo claro; o Expo Go esconde o problema porque controla a barra por conta própria.
 *
 * Fica na raiz do app: vale para todas as telas, inclusive os modais, que no Android são telas
 * da mesma pilha e não janelas separadas.
 */
export function ThemedStatusBar() {
  const scheme = useColorScheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}
