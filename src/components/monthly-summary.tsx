import { Pressable, StyleSheet, View } from 'react-native';

import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon, type IconName } from '@/components/icon';
import { MODE_ICONS } from '@/components/mode-card';
import { SectionCard } from '@/components/section-card';
import { ThemedSwitch } from '@/components/themed-switch';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  AVISO_CUSTO_CARRO,
  economiaMensal,
  fraseEconomia,
  MODO_LABELS,
  MODOS,
  projetarMes,
  type OpcaoTransporte,
} from '@/lib/comparador';
import { descreverFaixaReais, formatarFaixaReais } from '@/lib/currency';

const MIN_DAYS = 1;
const MAX_DAYS = 31;

export type MonthlySummaryProps = {
  opcoes: readonly OpcaoTransporte[];
  idaEVolta: boolean;
  diasPorMes: number;
  onChangeIdaEVolta: (value: boolean) => void;
  onChangeDiasPorMes: (value: number) => void;
};

/** Bloco "No mês": ida e volta, dias por mês, custo mensal de cada modo e a economia. */
export function MonthlySummary({
  opcoes,
  idaEVolta,
  diasPorMes,
  onChangeIdaEVolta,
  onChangeDiasPorMes,
}: MonthlySummaryProps) {
  const theme = useTheme();
  const projecao = projetarMes(opcoes, { idaEVolta, diasPorMes }).sort(
    (a, b) => a.custo - b.custo || MODOS.indexOf(a.modo) - MODOS.indexOf(b.modo)
  );
  const economia = economiaMensal(projecao);

  return (
    <SectionCard
      title="No mês"
      description={`${idaEVolta ? 'Ida e volta' : 'Só ida'}, ${diasPorMes} ${diasPorMes === 1 ? 'dia' : 'dias'} por mês`}>
      <View style={styles.controlRow}>
        <ThemedText style={styles.controlLabel}>Ida e volta</ThemedText>
        <ThemedSwitch
          value={idaEVolta}
          onValueChange={onChangeIdaEVolta}
          accessibilityLabel="Contar ida e volta"
        />
      </View>

      <View style={styles.controlRow}>
        <LabelText style={styles.controlLabel}>Dias por mês</LabelText>
        <View style={styles.stepper}>
          <StepButton
            icon="minus"
            label="Diminuir dias por mês"
            disabled={diasPorMes <= MIN_DAYS}
            onPress={() => onChangeDiasPorMes(Math.max(MIN_DAYS, diasPorMes - 1))}
          />
          <ThemedText
            type="smallBold"
            style={styles.stepperValue}
            accessibilityLiveRegion="polite"
            accessibilityLabel={`${diasPorMes} dias por mês`}>
            {diasPorMes}
          </ThemedText>
          <StepButton
            icon="add"
            label="Aumentar dias por mês"
            disabled={diasPorMes >= MAX_DAYS}
            onPress={() => onChangeDiasPorMes(Math.min(MAX_DAYS, diasPorMes + 1))}
          />
        </View>
      </View>

      <View style={[styles.list, { borderColor: theme.backgroundSelected }]}>
        {projecao.map((item, index) => (
          <View
            key={item.modo}
            accessible
            accessibilityLabel={`${MODO_LABELS[item.modo]}: ${descreverFaixaReais(item.custoMinimo, item.custoMaximo)} por mês`}
            style={[
              styles.listRow,
              index > 0 && { borderTopWidth: 1, borderTopColor: theme.backgroundSelected },
            ]}>
            <View style={styles.listLabel}>
              <Icon name={MODE_ICONS[item.modo]} color={theme.textSecondary} size={16} />
              <LabelText type="small">{MODO_LABELS[item.modo]}</LabelText>
            </View>
            <LabelText type="smallBold">
              {formatarFaixaReais(item.custoMinimo, item.custoMaximo)}
            </LabelText>
          </View>
        ))}
      </View>

      {projecao.some((item) => item.modo === 'carro') ? (
        <View style={styles.note}>
          <FirstLineAligned>
            <Icon name="info" color={theme.textSecondary} size={14} />
          </FirstLineAligned>
          <ThemedText type="small" themeColor="textSecondary" style={styles.noteText}>
            {AVISO_CUSTO_CARRO}
          </ThemedText>
        </View>
      ) : null}

      {economia ? (
        <ThemedView type="primarySoft" style={styles.highlight}>
          <ThemedText type="smallBold" style={{ color: theme.text }}>
            {fraseEconomia(economia)}
          </ThemedText>
        </ThemedView>
      ) : null}
    </SectionCard>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={Spacing.one}
      style={({ pressed }) => [
        styles.stepButton,
        { borderColor: theme.primary, backgroundColor: theme.background },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Icon name={icon} color={theme.primary} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controlRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  controlLabel: {
    flexShrink: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stepperValue: {
    minWidth: 32,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
  },
  listRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
    rowGap: Spacing.half,
    paddingVertical: Spacing.two,
    minHeight: 44,
  },
  listLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  highlight: {
    borderRadius: 12,
    padding: Spacing.three,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  noteText: {
    flex: 1,
  },
  dimmed: {
    opacity: 0.4,
  },
});
