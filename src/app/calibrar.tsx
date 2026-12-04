import Storage from 'expo-sqlite/kv-store';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { CalibrationCard } from '@/components/calibration-card';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { useAllQuotes } from '@/hooks/use-quotes';
import { useSettings } from '@/hooks/use-settings';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { useTheme } from '@/hooks/use-theme';
import {
  calibrarTarifa,
  CHAVE_TARIFAS_ANTERIORES,
  comparativoPorApp,
  GRUPO_DO_MODO,
  guardarTarifasAnteriores,
  lerTarifasAnteriores,
  patchDasTarifas,
  semTarifasAnteriores,
  type TarifasAnteriores,
} from '@/lib/calibracao';
import { QUOTE_MODE_LABELS, QUOTE_MODES, type QuoteMode } from '@/lib/cotacoes';
import { formatarReais } from '@/lib/currency';
import { validateChange } from '@/lib/settings';

/** Ajustes → Calibrar tarifas: as cotações reais ajustam a estimativa dos apps de corrida. */
export default function CalibrarTarifasScreen() {
  const router = useRouter();
  const theme = useTheme();
  const showToast = useToast();
  const { settings, updateSettings, loading: loadingSettings } = useSettings();
  const { quotes, loading, error } = useAllQuotes();
  const { busy, run } = useSingleFlight();
  const [anteriores, setAnteriores] = useState<TarifasAnteriores>({});

  useEffect(() => {
    let active = true;
    Storage.getItemAsync(CHAVE_TARIFAS_ANTERIORES)
      .then((texto) => {
        if (active) setAnteriores(lerTarifasAnteriores(texto));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (loading || loadingSettings) {
    return (
      <Screen variant="stack" contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Calculando a calibração" />
      </Screen>
    );
  }

  /** Salva os Ajustes e, depois, o que fica guardado para desfazer. */
  function salvar(modo: QuoteMode, patch: ReturnType<typeof patchDasTarifas>, proximas: string, mensagem: string) {
    const erro = validateChange(settings, patch);
    if (erro) {
      Alert.alert('Não foi possível atualizar', erro);
      return;
    }
    run(async () => {
      await Storage.setItemAsync(CHAVE_TARIFAS_ANTERIORES, proximas);
      await updateSettings(patch);
      setAnteriores(lerTarifasAnteriores(proximas));
      showToast({ message: mensagem });
      return true;
    }).catch(() => Alert.alert('Não foi possível salvar', `Tente de novo (${QUOTE_MODE_LABELS[modo]}).`));
  }

  function confirmApply(modo: QuoteMode) {
    const atuais = settings[GRUPO_DO_MODO[modo]];
    const sugeridas = calibrarTarifa(quotes, modo, atuais, settings.traffic).tarifasSugeridas;
    if (!sugeridas) return;
    Alert.alert(
      `Atualizar ${QUOTE_MODE_LABELS[modo].toLowerCase()}?`,
      `Bandeirada ${formatarReais(sugeridas.baseFare)}, ${formatarReais(sugeridas.perKm)} por km e ${formatarReais(sugeridas.perMinute)} por minuto. A corrida mínima não muda. Dá para desfazer depois.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Atualizar',
          onPress: () =>
            salvar(
              modo,
              patchDasTarifas(modo, sugeridas),
              guardarTarifasAnteriores(anteriores, modo, atuais),
              'Ajustes atualizados pelas suas cotações.'
            ),
        },
      ]
    );
  }

  function confirmUndo(modo: QuoteMode) {
    const valores = anteriores[modo];
    if (!valores) return;
    Alert.alert(
      'Desfazer a atualização?',
      `Volta para bandeirada ${formatarReais(valores.baseFare)}, ${formatarReais(valores.perKm)} por km e ${formatarReais(valores.perMinute)} por minuto.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desfazer',
          onPress: () =>
            salvar(
              modo,
              patchDasTarifas(modo, valores),
              semTarifasAnteriores(anteriores, modo),
              'Ajustes de antes restaurados.'
            ),
        },
      ]
    );
  }

  if (quotes.length === 0) {
    return (
      <Screen variant="stack">
        {error ? <Notice icon="warning" message={error} /> : null}
        <EmptyState
          icon="receipt"
          title="Sem cotações para calibrar"
          description="Na Comparar, toque em “Conferir preço” num cartão de app de corrida e, ao voltar, informe quanto deu. Com 5 cotações de um modo, a calibração começa.">
          <Button title="Voltar" variant="outline" onPress={() => router.back()} />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <Screen variant="stack">
      {error ? <Notice icon="warning" message={error} /> : null}
      <ThemedText type="small" themeColor="textSecondary">
        Compara os preços que você viu nos apps com a estimativa dos seus ajustes. Nada muda sem
        você tocar em “Atualizar ajustes”.
      </ThemedText>
      {QUOTE_MODES.map((modo) => {
        const tarifas = settings[GRUPO_DO_MODO[modo]];
        return (
          <CalibrationCard
            key={modo}
            resultado={calibrarTarifa(quotes, modo, tarifas, settings.traffic)}
            comparativo={comparativoPorApp(quotes, modo, tarifas, settings.traffic)}
            tarifas={tarifas}
            anteriores={anteriores[modo]}
            busy={busy}
            onApply={() => confirmApply(modo)}
            onUndo={() => confirmUndo(modo)}
          />
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
  },
});
