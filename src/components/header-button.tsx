import { Pressable, StyleSheet } from 'react-native';

import { LabelText } from '@/components/label-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type HeaderButtonProps = {
  title: string;
  onPress: () => void;
};

/** Botão de texto para o cabeçalho nativo (ex.: "Cancelar" nos modais do iOS). */
export function HeaderButton({ title, onPress }: HeaderButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={Spacing.two}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <LabelText style={{ color: theme.primary }}>{title}</LabelText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  pressed: {
    opacity: 0.5,
  },
});
