import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

export type SummaryTile = {
  label: string;
  value: string;
  /** Texto lido pelo leitor de tela, se diferente de "rótulo: valor". */
  accessibilityLabel?: string;
};

/** Blocos de resumo em grade (2 por linha; um por linha quando a fonte é grande). */
export function SummaryTiles({ tiles }: { tiles: readonly SummaryTile[] }) {
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <ThemedView
          key={tile.label}
          type="backgroundElement"
          accessible
          accessibilityLabel={tile.accessibilityLabel ?? `${tile.label}: ${tile.value}`}
          style={styles.tile}>
          <ThemedText style={styles.value}>{tile.value}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {tile.label}
          </ThemedText>
        </ThemedView>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  tile: {
    // Dois por linha; se o conteúdo não couber em 140 pt, cada bloco ocupa a linha toda.
    flexGrow: 1,
    flexBasis: 140,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.half,
  },
  value: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
  },
});
