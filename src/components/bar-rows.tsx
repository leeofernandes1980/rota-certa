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
  /** Destaca a linha (ex.: o mês selecionado); `false` deixa a barra esmaecida. */
  highlighted?: boolean;
  /** Valor ainda em andamento (ex.: o mês atual): barra tracejada e mais clara. */
  partial?: boolean;
  /** Até onde o valor deve chegar (ex.: projeção do mês), de 0 a 1: contorno tracejado. */
  projectedFraction?: number;
  accessibilityLabel: string;
};

function percent(fraction: number): `${number}%` {
  return `${Math.min(1, Math.max(0, fraction)) * 100}%`;
}

/**
 * Barras horizontais simples, feitas com Views. Rótulo e valor ficam acima da barra, para
 * quebrar linha sem cortar com fonte grande.
 *
 * Rótulo e valor ocupam o espaço livre da linha em vez de uma caixa do tamanho exato do texto:
 * com algumas fontes de sistema do Android (ex.: estilo "Rookery" da Motorola), o texto é medido
 * 1–2 px mais estreito do que é desenhado, e na caixa justa a última palavra ia para uma segunda
 * linha invisível ("Agosto de" sem o ano). Os textos são filhos diretos do cabeçalho: assim a
 * base de cada um é o próprio conteúdo (a quebra de linha usa as medidas certas) e só a sobra é
 * distribuída. Um `flexGrow` aninhado faria a base do rótulo ocupar a linha toda e reservar uma
 * segunda linha vazia. Para textos sem espaço livre ao lado (botões, chips, selos), ver
 * label-text.tsx.
 */
export function BarRows({ rows }: { rows: readonly BarRow[] }) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {rows.map((row) => {
        const projected =
          row.projectedFraction !== undefined && row.projectedFraction > row.fraction
            ? row.projectedFraction
            : null;
        return (
          <View key={row.key} style={styles.row} accessible accessibilityLabel={row.accessibilityLabel}>
            <View style={styles.header}>
              {row.icon ? <Icon name={row.icon} color={theme.textSecondary} size={16} /> : null}
              <ThemedText type={row.highlighted ? 'smallBold' : 'small'} style={styles.label}>
                {row.label}
              </ThemedText>
              <ThemedText type="smallBold" style={styles.value}>
                {row.valueText}
              </ThemedText>
            </View>
            <View
              style={[
                styles.track,
                { backgroundColor: theme.backgroundSelected },
                row.highlighted === false && styles.dimmed,
              ]}>
              {projected !== null ? (
                <View
                  style={[
                    styles.segment,
                    styles.dashed,
                    { width: percent(projected), borderColor: theme.primary },
                  ]}
                />
              ) : null}
              <View
                style={[
                  styles.segment,
                  { width: percent(row.fraction) },
                  row.partial
                    ? [styles.dashed, { backgroundColor: theme.primaryFaint, borderColor: theme.primary }]
                    : { backgroundColor: theme.primary },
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
    alignItems: 'center',
    columnGap: Spacing.two,
  },
  label: {
    flexGrow: 1,
    flexShrink: 1,
  },
  value: {
    flexGrow: 1,
    textAlign: 'right',
  },
  track: {
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
  },
  dimmed: {
    opacity: 0.55,
  },
  segment: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 7,
  },
  dashed: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
});
