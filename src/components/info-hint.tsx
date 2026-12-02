import { StyleSheet, View } from 'react-native';

import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Observação discreta, em texto pequeno com o ícone de informação. */
export function InfoHint({ text }: { text: string }) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      <FirstLineAligned>
        <Icon name="info" color={theme.textSecondary} size={14} />
      </FirstLineAligned>
      <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  text: {
    flex: 1,
  },
});
