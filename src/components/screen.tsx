import type { PropsWithChildren } from 'react';
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { useTheme } from '@/hooks/use-theme';

export type ScreenProps = PropsWithChildren<{
  /** Estilo extra aplicado ao contêiner do conteúdo (dentro da rolagem). */
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * `tab` (padrão): tela de aba, sem cabeçalho e acima da barra de abas.
   * `stack`: tela do Stack com cabeçalho nativo (ex.: modais), fora das abas.
   */
  variant?: 'tab' | 'stack';
}>;

/**
 * Base de toda tela: rolagem, área segura, padding padrão e fundo do tema.
 *
 * O `ScrollView` precisa ser o primeiro filho da tela para o sistema tratar os insets:
 * - iOS: a rolagem ajusta sozinha os insets do topo, do cabeçalho, da barra de abas e do teclado.
 * - Android: o NativeTabs só aplica o inset inferior das abas e o cabeçalho do Stack cuida do
 *   topo; o restante (topo nas abas, rodapé fora delas e laterais) é aplicado aqui.
 *
 * Teclado no Android: ele fica por cima da tela, então o rodapé ganha espaço extra enquanto
 * está aberto, para os últimos campos continuarem alcançáveis.
 */
export function Screen({ children, contentStyle, variant = 'tab' }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const applyInsets = Platform.OS !== 'ios';
  const keyboardHeight = useKeyboardHeight(applyInsets);
  const inStack = variant === 'stack';

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: theme.background }]}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[
        styles.scrollContent,
        applyInsets && {
          paddingTop: (inStack ? 0 : insets.top) + Spacing.four,
          paddingLeft: insets.left + Spacing.three,
          paddingRight: insets.right + Spacing.three,
          paddingBottom: (inStack ? insets.bottom : 0) + Spacing.four + keyboardHeight,
        },
      ]}>
      <View style={[styles.content, contentStyle]}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    paddingHorizontal: Spacing.three,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
  },
});
