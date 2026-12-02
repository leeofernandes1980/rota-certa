import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { compararMeses, rotuloDoMes, somarMeses, type MesRef } from '@/lib/calendar';

export type MonthSelectorProps = {
  value: MesRef;
  onChange: (mes: MesRef) => void;
  /** Mês mais recente permitido (o atual). */
  maximo: MesRef;
};

/** "‹ Dezembro de 2026 ›": navega entre os meses, sem passar do mês atual. */
export function MonthSelector({ value, onChange, maximo }: MonthSelectorProps) {
  const anterior = somarMeses(value, -1);
  const proximo = somarMeses(value, 1);
  const podeAvancar = compararMeses(proximo, maximo) <= 0;

  return (
    <View style={styles.row}>
      <ArrowButton
        icon="chevronLeft"
        label={`Mês anterior: ${rotuloDoMes(anterior)}`}
        onPress={() => onChange(anterior)}
      />
      <ThemedText
        type="smallBold"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={styles.label}>
        {rotuloDoMes(value)}
      </ThemedText>
      <ArrowButton
        icon="chevronRight"
        label={`Próximo mês: ${rotuloDoMes(proximo)}`}
        disabled={!podeAvancar}
        onPress={() => onChange(proximo)}
      />
    </View>
  );
}

function ArrowButton({
  icon,
  label,
  disabled = false,
  onPress,
}: {
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  disabled?: boolean;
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
        styles.arrow,
        { backgroundColor: theme.backgroundElement },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Icon name={icon} color={theme.primary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 24,
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.35,
  },
});
