import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  /**
   * `primary`: preenchido com a cor principal. `outline`: só a borda.
   * `danger`: borda e texto na cor de erro, para ações destrutivas.
   */
  variant?: 'primary' | 'outline' | 'danger';
  icon?: IconName;
  /** Mostra um indicador de carregamento e desabilita o botão. */
  loading?: boolean;
  /** Selo curto ao lado do título (ex.: "Em breve"). */
  badge?: string;
};

export function Button({
  title,
  variant = 'primary',
  icon,
  loading = false,
  badge,
  disabled,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const filled = variant === 'primary';
  const accent = variant === 'danger' ? theme.danger : theme.primary;
  const contentColor = filled ? theme.background : accent;
  const inactive = !!disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${title}, ${badge}` : title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        { borderColor: accent },
        filled && { backgroundColor: accent },
        (pressed || inactive) && styles.dimmed,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={contentColor} />
      ) : icon ? (
        <Icon name={icon} color={contentColor} size={18} />
      ) : null}
      <ThemedText type="smallBold" style={[styles.title, { color: contentColor }]}>
        {title}
      </ThemedText>
      {badge ? (
        <View
          style={[styles.badge, { backgroundColor: filled ? theme.background : theme.primarySoft }]}>
          <ThemedText type="smallBold" style={[styles.badgeText, { color: accent }]}>
            {badge}
          </ThemedText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  title: {
    fontSize: 16,
    textAlign: 'center',
    flexShrink: 1,
  },
  dimmed: {
    opacity: 0.6,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
