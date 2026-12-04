import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { APPS } from '@/lib/apps-de-corrida';
import { formatarData, formatarHora } from '@/lib/calendar';
import { diferencaPercentual, QUOTE_MODE_LABELS, type Quote } from '@/lib/cotacoes';
import { formatarCentavos } from '@/lib/currency';
import { rotuloDaRazao } from '@/lib/horarios-caros';
import { formatarDistancia } from '@/lib/routing';

export type QuoteListProps = {
  quotes: readonly Quote[];
  /** Ids das cotações que a calibração deixou de fora por estarem fora do padrão. */
  outliers: ReadonlySet<number>;
  onOpen: (quote: Quote) => void;
};

/** Cotações, mais novas primeiro. Tocar numa delas abre a edição do valor. */
export function QuoteList({ quotes, outliers, onOpen }: QuoteListProps) {
  const theme = useTheme();

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      {quotes.map((quote, index) => (
        <QuoteRow
          key={quote.id}
          quote={quote}
          outlier={outliers.has(quote.id)}
          divider={index > 0}
          dividerColor={theme.backgroundSelected}
          onPress={() => onOpen(quote)}
        />
      ))}
    </ThemedView>
  );
}

function QuoteRow({
  quote,
  outlier,
  divider,
  dividerColor,
  onPress,
}: {
  quote: Quote;
  outlier: boolean;
  divider: boolean;
  dividerColor: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const quando = new Date(quote.criadoEm);
  const data = `${formatarData(quando)} ${formatarHora(quando)}`;
  const app = APPS[quote.app].nome;
  const modo = QUOTE_MODE_LABELS[quote.modo];
  const km = formatarDistancia(quote.distanciaM);
  const valor = formatarCentavos(quote.valorCentavos);
  const estimativa = formatarCentavos(quote.estimativaCentavos);
  const diferenca = diferencaPercentual(quote);
  const rotuloDiferenca = diferenca === null ? null : rotuloDaRazao(1 + diferenca / 100);
  const exemplo = quote.exemplo ? ', exemplo' : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        `${data}, ${app}, ${modo}, ${km}: ${valor} no app, estimativa ${estimativa}` +
        (rotuloDiferenca ? `, diferença ${rotuloDiferenca}` : '') +
        (outlier ? ', fora do padrão' : '') +
        exemplo
      }
      accessibilityHint="Abre a cotação para corrigir o valor ou excluir"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider && { borderTopWidth: 1, borderTopColor: dividerColor },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
        <Icon name={quote.modo === 'app_moto' ? 'moto' : 'rideApp'} color={theme.primary} size={18} />
      </View>
      <View style={styles.texts}>
        <ThemedText type="smallBold">
          {app} · {km}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {data} · {modo}
        </ThemedText>
        {outlier ? (
          <View style={styles.badgeRow}>
            <Icon name="warning" color={theme.danger} size={14} />
            <LabelText type="small" style={{ color: theme.danger }}>
              Fora do padrão: fica fora da calibração
            </LabelText>
          </View>
        ) : null}
      </View>
      <View style={styles.amount}>
        <LabelText type="smallBold">{valor}</LabelText>
        <LabelText type="small" themeColor="textSecondary">
          est. {estimativa}
        </LabelText>
        {rotuloDiferenca ? (
          <LabelText type="smallBold" themeColor="textSecondary">
            {rotuloDiferenca}
          </LabelText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  amount: {
    alignItems: 'flex-end',
  },
});
