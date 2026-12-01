import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type EmptyStateProps = PropsWithChildren<{
  icon: IconName;
  title: string;
  description: string;
}>;

/** Estado vazio: ícone em destaque, título, explicação e ações (children). */
export function EmptyState({ icon, title, description, children }: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <View style={[styles.halo, { backgroundColor: theme.primarySoft }]}>
        <View style={[styles.badge, { backgroundColor: theme.primary }]}>
          <Icon name={icon} color={theme.background} size={34} />
        </View>
      </View>
      <View style={styles.texts}>
        <ThemedText type="smallBold" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.description}>
          {description}
        </ThemedText>
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  halo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    gap: Spacing.two,
    alignItems: 'center',
    maxWidth: 360,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: Spacing.two,
  },
});
