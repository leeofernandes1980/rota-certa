import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type BarRow = {
  key: string;
  label: string;
  icon?: IconName;
  /** Valor já formatado, à direita do rótulo. */
  valueText: string;
  /** Comprimento da barra, de 0 a 1. */
  fraction: number;
  /** Destaca a linha (ex.: o mês selecionado). */
  highlighted?: boolean;
  accessibilityLabel: string;
};

/**
 * Barras horizontais simples, feitas com Views. Rótulo e valor ficam acima da barra, para
 * quebrar linha sem cortar com fonte grande.
 */
export function BarRows({ rows }: { rows: readonly BarRow[] }) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {rows.map((row) => {
        const fraction = Math.min(1, Math.max(0, row.fraction));
        return (
          <View key={row.key} style={styles.row} accessible accessibilityLabel={row.accessibilityLabel}>
            <View style={styles.header}>
              <View style={styles.label}>
                {row.icon ? <Icon name={row.icon} color={theme.textSecondary} size={16} /> : null}
                <ThemedText type={row.highlighted ? 'smallBold' : 'small'}>{row.label}</ThemedText>
              </View>
              <ThemedText type="smallBold">{row.valueText}</ThemedText>
            </View>
            <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              <View
                style={[
                  styles.bar,
                  {
                    width: `${fraction * 100}%`,
                    backgroundColor: theme.primary,
                    opacity: row.highlighted === false ? 0.45 : 1,
                  },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  row: {
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  track: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: 6,
  },
});
