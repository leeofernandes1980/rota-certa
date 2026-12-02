import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Place } from '@/lib/places';

export type PlaceListItemProps = {
  place: Place;
  onPress: () => void;
  /** Mostra uma linha divisória acima do item. */
  divider?: boolean;
};

/** Linha de local salvo: ícone, nome, endereço e seta. */
export function PlaceListItem({ place, onPress, divider = false }: PlaceListItemProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.nome}, ${place.endereco}`}
      accessibilityHint="Mostra as opções: ir para cá ou editar"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider && { borderTopWidth: 1, borderTopColor: theme.backgroundSelected },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
        <Icon name="place" color={theme.primary} size={18} />
      </View>
      <View style={styles.texts}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {place.nome}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {place.endereco}
        </ThemedText>
      </View>
      <Icon name="chevronRight" color={theme.textSecondary} size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    minHeight: 64,
  },
  pressed: {
    opacity: 0.6,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: Spacing.half,
  },
});
