import type { PropsWithChildren } from 'react';
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ScreenProps = PropsWithChildren<{
  /** Estilo extra aplicado ao contêiner do conteúdo (dentro da rolagem). */
  contentStyle?: StyleProp<ViewStyle>;
}>;

/**
 * Base de toda tela de aba: rolagem, área segura, padding padrão e fundo do tema.
 *
 * O `ScrollView` precisa ser o primeiro filho da tela para o NativeTabs tratar os insets:
 * - iOS: o NativeTabs ajusta sozinho os insets (topo e barra de abas) do primeiro ScrollView.
 * - Android: o NativeTabs só aplica o inset inferior; topo e laterais são aplicados aqui.
 */
export function Screen({ children, contentStyle }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const applyInsets = Platform.OS !== 'ios';

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: theme.background }]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.scrollContent,
        applyInsets && {
          paddingTop: insets.top + Spacing.four,
          paddingLeft: insets.left + Spacing.three,
          paddingRight: insets.right + Spacing.three,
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
