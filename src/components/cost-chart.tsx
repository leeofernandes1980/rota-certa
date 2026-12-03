import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MODE_ICONS } from '@/components/mode-card';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MODO_LABELS, MODOS, type OpcaoTransporte } from '@/lib/comparador';
import { centavos, descreverFaixaReais, formatarFaixaReais } from '@/lib/currency';

function percent(value: number, total: number): `${number}%` {
  return `${total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0}%`;
}

/**
 * Barras horizontais do custo por viagem, do mais barato ao mais caro. Nos apps, a parte
 * clara da barra mostra a faixa da tarifa dinâmica. Feito com Views, sem biblioteca.
 */
export function CostChart({ opcoes }: { opcoes: readonly OpcaoTransporte[] }) {
  const theme = useTheme();
  const ordenadas = [...opcoes].sort(
    (a, b) => a.custo - b.custo || MODOS.indexOf(a.modo) - MODOS.indexOf(b.modo)
  );
  const maximo = Math.max(0, ...ordenadas.map((opcao) => opcao.custoMaximo));
  const temFaixa = ordenadas.some(
    (opcao) => centavos(opcao.custoMinimo) !== centavos(opcao.custoMaximo)
  );

  return (
    <View style={styles.container}>
      {ordenadas.map((opcao) => {
        const faixa = centavos(opcao.custoMinimo) !== centavos(opcao.custoMaximo);
        return (
          <View
            key={opcao.modo}
            style={styles.row}
            accessible
            accessibilityLabel={`${MODO_LABELS[opcao.modo]}: ${descreverFaixaReais(opcao.custoMinimo, opcao.custoMaximo)}`}>
            <View style={styles.rowHeader}>
              <View style={styles.label}>
                <Icon name={MODE_ICONS[opcao.modo]} color={theme.textSecondary} size={16} />
                <LabelText type="small">{MODO_LABELS[opcao.modo]}</LabelText>
              </View>
              <LabelText type="smallBold">
                {formatarFaixaReais(opcao.custoMinimo, opcao.custoMaximo)}
              </LabelText>
            </View>
            <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              {faixa ? (
                <View
                  style={[
                    styles.bar,
                    styles.range,
                    {
                      left: percent(opcao.custoMinimo, maximo),
                      width: percent(opcao.custoMaximo - opcao.custoMinimo, maximo),
                      backgroundColor: theme.primary,
                    },
                  ]}
                />
              ) : null}
              <View
                style={[
                  styles.bar,
                  { width: percent(opcao.custo, maximo), backgroundColor: theme.primary },
                ]}
              />
            </View>
          </View>
        );
      })}
      {temFaixa ? (
        <ThemedText type="small" themeColor="textSecondary">
          Parte clara: variação da tarifa dinâmica dos apps.
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  row: {
    gap: Spacing.one,
  },
  rowHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  track: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  bar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 6,
  },
  range: {
    opacity: 0.35,
  },
});
