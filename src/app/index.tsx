import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function InicioScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">Para onde vamos?</ThemedText>
      <ThemedText themeColor="textSecondary">
        Em breve você vai escolher a origem e o destino e descobrir a forma mais barata e mais
        rápida de chegar.
      </ThemedText>
    </Screen>
  );
}
