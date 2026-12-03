import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MODE_ICONS } from '@/components/mode-card';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarHora } from '@/lib/calendar';
import { formatarCentavos } from '@/lib/currency';
import type { GrupoDoDia } from '@/lib/insights';
import { custoConsideradoCentavos, modoDoComparador, TRIP_MODE_LABELS, type Trip } from '@/lib/trips';

export type TripListProps = {
  groups: readonly GrupoDoDia<Trip>[];
  onOpen: (trip: Trip) => void;
};

/** Viagens agrupadas por dia, com o total do dia. Tocar numa viagem abre a edição. */
export function TripList({ groups, onOpen }: TripListProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {groups.map((group) => (
        <View key={group.chave} style={styles.group}>
          <View style={styles.groupHeader}>
            <LabelText type="smallBold" accessibilityRole="header">
              {group.rotulo}
            </LabelText>
            <LabelText type="small" themeColor="textSecondary">
              {formatarCentavos(group.totalCentavos)}
            </LabelText>
          </View>
          <ThemedView type="backgroundElement" style={styles.card}>
            {group.viagens.map((trip, index) => (
              <TripRow
                key={trip.id}
                trip={trip}
                divider={index > 0}
                dividerColor={theme.backgroundSelected}
                onPress={() => onOpen(trip)}
              />
            ))}
          </ThemedView>
        </View>
      ))}
    </View>
  );
}

function TripRow({
  trip,
  divider,
  dividerColor,
  onPress,
}: {
  trip: Trip;
  divider: boolean;
  dividerColor: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const hora = formatarHora(new Date(trip.realizadaEm));
  const modo = TRIP_MODE_LABELS[trip.modo];
  const valor = formatarCentavos(custoConsideradoCentavos(trip));
  const pago = trip.custoRealCentavos !== null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${hora}, ${trip.origemNome} para ${trip.destinoNome}, ${modo}, ${valor} ${pago ? 'pagos' : 'estimados'}`}
      accessibilityHint="Abre a viagem para editar ou excluir"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider && { borderTopWidth: 1, borderTopColor: dividerColor },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
        <Icon name={MODE_ICONS[modoDoComparador(trip.modo)]} color={theme.primary} size={18} />
      </View>
      <View style={styles.texts}>
        <ThemedText type="smallBold" numberOfLines={2}>
          {trip.origemNome} → {trip.destinoNome}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {hora} · {modo}
        </ThemedText>
      </View>
      <View style={styles.amount}>
        <LabelText type="smallBold">{valor}</LabelText>
        <LabelText type="small" themeColor="textSecondary">
          {pago ? 'pago' : 'estimado'}
        </LabelText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  group: {
    gap: Spacing.two,
  },
  groupHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
  },
  card: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
    minWidth: 160,
    gap: Spacing.half,
  },
  amount: {
    alignItems: 'flex-end',
  },
});
