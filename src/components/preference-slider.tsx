import Slider from '@react-native-community/slider';
import { StyleSheet, View } from 'react-native';

import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Níveis do controle, de "só economia" (0) a "só rapidez" (1). */
const NIVEIS = ['Só economia', 'Mais economia', 'Equilíbrio', 'Mais rapidez', 'Só rapidez'];
const PASSOS = NIVEIS.length - 1;

export type PreferenceSliderProps = {
  /** 0 = só economia, 1 = só rapidez. */
  value: number;
  /** Enquanto arrasta (para a lista reagir na hora). */
  onChange: (value: number) => void;
  /** Ao soltar (para salvar). */
  onCommit: (value: number) => void;
};

/** Controle deslizante "Economia ↔ Rapidez" em 5 níveis. */
export function PreferenceSlider({ value, onChange, onCommit }: PreferenceSliderProps) {
  const theme = useTheme();
  const step = Math.round(Math.min(1, Math.max(0, value)) * PASSOS);

  return (
    <View style={styles.container}>
      <View style={styles.ends}>
        <LabelText type="smallBold">Economia</LabelText>
        <LabelText type="smallBold">Rapidez</LabelText>
      </View>
      {/*
        Sem `accessibilityIncrements`: no Android a biblioteca converte cada item com
        Integer.parseInt e quebraria com rótulos em texto. O nível vai no texto abaixo.
      */}
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={PASSOS}
        step={1}
        value={step}
        onValueChange={(next) => onChange(next / PASSOS)}
        onSlidingComplete={(next) => onCommit(next / PASSOS)}
        minimumTrackTintColor={theme.primary}
        maximumTrackTintColor={theme.trackInactive}
        thumbTintColor={theme.primary}
        accessibilityLabel="Preferência entre economia e rapidez"
      />
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        Prioridade: {NIVEIS[step].toLowerCase()}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  ends: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  slider: {
    width: '100%',
    height: 44,
  },
});
