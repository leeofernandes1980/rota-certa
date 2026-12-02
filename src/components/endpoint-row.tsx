import { StyleSheet, View } from 'react-native';

import { EndpointBadge } from '@/components/endpoint-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export type EndpointRowProps = {
  ponto: 'origem' | 'destino';
  nome: string;
  /** Linhas máximas do nome antes das reticências (padrão: 1). */
  numberOfLines?: number;
};

/** Linha "A Origem" / "B Destino" com o selo e o nome do ponto. */
export function EndpointRow({ ponto, nome, numberOfLines = 1 }: EndpointRowProps) {
  const label = ponto === 'origem' ? 'Origem' : 'Destino';

  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${nome}`}>
      <EndpointBadge ponto={ponto} size={24} />
      <ThemedText type="smallBold" numberOfLines={numberOfLines} style={styles.name}>
        {nome}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: {
    flex: 1,
  },
});
