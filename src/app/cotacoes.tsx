import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QuoteList } from '@/components/quote-list';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Spacing } from '@/constants/theme';
import { useAllQuotes, useQuotesRepository } from '@/hooks/use-quotes';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { outliersDasCotacoes } from '@/lib/calibracao';
import { gerarCsvCotacoes, NOME_ARQUIVO_CSV_COTACOES } from '@/lib/csv';
import { compartilharCsv, ShareUnavailableError } from '@/lib/share-file';

/** Ajustes → Minhas cotações: os preços que você viu nos apps de corrida. */
export default function MinhasCotacoesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const showToast = useToast();
  const repository = useQuotesRepository();
  const { settings } = useSettings();
  const { quotes, loading, error } = useAllQuotes();
  const [exporting, setExporting] = useState(false);

  const outliers = outliersDasCotacoes(quotes, {
    app_carro: settings.rideCar,
    app_moto: settings.rideMoto,
  }, settings.traffic);

  async function exportar() {
    setExporting(true);
    try {
      await compartilharCsv(NOME_ARQUIVO_CSV_COTACOES, gerarCsvCotacoes(quotes), 'Exportar cotações');
    } catch (exportError) {
      Alert.alert(
        'Não foi possível exportar',
        exportError instanceof ShareUnavailableError ? exportError.message : 'Tente de novo.'
      );
    } finally {
      setExporting(false);
    }
  }

  function confirmDeleteAll() {
    Alert.alert(
      'Excluir todas as cotações?',
      `${quotes.length} ${quotes.length === 1 ? 'cotação será apagada' : 'cotações serão apagadas'}, inclusive as de exemplo. A calibração e a dica de horário recomeçam do zero. Não dá para desfazer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir todas',
          style: 'destructive',
          onPress: () => {
            repository
              .excluirTodas()
              .then((apagadas) =>
                showToast({
                  message: `${apagadas} ${apagadas === 1 ? 'cotação excluída' : 'cotações excluídas'}.`,
                })
              )
              .catch(() => Alert.alert('Não foi possível excluir', 'Tente de novo.'));
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <Screen variant="stack" contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando suas cotações" />
      </Screen>
    );
  }

  return (
    <Screen variant="stack">
      {error ? <Notice icon="warning" message={error} /> : null}

      {quotes.length === 0 ? (
        <EmptyState
          icon="receipt"
          title="Nenhuma cotação ainda"
          description="Na Comparar, toque em “Conferir preço” num cartão de app de corrida. Ao voltar para o Rota Certa, informe quanto deu: a cotação aparece aqui e ajuda a calibrar as estimativas."
        />
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            O preço que você viu no app, a estimativa do Rota Certa na hora e a diferença. Toque
            numa cotação para corrigir o valor ou excluir.
          </ThemedText>
          {outliers.size > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              “Fora do padrão”: o valor destoa muito das outras corridas (talvez um erro de
              digitação ou uma tarifa dinâmica rara) e não entra na calibração.
            </ThemedText>
          ) : null}
          <QuoteList
            quotes={quotes}
            outliers={outliers}
            onOpen={(quote) =>
              router.push({ pathname: '/cotacao/[id]', params: { id: String(quote.id) } })
            }
          />
          <View style={styles.actions}>
            <Button
              title="Exportar CSV"
              icon="share"
              variant="outline"
              loading={exporting}
              onPress={() => void exportar()}
            />
            <Button title="Excluir todas" icon="delete" variant="danger" onPress={confirmDeleteAll} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
  },
  actions: {
    gap: Spacing.two,
  },
});
