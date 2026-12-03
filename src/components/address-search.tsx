import { useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/lib/address';
import { GeocodingError, searchAddress, type AddressSearchResult } from '@/lib/geocoding';

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'done'; query: string; results: AddressSearchResult[] };

export type AddressSearchProps = {
  /** Posição do usuário, para priorizar resultados próximos. */
  near: Coordinates | null;
  onSelect: (result: AddressSearchResult) => void;
};

/**
 * Busca de endereço (Nominatim). Só busca ao tocar em "Buscar" ou no Enter do teclado,
 * nunca a cada letra, como pede a política de uso do serviço.
 */
export function AddressSearch({ near, onSelect }: AddressSearchProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const loading = state.status === 'loading';

  async function runSearch() {
    if (loading) return;
    Keyboard.dismiss();
    setState({ status: 'loading' });
    try {
      const results = await searchAddress(query, near);
      setState({ status: 'done', query: query.trim(), results });
    } catch (error) {
      setState({
        status: 'error',
        message:
          error instanceof GeocodingError
            ? error.message
            : 'Não foi possível buscar agora. Tente de novo.',
      });
    }
  }

  function select(result: AddressSearchResult) {
    onSelect(result);
    setState({ status: 'idle' });
  }

  return (
    <View style={styles.container}>
      <TextField
        label="Buscar endereço"
        value={query}
        onChangeText={setQuery}
        placeholder="Rua, número, bairro ou nome do lugar"
        returnKeyType="search"
        autoCorrect={false}
        onSubmitEditing={runSearch}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buscar"
            accessibilityState={{ disabled: loading, busy: loading }}
            disabled={loading}
            onPress={runSearch}
            style={({ pressed }) => [
              styles.searchButton,
              { backgroundColor: theme.primary },
              (pressed || loading) && styles.dimmed,
            ]}>
            {loading ? (
              <ActivityIndicator color={theme.background} size="small" />
            ) : (
              <Icon name="search" color={theme.background} size={16} />
            )}
            <LabelText type="smallBold" style={{ color: theme.background }}>
              Buscar
            </LabelText>
          </Pressable>
        }
      />

      {state.status === 'error' ? (
        <ThemedText type="small" accessibilityLiveRegion="polite" style={{ color: theme.danger }}>
          {state.message}
        </ThemedText>
      ) : null}

      {state.status === 'done' && state.results.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          Nenhum endereço encontrado para “{state.query}”. Tente incluir o número, o bairro ou a
          cidade.
        </ThemedText>
      ) : null}

      {state.status === 'done' && state.results.length > 0 ? (
        <View
          style={[styles.results, { borderColor: theme.backgroundSelected }]}
          accessibilityLabel={`${state.results.length} resultados`}>
          {state.results.map((result, index) => (
            <Pressable
              key={result.id}
              accessibilityRole="button"
              accessibilityLabel={`${result.title}, ${result.subtitle}`}
              accessibilityHint="Usa este endereço"
              onPress={() => select(result)}
              style={({ pressed }) => [
                styles.resultRow,
                { backgroundColor: theme.background },
                index > 0 && { borderTopColor: theme.backgroundSelected, borderTopWidth: 1 },
                pressed && styles.dimmed,
              ]}>
              <Icon name="place" color={theme.primary} size={20} />
              <View style={styles.resultTexts}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {result.title}
                </ThemedText>
                {result.subtitle ? (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                    {result.subtitle}
                  </ThemedText>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {state.status === 'done' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.attribution}>
          Dados de endereço © colaboradores do OpenStreetMap
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 38,
    borderRadius: 9,
    paddingHorizontal: Spacing.three,
  },
  dimmed: {
    opacity: 0.6,
  },
  results: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    minHeight: 56,
  },
  resultTexts: {
    flex: 1,
    gap: Spacing.half,
  },
  attribution: {
    fontSize: 12,
    lineHeight: 16,
  },
});
