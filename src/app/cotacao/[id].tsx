import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { describeQuoteError } from '@/db/quotes-repository';
import { useQuotesRepository } from '@/hooks/use-quotes';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { useTheme } from '@/hooks/use-theme';
import { APPS, noApp } from '@/lib/apps-de-corrida';
import { formatarData, formatarHora } from '@/lib/calendar';
import { QUOTE_MODE_LABELS, validarValorCotacao, type Quote } from '@/lib/cotacoes';
import { centavosParaTexto, formatarCentavos, parseReaisParaCentavos } from '@/lib/currency';
import { formatarDistancia } from '@/lib/routing';

type LoadState = { status: 'loading' } | { status: 'ready'; quote: Quote } | { status: 'missing' };

/** Corrigir o valor de uma cotação ou excluí-la. */
export default function EditarCotacaoScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const quoteId = Number(id);
  const repository = useQuotesRepository();
  const { busy, run } = useSingleFlight();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const request = Number.isInteger(quoteId) ? repository.buscar(quoteId) : Promise.resolve(null);
    request
      .then((quote) => {
        if (!active) return;
        setState(quote ? { status: 'ready', quote } : { status: 'missing' });
        if (quote) setTexto(centavosParaTexto(quote.valorCentavos));
      })
      .catch(() => {
        if (active) setState({ status: 'missing' });
      });
    return () => {
      active = false;
    };
  }, [repository, quoteId]);

  if (state.status === 'loading') {
    return (
      <Screen variant="stack" contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando a cotação" />
      </Screen>
    );
  }

  if (state.status === 'missing') {
    return (
      <Screen variant="stack">
        <EmptyState icon="receipt" title="Cotação não encontrada" description="Ela pode ter sido excluída.">
          <Button title="Voltar" variant="outline" onPress={() => router.back()} />
        </EmptyState>
      </Screen>
    );
  }

  const { quote } = state;
  const quando = new Date(quote.criadoEm);

  function salvar() {
    const valorCentavos = parseReaisParaCentavos(texto);
    const mensagem = validarValorCotacao(valorCentavos);
    if (mensagem || valorCentavos === null) {
      setErro(mensagem);
      return;
    }
    run(async () => {
      await repository.atualizarValor(quote.id, valorCentavos);
      router.back();
      return true;
    }).catch((error: unknown) => setErro(describeQuoteError(error)));
  }

  function confirmDelete() {
    Alert.alert(
      'Excluir cotação?',
      `A cotação de ${formatarCentavos(quote.valorCentavos)} ${noApp(APPS[quote.app])} será apagada.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            repository
              .excluir(quote.id)
              .then(() => router.back())
              .catch(() => Alert.alert('Não foi possível excluir', 'Tente de novo.'));
          },
        },
      ]
    );
  }

  return (
    <Screen variant="stack">
      <ThemedView type="backgroundElement" style={styles.summary}>
        <ThemedText type="smallBold">
          {APPS[quote.app].nome} · {QUOTE_MODE_LABELS[quote.modo]}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatarData(quando)} às {formatarHora(quando)} · {formatarDistancia(quote.distanciaM)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Estimativa do Rota Certa na hora: {formatarCentavos(quote.estimativaCentavos)}
          {quote.exemplo ? ' (cotação de exemplo)' : ''}
        </ThemedText>
      </ThemedView>

      <TextField
        label="Preço que o app mostrou (R$)"
        value={texto}
        onChangeText={(value) => {
          setTexto(value);
          setErro(null);
        }}
        keyboardType="decimal-pad"
        returnKeyType="done"
        onSubmitEditing={salvar}
        error={erro}
      />
      <Button title="Salvar" loading={busy} onPress={salvar} />
      <Button title="Excluir cotação" icon="delete" variant="danger" disabled={busy} onPress={confirmDelete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
  },
  summary: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.one,
  },
});
