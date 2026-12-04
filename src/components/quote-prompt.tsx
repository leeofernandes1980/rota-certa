import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Spacing } from '@/constants/theme';
import { useQuotesRepository } from '@/hooks/use-quotes';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { useTheme } from '@/hooks/use-theme';
import { describeQuoteError } from '@/db/quotes-repository';
import { APPS, noApp } from '@/lib/apps-de-corrida';
import { validarValorCotacao, type CotacaoPendente } from '@/lib/cotacoes';
import { formatarCentavos, parseReaisParaCentavos } from '@/lib/currency';
import { minutosDoDia } from '@/lib/transito';

export type QuotePromptProps = {
  pendente: CotacaoPendente;
  /** Salvou ou ignorou: a tela fecha o cartão. */
  onClose: () => void;
};

/**
 * Cartão discreto "Quanto deu no [app]?", mostrado ao voltar do app de corrida. Salvar guarda a
 * cotação; Ignorar só fecha.
 */
export function QuotePrompt({ pendente, onClose }: QuotePromptProps) {
  const theme = useTheme();
  const showToast = useToast();
  const repository = useQuotesRepository();
  const { busy, run } = useSingleFlight();
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  function salvar() {
    const valorCentavos = parseReaisParaCentavos(texto);
    const mensagem = validarValorCotacao(valorCentavos);
    if (mensagem || valorCentavos === null) {
      setErro(mensagem);
      return;
    }

    run(async () => {
      const agora = new Date();
      await repository.inserir(
        {
          app: pendente.app,
          modo: pendente.modo,
          ...pendente.rota,
          horario: minutosDoDia(agora),
          valorCentavos,
          estimativaCentavos: pendente.estimativaCentavos,
          viagemS: pendente.viagemS,
        },
        agora
      );
      showToast({ message: `Cotação salva: ${formatarCentavos(valorCentavos)} ${noApp(APPS[pendente.app])}.` });
      onClose();
      return true;
    }).catch((error: unknown) => setErro(describeQuoteError(error)));
  }

  return (
    <View
      style={[styles.card, { borderColor: theme.backgroundSelected, backgroundColor: theme.background }]}>
      <ThemedText type="smallBold" accessibilityRole="header">
        Quanto deu {noApp(APPS[pendente.app])}?
      </ThemedText>
      <TextField
        label="Preço que o app mostrou (R$)"
        value={texto}
        onChangeText={(value) => {
          setTexto(value);
          setErro(null);
        }}
        keyboardType="decimal-pad"
        placeholder="Ex.: 18,40"
        returnKeyType="done"
        onSubmitEditing={salvar}
        error={erro}
      />
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button title="Ignorar" variant="outline" disabled={busy} onPress={onClose} />
        </View>
        <View style={styles.flex}>
          <Button title="Salvar" loading={busy} onPress={salvar} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
