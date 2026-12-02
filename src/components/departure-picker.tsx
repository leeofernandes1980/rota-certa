import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoiceChips, type ChoiceChip } from '@/components/choice-chips';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { minutosDoDia } from '@/lib/comparador';
import { formatTimeHHMM } from '@/lib/settings';

/** Horário de partida: agora (acompanha o relógio) ou um horário fixo. */
export type Partida = { tipo: 'agora' } | { tipo: 'horario'; minutos: number };

const PARTIDAS_FIXAS = [
  { rotulo: '07:30', minutos: 7 * 60 + 30 },
  { rotulo: '12:00', minutos: 12 * 60 },
  { rotulo: '18:00', minutos: 18 * 60 },
] as const;

type ChipValue = 'agora' | (typeof PARTIDAS_FIXAS)[number]['rotulo'] | 'escolher';

/** Data qualquer com o horário pedido (o seletor só usa hora e minuto). */
function dateAt(minutos: number): Date {
  return new Date(2000, 0, 1, Math.floor(minutos / 60), minutos % 60);
}

export type DeparturePickerProps = {
  value: Partida;
  onChange: (partida: Partida) => void;
  /** Minuto atual do dia, ponto de partida do seletor de horário. */
  currentMinute: number;
};

/**
 * Escolha do horário de partida: "Agora", horários prontos e "Escolher horário" (seletor
 * nativo: diálogo no Android, roda de horários no iOS).
 */
export function DeparturePicker({ value, onChange, currentMinute }: DeparturePickerProps) {
  const theme = useTheme();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [iosPickerOpen, setIosPickerOpen] = useState(false);

  const horario = value.tipo === 'horario' ? formatTimeHHMM(value.minutos) : null;
  const fixa = PARTIDAS_FIXAS.find((partida) => partida.rotulo === horario);
  const selected: ChipValue = value.tipo === 'agora' ? 'agora' : (fixa?.rotulo ?? 'escolher');
  const customTime = selected === 'escolher' ? horario : null;
  const pickerMinutes = value.tipo === 'horario' ? value.minutos : currentMinute;

  const options: ChoiceChip<ChipValue>[] = [
    { value: 'agora', label: 'Agora' },
    ...PARTIDAS_FIXAS.map(({ rotulo }) => ({ value: rotulo, label: rotulo })),
    {
      value: 'escolher',
      label: customTime ?? 'Escolher horário',
      icon: 'clock',
      accessibilityLabel: customTime
        ? `Horário escolhido: ${customTime}. Toque para mudar`
        : 'Escolher horário',
    },
  ];

  function chooseTime(date: Date) {
    onChange({ tipo: 'horario', minutos: minutosDoDia(date) });
  }

  function handlePress(chip: ChipValue) {
    if (chip === 'escolher') {
      if (Platform.OS === 'android') {
        DateTimePickerAndroid.open({
          value: dateAt(pickerMinutes),
          mode: 'time',
          is24Hour: true,
          onValueChange: (_event, date) => chooseTime(date),
        });
      } else if (Platform.OS === 'ios') {
        setIosPickerOpen((open) => !open);
      }
      return;
    }

    setIosPickerOpen(false);
    const preset = PARTIDAS_FIXAS.find((partida) => partida.rotulo === chip);
    onChange(preset ? { tipo: 'horario', minutos: preset.minutos } : { tipo: 'agora' });
  }

  return (
    <View style={styles.container}>
      <ChoiceChips
        accessibilityLabel="Horário de partida"
        options={options}
        value={selected}
        onPress={handlePress}
      />
      {Platform.OS === 'ios' && iosPickerOpen ? (
        <View style={styles.iosPicker}>
          <DateTimePicker
            value={dateAt(pickerMinutes)}
            mode="time"
            display="spinner"
            locale="pt-BR"
            textColor={theme.text}
            themeVariant={scheme}
            onValueChange={(_event, date) => chooseTime(date)}
          />
          <Button title="Pronto" variant="outline" onPress={() => setIosPickerOpen(false)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  iosPicker: {
    gap: Spacing.two,
  },
});
