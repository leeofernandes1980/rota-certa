import { Pressable, StyleSheet, View } from 'react-native';

import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon } from '@/components/icon';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PLACE_TYPE_LABELS, type Place } from '@/lib/places';

export type PlaceShortcutProps = {
  tipo: 'casa' | 'trabalho';
  /** Local cadastrado; sem ele, o atalho convida a adicionar. */
  place: Place | null;
  onPress: () => void;
};

/** Atalho grande de Casa ou Trabalho na tela inicial. */
export function PlaceShortcut({ tipo, place, onPress }: PlaceShortcutProps) {
  const theme = useTheme();
  const label = PLACE_TYPE_LABELS[tipo];
  const addLabel = `Adicionar ${label.toLowerCase()}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={place ? `${label}: ${place.nome}, ${place.endereco}` : addLabel}
      accessibilityHint={place ? 'Mostra as opções: ir para cá ou editar' : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        place
          ? { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundElement }
          : { borderColor: theme.primary, borderStyle: 'dashed' },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
        <Icon name={tipo === 'casa' ? 'home' : 'work'} color={theme.primary} size={22} />
      </View>

      {place ? (
        <View style={styles.texts}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.title}>
            {place.nome}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {place.endereco}
          </ThemedText>
        </View>
      ) : (
        <View style={styles.texts}>
          <View style={styles.addRow}>
            <FirstLineAligned textType="smallBold" textStyle={styles.title}>
              <Icon name="add" color={theme.primary} size={16} />
            </FirstLineAligned>
            <LabelText
              type="smallBold"
              style={[styles.title, styles.addText, { color: theme.primary }]}>
              {addLabel}
            </LabelText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Toque para cadastrar
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 136,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    gap: Spacing.half,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  addText: {
    flexShrink: 1,
  },
});
