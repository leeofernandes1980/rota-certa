import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  /** `primary`: preenchido com a cor principal. `outline`: só a borda. */
  variant?: 'primary' | 'outline';
};

export function Button({ title, variant = 'primary', disabled, ...rest }: ButtonProps) {
  const theme = useTheme();
  const filled = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { borderColor: theme.primary },
        filled && { backgroundColor: theme.primary },
        (pressed || disabled) && styles.dimmed,
      ]}
      {...rest}>
      <ThemedText
        type="smallBold"
        style={[styles.title, { color: filled ? theme.background : theme.primary }]}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.four,
  },
  title: {
    fontSize: 16,
  },
  dimmed: {
    opacity: 0.6,
  },
});
