import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ChoiceChip<T extends string> = {
  value: T;
  label: string;
  icon?: IconName;
  /** Texto lido pelo leitor de tela, se diferente do rótulo. */
  accessibilityLabel?: string;
};

export type ChoiceChipsProps<T extends string> = {
  options: readonly ChoiceChip<T>[];
  value: T;
  /** Chamado ao tocar em qualquer opção, inclusive na já escolhida (ex.: para reabrir algo). */
  onPress: (value: T) => void;
  /** Rótulo do grupo para o leitor de tela. */
  accessibilityLabel: string;
};

/** Opções em "pílulas", uma escolhida por vez. Quebram linha quando não cabem. */
export function ChoiceChips<T extends string>({
  options,
  value,
  onPress,
  accessibilityLabel,
}: ChoiceChipsProps<T>) {
  const theme = useTheme();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        const color = selected ? theme.background : theme.text;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            onPress={() => onPress(option.value)}
            style={({ pressed }) => [
              styles.chip,
              selected
                ? { backgroundColor: theme.primary, borderColor: theme.primary }
                : { backgroundColor: theme.background, borderColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}>
            {option.icon ? <Icon name={option.icon} color={color} size={14} /> : null}
            <ThemedText type="smallBold" style={{ color }}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  pressed: {
    opacity: 0.6,
  },
});
