import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { APPS } from '@/lib/apps-de-corrida';
import {
  MODO_LABELS,
  SELO_LABELS,
  type Modo,
  type OpcaoClassificada,
  type OpcaoDividida,
  type Selo,
} from '@/lib/comparador';
import type { Quote } from '@/lib/cotacoes';
import { descreverFaixaReais, formatarCentavos, formatarFaixaReais } from '@/lib/currency';
import { formatarDuracao } from '@/lib/routing';

export const MODE_ICONS: Record<Modo, IconName> = {
  carro: 'car',
  onibus: 'bus',
  app: 'rideApp',
  moto: 'moto',
};

export type ModeCardProps = PropsWithChildren<{
  opcao: OpcaoClassificada<OpcaoDividida>;
  /** Pessoas dividindo a viagem (1 = sozinho). */
  pessoas: number;
  /** Cotações recentes deste modo, a mais nova de cada app. */
  cotacoes?: readonly Quote[];
  /** Linha discreta do orçamento mensal de apps (só com o orçamento ligado). */
  orcamento?: string | null;
}>;

/**
 * Cartão de um modo: ícone, custo (faixa nos apps; por pessoa quando a viagem é dividida),
 * tempo, cotações recentes, selos e observação. Os filhos (ações) ficam no fim do cartão.
 */
export function ModeCard({ opcao, pessoas, cotacoes = [], orcamento, children }: ModeCardProps) {
  const theme = useTheme();
  const label = MODO_LABELS[opcao.modo];
  const custo = formatarFaixaReais(opcao.custoMinimo, opcao.custoMaximo);
  const tempo = formatarDuracao(opcao.tempoSegundos);
  const destaque = opcao.selos.includes('melhor-equilibrio');
  const selos = opcao.selos.map((selo) => SELO_LABELS[selo]).join(', ');
  const porPessoa = pessoas > 1;
  const total = opcao.total
    ? formatarFaixaReais(opcao.total.custoMinimo, opcao.total.custoMaximo)
    : null;
  const custoLegenda = porPessoa ? 'Por pessoa' : 'Custo estimado';
  const cotadas = cotacoes.map((cotacao) => ({
    id: cotacao.id,
    valor: formatarCentavos(cotacao.valorCentavos),
    // A cotação é o preço da corrida inteira; com a viagem dividida, isso precisa ficar claro.
    legenda: `Cotado agora (${APPS[cotacao.app].nome}${opcao.total ? ', total' : ''})`,
  }));

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { borderColor: destaque ? theme.primary : 'transparent' }]}>
      {/* Só o resumo é lido como um item único; as ações precisam ser alcançáveis à parte. */}
      <View
        accessible
        accessibilityLabel={[
          `${label}: ${descreverFaixaReais(opcao.custoMinimo, opcao.custoMaximo)}${porPessoa ? ' por pessoa' : ''}, ${tempo}`,
          opcao.total
            ? `Total da viagem: ${descreverFaixaReais(opcao.total.custoMinimo, opcao.total.custoMaximo)}`
            : null,
          ...cotadas.map((cotada) => `${cotada.legenda}: ${cotada.valor}`),
          selos,
          opcao.observacao,
          orcamento,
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
              {custoLegenda}
            </LabelText>
            {total ? (
              <LabelText type="small" themeColor="textSecondary">
                Total: {total}
              </LabelText>
            ) : null}
          </View>
          {cotadas.map((cotada) => (
            <View key={cotada.id} style={styles.stat}>
              <LabelText style={[styles.statValue, { color: theme.primary }]}>{cotada.valor}</LabelText>
              <LabelText type="small" themeColor="textSecondary">
                {cotada.legenda}
              </LabelText>
            </View>
          ))}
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

        {orcamento ? (
          <ThemedText type="small" themeColor="textSecondary">
            {orcamento}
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
