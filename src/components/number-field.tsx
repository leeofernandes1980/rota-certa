import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimalBR, parseDecimalBR } from '@/lib/settings';

const SAVED_VISIBLE_MS = 1800;

export type NumberFieldProps = {
  label: string;
  value: number;
  /** Texto antes do número (ex.: "R$"). */
  prefix?: string;
  /** Unidade depois do número (ex.: "km/l", "/km", "min"). */
  suffix?: string;
  /** Casas decimais exibidas e salvas. Sem valor: até 2 casas, sem zeros extras. */
  decimals?: number;
  /**
   * Chamado ao sair do campo com um número novo. Retorna a mensagem de erro, ou `null`
   * quando o valor foi aceito e salvo (aí o campo mostra "Salvo").
   */
  onCommit: (value: number) => Promise<string | null>;
};

/** Campo numérico em pt-BR (aceita vírgula), que salva ao perder o foco. */
export function NumberField({ label, value, prefix, suffix, decimals, onCommit }: NumberFieldProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), SAVED_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  const formatOptions = { minDecimals: decimals ?? 0, maxDecimals: decimals ?? 2 };
  const text = draft ?? formatDecimalBR(value, formatOptions);

  async function handleBlur() {
    setFocused(false);
    if (draft === null) return;

    const parsed = parseDecimalBR(draft);
    if (parsed === null) {
      setError('Informe um número válido.');
      return;
    }

    const factor = 10 ** formatOptions.maxDecimals;
    const rounded = Math.round(parsed * factor) / factor;
    if (rounded === value) {
      setDraft(null);
      setError(null);
      return;
    }

    const message = await onCommit(rounded);
    if (message) {
      setError(message);
      return;
    }
    setDraft(null);
    setError(null);
    setSaved(true);
  }

  const borderColor = error ? theme.danger : focused ? theme.primary : theme.backgroundSelected;

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <ThemedText type="small" style={styles.label}>
          {label}
        </ThemedText>
        {saved ? (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(300)}>
            <ThemedText
              type="small"
              accessibilityLiveRegion="polite"
              style={{ color: theme.primary }}>
              Salvo
            </ThemedText>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.inputBox, { backgroundColor: theme.background, borderColor }]}>
        {prefix ? (
          <ThemedText themeColor="textSecondary" style={styles.affix}>
            {prefix}
          </ThemedText>
        ) : null}
        <TextInput
          value={text}
          onChangeText={(next) => {
            setDraft(next);
            setSaved(false);
          }}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
          accessibilityLabel={suffix ? `${label}, em ${suffix}` : label}
          accessibilityHint={error ?? undefined}
          placeholder="0"
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.primary}
          style={[styles.input, { color: theme.text }]}
        />
        {suffix ? (
          <ThemedText themeColor="textSecondary" style={styles.affix}>
            {suffix}
          </ThemedText>
        ) : null}
      </View>

      {error ? (
        <ThemedText type="small" accessibilityLiveRegion="polite" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  label: {
    flexShrink: 1,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    fontSize: 17,
    paddingVertical: Spacing.two,
  },
  affix: {
    fontSize: 16,
  },
});
