import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { LabelText } from '@/components/label-text';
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
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
      {options.map((option) => (
        <Chip
          key={option.value}
          option={option}
          role="radio"
          selected={option.value === value}
          onPress={() => onPress(option.value)}
        />
      ))}
    </View>
  );
}

export type MultiChoiceChipsProps<T extends string> = {
  options: readonly ChoiceChip<T>[];
  values: readonly T[];
  /** Chamado ao tocar numa opção, para ligá-la ou desligá-la. */
  onToggle: (value: T) => void;
  /** Rótulo do grupo para o leitor de tela. */
  accessibilityLabel: string;
};

/** Opções em "pílulas", várias escolhidas ao mesmo tempo (ou nenhuma). */
export function MultiChoiceChips<T extends string>({
  options,
  values,
  onToggle,
  accessibilityLabel,
}: MultiChoiceChipsProps<T>) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.row}>
      {options.map((option) => (
        <Chip
          key={option.value}
          option={option}
          role="checkbox"
          selected={values.includes(option.value)}
          onPress={() => onToggle(option.value)}
        />
      ))}
    </View>
  );
}

function Chip<T extends string>({
  option,
  role,
  selected,
  onPress,
}: {
  option: ChoiceChip<T>;
  role: 'radio' | 'checkbox';
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = selected ? theme.background : theme.text;
  // Na múltipla escolha, o "✓" mostra o que está marcado sem depender só da cor.
  const icon = role === 'checkbox' && selected ? 'check' : option.icon;

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={option.accessibilityLabel ?? option.label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: theme.primary, borderColor: theme.primary }
          : { backgroundColor: theme.background, borderColor: theme.backgroundSelected },
        pressed && styles.pressed,
      ]}>
      {icon ? <Icon name={icon} color={color} size={14} /> : null}
      <LabelText type="smallBold" style={{ color }}>
        {option.label}
      </LabelText>
    </Pressable>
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
