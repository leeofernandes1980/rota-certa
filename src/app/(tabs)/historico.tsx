import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function HistoricoScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">Histórico</ThemedText>
      <ThemedText themeColor="textSecondary">
        Seus deslocamentos registrados e quanto você gastou com transporte no mês vão aparecer
        aqui.
      </ThemedText>
    </Screen>
  );
}
