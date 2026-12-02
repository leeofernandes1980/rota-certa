import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type NoticeProps = {
  message: string;
  icon?: IconName;
  /** `danger` (padrão): erros. `info`: avisos que não são erro, na cor principal. */
  tone?: 'danger' | 'info';
  /** Ação opcional (ex.: "Abrir configurações"). */
  action?: { label: string; onPress: () => void };
};

/** Aviso em destaque, com ícone e ação opcional. */
export function Notice({ message, icon, tone = 'danger', action }: NoticeProps) {
  const theme = useTheme();
  const accent = tone === 'danger' ? theme.danger : theme.primary;

  return (
    <ThemedView
      type="backgroundElement"
      accessibilityLiveRegion="polite"
      style={[styles.container, { borderColor: accent }]}>
      <View style={styles.row}>
        {icon ? (
          <FirstLineAligned>
            <Icon name={icon} color={accent} size={20} />
          </FirstLineAligned>
        ) : null}
        <ThemedText type="small" style={styles.message}>
          {message}
        </ThemedText>
      </View>
      {action ? <Button title={action.label} variant="outline" onPress={action.onPress} /> : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  message: {
    flex: 1,
  },
});
