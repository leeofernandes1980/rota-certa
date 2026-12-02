import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { segmentedColumns } from '@/lib/layout';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  /** Opção visível, mas que não pode ser escolhida. */
  disabled?: boolean;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Rótulo lido pelo leitor de tela para o grupo todo. */
  accessibilityLabel?: string;
};

const CONTAINER_PADDING = Spacing.half;
const GAP = Spacing.half;
const SEGMENT_PADDING = Spacing.one;
/** Folga para arredondamentos de medida, para o rótulo nunca ficar a um ponto de cortar. */
const ROUNDING_SLACK = 2;

/**
 * Seletor segmentado: uma opção ativa por vez, com segmentos de largura igual.
 *
 * Nenhum rótulo é cortado, com qualquer tamanho de fonte: as larguras naturais dos rótulos
 * são medidas de forma invisível (já com a fonte do sistema) e, se não couberem todos numa
 * linha, os segmentos passam para duas colunas ou para uma por linha. A fonte nunca é reduzida.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const [innerWidth, setInnerWidth] = useState(0);
  const [labelWidths, setLabelWidths] = useState<Partial<Record<T, number>>>({});

  const measured = innerWidth > 0 && options.every((option) => labelWidths[option.value]);
  const columns = measured
    ? segmentedColumns({
        count: options.length,
        availableWidth: innerWidth,
        gap: GAP,
        segmentPadding: SEGMENT_PADDING * 2 + ROUNDING_SLACK,
        widestLabel: Math.max(...options.map((option) => labelWidths[option.value] ?? 0)),
      })
    : options.length;
  // Antes de medir, divide igualmente numa linha (como sempre foi). Depois, cada segmento
  // começa com a largura da coluna (arredondada para baixo) e cresce para ocupar a sobra.
  const segmentSize = measured
    ? { flexBasis: Math.floor((innerWidth - GAP * (columns - 1)) / columns), flexGrow: 1 }
    : styles.equalWidth;

  function measureLabel(option: T, width: number) {
    setLabelWidths((current) =>
      current[option] === width ? current : { ...current, [option]: width }
    );
  }

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setInnerWidth(event.nativeEvent.layout.width - CONTAINER_PADDING * 2)}
      style={[styles.container, { backgroundColor: theme.backgroundSelected }]}>
      {/* Medição invisível dos rótulos em negrito (o estado escolhido é o mais largo). */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.measure}>
        {options.map((option) => (
          <ThemedText
            key={option.value}
            type="smallBold"
            onLayout={(event) => measureLabel(option.value, event.nativeEvent.layout.width)}>
            {option.label}
          </ThemedText>
        ))}
      </View>

      {options.map((option) => {
        const selected = option.value === value;
        const disabled = !!option.disabled && !selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              segmentSize,
              selected && { backgroundColor: theme.background },
              pressed && !selected && styles.pressed,
              disabled && styles.disabled,
            ]}>
            <ThemedText
              type={selected ? 'smallBold' : 'small'}
              style={[styles.label, { color: selected ? theme.primary : theme.textSecondary }]}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: Spacing.three,
    padding: CONTAINER_PADDING,
    gap: GAP,
  },
  measure: {
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0,
    alignItems: 'flex-start',
  },
  segment: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingHorizontal: SEGMENT_PADDING,
    paddingVertical: Spacing.one,
  },
  equalWidth: {
    flex: 1,
  },
  label: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.35,
  },
});
