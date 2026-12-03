import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SAVED_VISIBLE_MS = 1800;

export type CommitTextFieldProps<T> = {
  label: string;
  value: T;
  /** Valor salvo → texto exibido. */
  format: (value: T) => string;
  /** Texto digitado → valor, ou `null` se o texto for inválido. */
  parse: (text: string) => T | null;
  /** Mensagem quando `parse` devolve `null`. */
  invalidMessage: string;
  /** Texto antes do valor (ex.: "R$"). */
  prefix?: string;
  /** Unidade depois do valor (ex.: "km/l", "min"). */
  suffix?: string;
  keyboardType?: KeyboardTypeOptions;
  placeholder?: string;
  /** Explicação curta abaixo do campo. */
  help?: string;
  /**
   * Chamado ao sair do campo com um valor novo. Retorna a mensagem de erro, ou `null` quando
   * o valor foi aceito e salvo (aí o campo mostra "Salvo").
   */
  onCommit: (value: T) => Promise<string | null>;
};

/**
 * Campo de texto que converte, valida e salva ao perder o foco, mostrando "Salvo" ou o erro.
 * Base do `NumberField` e do `TimeField`.
 */
export function CommitTextField<T>({
  label,
  value,
  format,
  parse,
  invalidMessage,
  prefix,
  suffix,
  keyboardType,
  placeholder,
  help,
  onCommit,
}: CommitTextFieldProps<T>) {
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

  const text = draft ?? format(value);

  async function handleBlur() {
    setFocused(false);
    if (draft === null) return;

    const parsed = parse(draft);
    if (parsed === null) {
      setError(invalidMessage);
      return;
    }

    if (Object.is(parsed, value)) {
      setDraft(null);
      setError(null);
      return;
    }

    const message = await onCommit(parsed);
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
        <LabelText type="small" style={styles.label}>
          {label}
        </LabelText>
        {saved ? (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(300)}>
            <LabelText
              type="small"
              accessibilityLiveRegion="polite"
              style={{ color: theme.primary }}>
              Salvo
            </LabelText>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.inputBox, { backgroundColor: theme.background, borderColor }]}>
        {prefix ? (
          <LabelText themeColor="textSecondary" style={styles.affix}>
            {prefix}
          </LabelText>
        ) : null}
        <TextInput
          value={text}
          onChangeText={(next) => {
            setDraft(next);
            setSaved(false);
          }}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          keyboardType={keyboardType}
          returnKeyType="done"
          selectTextOnFocus
          accessibilityLabel={suffix ? `${label}, em ${suffix}` : label}
          accessibilityHint={error ?? help}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.primary}
          style={[styles.input, { color: theme.text }]}
        />
        {suffix ? (
          <LabelText themeColor="textSecondary" style={styles.affix}>
            {suffix}
          </LabelText>
        ) : null}
      </View>

      {help ? (
        <ThemedText
          type="small"
          themeColor="textSecondary"
          // O leitor de tela já ouve o texto como dica do campo.
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {help}
        </ThemedText>
      ) : null}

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
