import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function AjustesScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">Ajustes</ThemedText>
      <ThemedText themeColor="textSecondary">
        Em breve você vai poder ajustar a tarifa do ônibus, o consumo do carro e o preço da
        gasolina.
      </ThemedText>
    </Screen>
  );
}
