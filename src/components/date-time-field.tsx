import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { formatarData, formatarHora } from '@/lib/calendar';

export type DateTimeFieldProps = {
  label: string;
  value: Date;
  onChange: (value: Date) => void;
  /** Data mais recente permitida no seletor (ex.: hoje). */
  maximumDate?: Date;
  error?: string | null;
};

type Part = 'date' | 'time';

/** Mantém a parte que não foi escolhida (a hora ao trocar a data, e vice-versa). */
function merge(current: Date, picked: Date, part: Part): Date {
  return part === 'date'
    ? new Date(
        picked.getFullYear(),
        picked.getMonth(),
        picked.getDate(),
        current.getHours(),
        current.getMinutes()
      )
    : new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate(),
        picked.getHours(),
        picked.getMinutes()
      );
}

/**
 * Data e hora com os seletores nativos: diálogos no Android e roda de seleção no iOS.
 */
export function DateTimeField({ label, value, onChange, maximumDate, error }: DateTimeFieldProps) {
  const theme = useTheme();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [iosPart, setIosPart] = useState<Part | null>(null);

  function open(part: Part) {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode: part,
        is24Hour: true,
        maximumDate: part === 'date' ? maximumDate : undefined,
        onValueChange: (_event, date) => onChange(merge(value, date, part)),
      });
    } else if (Platform.OS === 'ios') {
      setIosPart((current) => (current === part ? null : part));
    }
  }

  return (
    <View style={styles.container}>
      <ThemedText type="small">{label}</ThemedText>
      <View style={styles.row}>
        <PickerButton
          icon="calendar"
          text={formatarData(value)}
          accessibilityLabel={`Data: ${formatarData(value)}. Toque para mudar`}
          active={iosPart === 'date'}
          onPress={() => open('date')}
        />
        <PickerButton
          icon="clock"
          text={formatarHora(value)}
          accessibilityLabel={`Hora: ${formatarHora(value)}. Toque para mudar`}
          active={iosPart === 'time'}
          onPress={() => open('time')}
        />
      </View>
      {Platform.OS === 'ios' && iosPart ? (
        <View style={styles.iosPicker}>
          <DateTimePicker
            value={value}
            mode={iosPart}
            display="spinner"
            locale="pt-BR"
            maximumDate={iosPart === 'date' ? maximumDate : undefined}
            textColor={theme.text}
            themeVariant={scheme}
            onValueChange={(_event, date) => onChange(merge(value, date, iosPart))}
          />
          <Button title="Pronto" variant="outline" onPress={() => setIosPart(null)} />
        </View>
      ) : null}
      {error ? (
        <ThemedText type="small" accessibilityLiveRegion="polite" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

function PickerButton({
  icon,
  text,
  accessibilityLabel,
  active,
  onPress,
}: {
  icon: IconName;
  text: string;
  accessibilityLabel: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: theme.background,
          borderColor: active ? theme.primary : theme.backgroundSelected,
        },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} color={theme.primary} size={18} />
      <LabelText style={styles.buttonText}>{text}</LabelText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  button: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  buttonText: {
    fontSize: 17,
  },
  iosPicker: {
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
});
