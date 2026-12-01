import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function CompararScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">Comparar</ThemedText>
      <ThemedText themeColor="textSecondary">
        Aqui vão aparecer o custo e o tempo de cada opção: carro próprio, ônibus, carro por app e
        moto por app.
      </ThemedText>
    </Screen>
  );
}
