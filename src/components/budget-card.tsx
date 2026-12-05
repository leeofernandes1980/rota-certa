import { StyleSheet, View } from 'react-native';

import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon } from '@/components/icon';
import { LabelText } from '@/components/label-text';
import { SectionCard } from '@/components/section-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { nomeDoMes } from '@/lib/calendar';
import { formatarCentavos } from '@/lib/currency';
import {
  fraseDaProjecao,
  fraseDoRestante,
  PERCENTUAL_ALERTA,
  type NivelDoOrcamento,
  type ResumoDoOrcamento,
} from '@/lib/orcamento';

const STATUS: Record<NivelDoOrcamento, string> = {
  normal: 'Dentro do orçamento.',
  alerta: `Atenção: você já usou ${PERCENTUAL_ALERTA}% ou mais do orçamento.`,
  excedido: 'Orçamento do mês atingido.',
};

function corridas(quantidade: number): string {
  return `${quantidade} ${quantidade === 1 ? 'corrida' : 'corridas'}`;
}

/**
 * Cartão do orçamento mensal de apps no Histórico: gasto ÷ orçamento com barra (neutra, alerta a
 * partir de 80%, excedido a partir de 100%), quanto é pago e quanto é estimado, e a projeção.
 * O nível também vai em texto, para não depender só da cor.
 */
export function BudgetCard({ resumo }: { resumo: ResumoDoOrcamento }) {
  const theme = useTheme();
  const { gasto, nivel, percentual } = resumo;
  const cor = { normal: theme.textSecondary, alerta: theme.warning, excedido: theme.danger }[nivel];
  const gastoTexto = formatarCentavos(gasto.totalCentavos);
  const orcamentoTexto = formatarCentavos(resumo.orcamentoCentavos);
  const detalhes = [
    `Pago: ${formatarCentavos(gasto.pagoCentavos)} (${corridas(gasto.viagensPagas)})`,
    `Estimado: ${formatarCentavos(gasto.estimadoCentavos)} (${corridas(gasto.viagensEstimadas)})`,
  ];
  const projecao = resumo.projecao ? fraseDaProjecao(resumo.projecao) : null;

  return (
    <SectionCard
      title="Orçamento de apps"
      description={`Carro e moto por app em ${nomeDoMes(resumo.mes)}`}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Orçamento de apps: ${gastoTexto} de ${orcamentoTexto}, ${percentual}%. ${STATUS[nivel]} ${fraseDoRestante(resumo)}`}
        accessibilityValue={{ min: 0, max: 100, now: Math.min(percentual, 100) }}
        style={styles.summary}>
        <View style={styles.valores}>
          <LabelText type="smallBold" style={styles.gasto}>
            {gastoTexto} de {orcamentoTexto}
          </LabelText>
          <LabelText type="smallBold" style={{ color: nivel === 'normal' ? theme.text : cor }}>
            {percentual}%
          </LabelText>
        </View>
        <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
          <View
            style={[styles.fill, { width: `${Math.min(percentual, 100)}%`, backgroundColor: cor }]}
          />
        </View>
        <View style={styles.status}>
          {nivel !== 'normal' ? (
            <FirstLineAligned>
              <Icon name="warning" color={cor} size={16} />
            </FirstLineAligned>
          ) : null}
          <ThemedText type="small" style={styles.statusText}>
            {nivel === 'normal' ? fraseDoRestante(resumo) : `${STATUS[nivel]} ${fraseDoRestante(resumo)}`}
          </ThemedText>
        </View>
      </View>

      <View style={styles.detalhes}>
        {detalhes.map((linha) => (
          <ThemedText key={linha} type="small" themeColor="textSecondary">
            {linha}
          </ThemedText>
        ))}
      </View>

      {projecao ? (
        <View style={styles.status}>
          <FirstLineAligned>
            <Icon name="info" color={theme.primary} size={16} />
          </FirstLineAligned>
          <ThemedText type="small" style={styles.statusText}>
            {projecao}
          </ThemedText>
        </View>
      ) : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: Spacing.two,
  },
  valores: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
  },
  gasto: {
    flexShrink: 1,
  },
  track: {
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 7,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  statusText: {
    flex: 1,
  },
  detalhes: {
    gap: Spacing.half,
  },
});
