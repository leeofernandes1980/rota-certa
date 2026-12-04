import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { SectionCard } from '@/components/section-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSingleFlight } from '@/hooks/use-single-flight';
import type { ContagemExemplos } from '@/db/demo-data';
import { PLACE_TYPE_LABELS } from '@/lib/places';

function descreverContagem({ viagens, locais, cotacoes }: ContagemExemplos): string {
  return `${viagens} ${viagens === 1 ? 'viagem' : 'viagens'}, ${locais} ${locais === 1 ? 'local' : 'locais'} e ${cotacoes} ${cotacoes === 1 ? 'cotação' : 'cotações'}`;
}

/**
 * Dados de demonstração para prints e GIFs do portfólio: viagens, locais salvos e cotações de
 * exemplo.
 * A tela de Ajustes só mostra esta seção em desenvolvimento (`__DEV__`) ou no modo
 * demonstração (`EXPO_PUBLIC_MODO_DEMO=true`, ver `src/lib/demo-mode.ts`).
 */
export function DemoDataSection() {
  const demo = useDemoData();
  const showToast = useToast();
  // Toque duplo em "Gerar" nunca cria os dados de exemplo duas vezes.
  const { busy, run: runOnce } = useSingleFlight();

  function run(task: () => Promise<void>) {
    return runOnce(async () => {
      try {
        await task();
      } catch {
        Alert.alert('Não foi possível concluir', 'Tente de novo.');
      }
    });
  }

  function generate() {
    void run(async () => {
      const existentes = await demo.contar();
      if (existentes.viagens + existentes.locais + existentes.cotacoes > 0) {
        Alert.alert(
          'Já há dados de exemplo',
          `Existem ${descreverContagem(existentes)} de exemplo. Apague-os antes de gerar de novo.`
        );
        return;
      }
      const criados = await demo.gerar();
      showToast({ message: `${descreverContagem(criados)} de exemplo criados.` });
      if (criados.convertidos.length > 0) {
        const tipos = criados.convertidos.map((tipo) => PLACE_TYPE_LABELS[tipo]).join(' e ');
        Alert.alert(
          'Seus locais continuam na tela inicial',
          `Você já tinha ${tipos} salvo, então o local de exemplo entrou como "Outro". Para prints sem endereços reais, use um aparelho sem locais salvos.`
        );
      }
    });
  }

  function confirmDelete() {
    void run(async () => {
      const existentes = await demo.contar();
      if (existentes.viagens + existentes.locais + existentes.cotacoes === 0) {
        Alert.alert('Nada para apagar', 'Não há dados de exemplo.');
        return;
      }
      Alert.alert(
        'Apagar dados de exemplo?',
        `${descreverContagem(existentes)} de exemplo serão apagados. As viagens, os locais e as cotações que você salvou não mudam.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Apagar',
            style: 'destructive',
            onPress: () =>
              void run(async () => {
                const apagados = await demo.apagar();
                showToast({ message: `${descreverContagem(apagados)} de exemplo apagados.` });
              }),
          },
        ]
      );
    });
  }

  return (
    <SectionCard title="Dados de demonstração" description="Para prints e apresentações">
      <ThemedText type="small" themeColor="textSecondary">
        Cerca de 4 meses de viagens em Manaus e os locais Casa, Trabalho e Parque do Mindu de
        exemplo, todos em pontos públicos. Ficam marcados e podem ser apagados sem tocar nos
        seus dados.
      </ThemedText>
      <Button title="Gerar dados de exemplo" variant="outline" loading={busy} onPress={generate} />
      <Button title="Apagar dados de exemplo" variant="danger" disabled={busy} onPress={confirmDelete} />
    </SectionCard>
  );
}
