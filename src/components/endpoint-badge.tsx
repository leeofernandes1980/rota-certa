import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type EndpointBadgeProps = {
  /** Origem aparece como "A" (cor principal) e destino como "B" (cor do texto). */
  ponto: 'origem' | 'destino';
  size?: number;
};

/** Selo redondo "A"/"B" usado no mapa, no cartão da rota e no seletor da tela inicial. */
export function EndpointBadge({ ponto, size = 28 }: EndpointBadgeProps) {
  const theme = useTheme();
  const isOrigin = ponto === 'origem';

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: isOrigin ? theme.primary : theme.text,
          borderColor: theme.background,
        },
      ]}>
      <Text
        allowFontScaling={false}
        style={[styles.letter, { color: theme.background, fontSize: Math.round(size * 0.5) }]}>
        {isOrigin ? 'A' : 'B'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  letter: {
    fontWeight: 700,
    includeFontPadding: false,
  },
});
