import * as IntentLauncher from 'expo-intent-launcher';
import * as Linking from 'expo-linking';
import Storage from 'expo-sqlite/kv-store';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import type { AppDeOnibus } from '@/constants/cidades';
import { Spacing } from '@/constants/theme';
import { useSingleFlight } from '@/hooks/use-single-flight';
import type { Trajeto } from '@/lib/geo';
import { abrirAppDeOnibus, abrirGoogleMaps, buildGoogleMapsTransitUrl } from '@/lib/onibus-links';

export type BusActionsProps = {
  /** Origem e destino; sem eles não dá para abrir as linhas no Google Maps. */
  trajeto: Trajeto | null;
  /** App de previsão da cidade, se houver um configurado. */
  app: AppDeOnibus | null;
};

function confirmar(aviso: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Abrir o Google Maps?',
      aviso,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continuar', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

function mostrarErro() {
  Alert.alert('Não foi possível abrir', 'Tente de novo.');
}

/** Atalhos do ônibus: linhas no Google Maps e previsão em tempo real no app da cidade. */
export function BusActions({ trajeto, app }: BusActionsProps) {
  const { busy, run } = useSingleFlight();
  const url = trajeto ? buildGoogleMapsTransitUrl(trajeto) : null;
  if (!url && !app) return null;

  function abrirLinhas(url: string) {
    run(async () => {
      await abrirGoogleMaps({ url, armazenamento: Storage, confirmar, abrirUrl: Linking.openURL });
    }).catch(mostrarErro);
  }

  function abrirPrevisao(app: AppDeOnibus) {
    run(async () => {
      await abrirAppDeOnibus({
        app,
        plataforma: Platform.OS,
        abrirPacote: IntentLauncher.openApplication,
        abrirUrl: Linking.openURL,
      });
    }).catch(mostrarErro);
  }

  return (
    <View style={styles.actions}>
      {url ? (
        <Button
          title="Ver linhas de ônibus"
          variant="outline"
          icon="map"
          accessibilityHint="Abre o Google Maps em modo transporte público"
          disabled={busy}
          onPress={() => abrirLinhas(url)}
        />
      ) : null}
      {app ? (
        <Button
          title="Previsão em tempo real"
          variant="outline"
          icon="clock"
          accessibilityHint={`Abre o app ${app.nome} ou a página dele na loja`}
          disabled={busy}
          onPress={() => abrirPrevisao(app)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
});
