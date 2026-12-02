import { StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import type { RouteMapProps } from '@/components/route-map';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * O react-native-maps não funciona na web. Esta versão evita quebrar o app no navegador e
 * avisa onde o mapa aparece; distância e tempo continuam no cartão da rota.
 */
export function RouteMap({ style }: RouteMapProps) {
  const theme = useTheme();

  return (
    <ThemedView type="backgroundElement" style={[styles.placeholder, style]}>
      <Icon name="map" color={theme.textSecondary} size={40} />
      <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
        O mapa da rota aparece no app para Android e iOS.
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  text: {
    textAlign: 'center',
  },
});
