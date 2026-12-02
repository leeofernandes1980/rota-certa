import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  MODO_LABELS,
  SELO_LABELS,
  type Modo,
  type OpcaoClassificada,
  type Selo,
} from '@/lib/comparador';
import { descreverFaixaReais, formatarFaixaReais } from '@/lib/currency';
import { formatarDuracao } from '@/lib/routing';

export const MODE_ICONS: Record<Modo, IconName> = {
  carro: 'car',
  onibus: 'bus',
  app: 'rideApp',
  moto: 'moto',
};

/** Cartão de um modo: ícone, custo (faixa nos apps), tempo, selos e observação. */
export function ModeCard({ opcao }: { opcao: OpcaoClassificada }) {
  const theme = useTheme();
  const label = MODO_LABELS[opcao.modo];
  const custo = formatarFaixaReais(opcao.custoMinimo, opcao.custoMaximo);
  const tempo = formatarDuracao(opcao.tempoSegundos);
  const destaque = opcao.selos.includes('melhor-equilibrio');
  const selos = opcao.selos.map((selo) => SELO_LABELS[selo]).join(', ');

  return (
    <ThemedView
      type="backgroundElement"
      accessible
      accessibilityLabel={[
        `${label}: ${descreverFaixaReais(opcao.custoMinimo, opcao.custoMaximo)}, ${tempo}`,
        selos,
        opcao.observacao,
      ]
        .filter(Boolean)
        .join('. ')}
      style={[styles.card, { borderColor: destaque ? theme.primary : 'transparent' }]}>
      <View style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
          <Icon name={MODE_ICONS[opcao.modo]} color={theme.primary} size={20} />
        </View>
        <ThemedText type="smallBold" style={styles.title}>
          {label}
        </ThemedText>
      </View>

      {opcao.selos.length > 0 ? (
        <View style={styles.badges}>
          {opcao.selos.map((selo) => (
            <SeloBadge key={selo} selo={selo} />
          ))}
        </View>
      ) : null}

      <View style={styles.stats}>
        <View style={styles.stat}>
          <ThemedText style={styles.statValue}>{custo}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Custo estimado
          </ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText style={styles.statValue}>{tempo}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Porta a porta
          </ThemedText>
        </View>
      </View>

      {opcao.observacao ? (
        <ThemedText type="small" themeColor="textSecondary">
          {opcao.observacao}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

function SeloBadge({ selo }: { selo: Selo }) {
  const theme = useTheme();
  const filled = selo === 'melhor-equilibrio';

  return (
    <View
      style={[styles.badge, { backgroundColor: filled ? theme.primary : theme.primarySoft }]}>
      <ThemedText
        type="smallBold"
        style={[styles.badgeText, { color: filled ? theme.background : theme.primary }]}>
        {SELO_LABELS[selo]}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.three,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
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
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.four,
    rowGap: Spacing.two,
  },
  stat: {
    gap: Spacing.half,
  },
  statValue: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
  },
});
