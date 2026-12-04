import * as Clipboard from 'expo-clipboard';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Linking from 'expo-linking';
import Storage from 'expo-sqlite/kv-store';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { useToast } from '@/components/toast';
import { MOSTRAR_DADOS_DE_DEMONSTRACAO } from '@/constants/app';
import { Spacing } from '@/constants/theme';
import { useSingleFlight } from '@/hooks/use-single-flight';
import {
  abrirAppDeCorrida,
  APPS,
  type AppDeCorridaId,
  type OrigemCorrida,
  type PontoFixo,
} from '@/lib/apps-de-corrida';
import { ehLocalDeExemplo } from '@/lib/demo-places';
import type { ComparisonRoute } from '@/lib/route-endpoints';

export type RideAppActionsProps = {
  /** Apps escolhidos nos Ajustes. */
  apps: readonly AppDeCorridaId[];
  rota: ComparisonRoute;
  /** Chamado depois do aceite do aviso e antes de abrir o app (para perguntar o valor na volta). */
  onOpen: (app: AppDeCorridaId) => void;
  /** Chamado se a abertura falhar depois de `onOpen`. */
  onFail: () => void;
};

function confirmar(aviso: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Conferir o preço no app?',
      aviso,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continuar', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

/** Origem e destino da corrida a partir da rota comparada, ou `null` sem coordenadas. */
function pontosDaCorrida(rota: ComparisonRoute): { origem: OrigemCorrida; destino: PontoFixo } | null {
  if (!rota.trajeto) return null;
  const origem: OrigemCorrida = rota.origemAtual
    ? { tipo: 'atual' }
    : { tipo: 'ponto', ...rota.trajeto.origem, nome: rota.origemNome, endereco: rota.origemEndereco };
  const destino: PontoFixo = {
    ...rota.trajeto.destino,
    nome: rota.destinoNome,
    endereco: rota.destinoEndereco,
  };
  return { origem, destino };
}

/**
 * Log do link do Uber para conferir no aparelho (`adb logcat`). Só em desenvolvimento ou no APK
 * de demonstração, e só com locais de exemplo: nunca registra coordenadas reais do usuário.
 */
function registrarLinkDeExemplo(rota: ComparisonRoute, url: string) {
  if (!(__DEV__ || MOSTRAR_DADOS_DE_DEMONSTRACAO) || !rota.trajeto) return;
  const origemOk = rota.origemAtual || ehLocalDeExemplo(rota.trajeto.origem);
  if (origemOk && ehLocalDeExemplo(rota.trajeto.destino)) {
    console.log(`[apps-de-corrida] link do Uber: ${url}`);
  }
}

/** Botões "Conferir preço no [app]" dos cartões de carro e moto por app. */
export function RideAppActions({ apps, rota, onOpen, onFail }: RideAppActionsProps) {
  const showToast = useToast();
  const { busy, run } = useSingleFlight();
  const pontos = pontosDaCorrida(rota);
  if (!pontos || apps.length === 0) return null;
  const { origem, destino } = pontos;

  function conferir(id: AppDeCorridaId) {
    let abriu = false;
    run(async () => {
      await abrirAppDeCorrida({
        app: APPS[id],
        origem,
        destino,
        plataforma: Platform.OS,
        armazenamento: Storage,
        confirmar,
        copiar: Clipboard.setStringAsync,
        avisar: (message) => showToast({ message }),
        abrirPacote: IntentLauncher.openApplication,
        abrirUrl: Linking.openURL,
        aoMontarLink: (url) => registrarLinkDeExemplo(rota, url),
        aoAbrir: () => {
          abriu = true;
          onOpen(id);
        },
      });
    }).catch(() => {
      if (abriu) onFail();
      Alert.alert('Não foi possível abrir', 'Tente de novo.');
    });
  }

  return (
    <View style={styles.actions}>
      {apps.map((id) => (
        <Button
          key={id}
          title={`Conferir preço no ${APPS[id].nome}`}
          variant="outline"
          icon="search"
          accessibilityHint={
            APPS[id].abertura === 'link'
              ? `Abre o ${APPS[id].nome} com a origem e o destino`
              : `Copia o endereço do destino e abre o ${APPS[id].nome}`
          }
          disabled={busy}
          onPress={() => conferir(id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
});
