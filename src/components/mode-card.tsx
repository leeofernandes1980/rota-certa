import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { LabelText } from '@/components/label-text';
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

export type ModeCardProps = PropsWithChildren<{ opcao: OpcaoClassificada }>;

/**
 * Cartão de um modo: ícone, custo (faixa nos apps), tempo, selos e observação. Os filhos (ações)
 * ficam no fim do cartão.
 */
export function ModeCard({ opcao, children }: ModeCardProps) {
  const theme = useTheme();
  const label = MODO_LABELS[opcao.modo];
  const custo = formatarFaixaReais(opcao.custoMinimo, opcao.custoMaximo);
  const tempo = formatarDuracao(opcao.tempoSegundos);
  const destaque = opcao.selos.includes('melhor-equilibrio');
  const selos = opcao.selos.map((selo) => SELO_LABELS[selo]).join(', ');

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { borderColor: destaque ? theme.primary : 'transparent' }]}>
      {/* Só o resumo é lido como um item único; as ações precisam ser alcançáveis à parte. */}
      <View
        accessible
        accessibilityLabel={[
          `${label}: ${descreverFaixaReais(opcao.custoMinimo, opcao.custoMaximo)}, ${tempo}`,
          selos,
          opcao.observacao,
        ]
          .filter(Boolean)
          .join('. ')}
        style={styles.summary}>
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
            <LabelText style={styles.statValue}>{custo}</LabelText>
            <LabelText type="small" themeColor="textSecondary">
              Custo estimado
            </LabelText>
          </View>
          <View style={styles.stat}>
            <LabelText style={styles.statValue}>{tempo}</LabelText>
            <LabelText type="small" themeColor="textSecondary">
              Porta a porta
            </LabelText>
          </View>
        </View>

        {opcao.observacao ? (
          <ThemedText type="small" themeColor="textSecondary">
            {opcao.observacao}
          </ThemedText>
        ) : null}
      </View>

      {children}
    </ThemedView>
  );
}

function SeloBadge({ selo }: { selo: Selo }) {
  const theme = useTheme();
  const filled = selo === 'melhor-equilibrio';

  return (
    <View
      style={[styles.badge, { backgroundColor: filled ? theme.primary : theme.primarySoft }]}>
      <LabelText
        type="smallBold"
        style={[styles.badgeText, { color: filled ? theme.background : theme.primary }]}>
        {SELO_LABELS[selo]}
      </LabelText>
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
  summary: {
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
