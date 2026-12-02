import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { SectionCard } from '@/components/section-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { useTripsRepository } from '@/hooks/use-trips';
import { gerarViagensDeExemplo } from '@/lib/demo-trips';

/**
 * Dados de demonstração para prints e GIFs do portfólio. A tela de Ajustes só mostra esta
 * seção em modo de desenvolvimento (`__DEV__`).
 */
export function DemoDataSection() {
  const repository = useTripsRepository();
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
      const existentes = await repository.contarExemplos();
      if (existentes > 0) {
        Alert.alert(
          'Já há dados de exemplo',
          `Existem ${existentes} viagens de exemplo. Apague-as antes de gerar de novo.`
        );
        return;
      }
      const criadas = await repository.criarVarias(gerarViagensDeExemplo(new Date()));
      showToast({ message: `${criadas} viagens de exemplo criadas.` });
    });
  }

  function confirmDelete() {
    void run(async () => {
      const existentes = await repository.contarExemplos();
      if (existentes === 0) {
        Alert.alert('Nada para apagar', 'Não há viagens de exemplo.');
        return;
      }
      Alert.alert(
        'Apagar dados de exemplo?',
        `${existentes} viagens de exemplo serão apagadas. As viagens que você registrou não mudam.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Apagar',
            style: 'destructive',
            onPress: () =>
              void run(async () => {
                const apagadas = await repository.excluirExemplos();
                showToast({ message: `${apagadas} viagens de exemplo apagadas.` });
              }),
          },
        ]
      );
    });
  }

  return (
    <SectionCard title="Dados de demonstração" description="Visível só em desenvolvimento">
      <ThemedText type="small" themeColor="textSecondary">
        Cerca de 4 meses de viagens em Manaus com nomes de locais públicos, para prints e
        apresentações. Ficam marcadas e podem ser apagadas sem tocar nas viagens reais.
      </ThemedText>
      <Button title="Gerar dados de exemplo" variant="outline" loading={busy} onPress={generate} />
      <Button title="Apagar dados de exemplo" variant="danger" disabled={busy} onPress={confirmDelete} />
    </SectionCard>
  );
}
