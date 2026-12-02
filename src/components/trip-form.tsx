import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DateTimeField } from '@/components/date-time-field';
import { Icon } from '@/components/icon';
import { MODE_ICONS } from '@/components/mode-card';
import { Notice } from '@/components/notice';
import { SectionCard } from '@/components/section-card';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { useTheme } from '@/hooks/use-theme';
import { centavosParaTexto, parseReaisParaCentavos } from '@/lib/currency';
import {
  modoDoComparador,
  TRIP_MODE_LABELS,
  TRIP_NOTE_MAX_LENGTH,
  type TripMode,
} from '@/lib/trips';

/** Uma opção de modo no registro, com a estimativa da comparação. */
export type TripModeChoice = {
  modo: TripMode;
  /** Custo estimado já formatado (faixa nos apps). */
  custo: string;
  tempo: string;
  /** Ex.: "Melhor equilíbrio". */
  selo?: string;
};

export type TripFormResult = {
  modo: TripMode;
  /** ISO 8601. */
  realizadaEm: string;
  custoRealCentavos: number | null;
  observacao: string | null;
};

export type TripFormProps = {
  /** Modos para escolher (registro). Sem eles, o modo é fixo (edição). */
  modeChoices?: readonly TripModeChoice[];
  initialMode: TripMode;
  initialDate: Date;
  initialPaidCentavos: number | null;
  initialNote: string | null;
  /** Texto de referência do valor estimado para o modo escolhido. */
  estimateFor: (modo: TripMode) => string;
  submitLabel: string;
  /** Salva. Retorna a mensagem de erro, ou `null` se deu certo. */
  onSubmit: (result: TripFormResult) => Promise<string | null>;
  /** Quando informado, mostra o botão "Excluir viagem". */
  onDelete?: () => void;
};

/** Formulário de viagem: modo, data e hora, valor pago (opcional) e observação. */
export function TripForm({
  modeChoices,
  initialMode,
  initialDate,
  initialPaidCentavos,
  initialNote,
  estimateFor,
  submitLabel,
  onSubmit,
  onDelete,
}: TripFormProps) {
  const theme = useTheme();
  const [modo, setModo] = useState(initialMode);
  const [realizadaEm, setRealizadaEm] = useState(initialDate);
  const [valorPago, setValorPago] = useState(
    initialPaidCentavos === null ? '' : centavosParaTexto(initialPaidCentavos)
  );
  const [observacao, setObservacao] = useState(initialNote ?? '');
  const [valorError, setValorError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Toque duplo em "Salvar" nunca grava duas vezes.
  const { busy: saving, run } = useSingleFlight();
  // Fixo enquanto o formulário está aberto: o seletor não oferece datas futuras.
  const [today] = useState(() => new Date());

  function submit() {
    void run(async () => {
      setSubmitError(null);
      const texto = valorPago.trim();
      const custoRealCentavos = texto === '' ? null : parseReaisParaCentavos(texto);
      if (texto !== '' && custoRealCentavos === null) {
        setValorError('Informe um valor válido, como 23,50.');
        return false;
      }
      setValorError(null);

      const message = await onSubmit({
        modo,
        realizadaEm: realizadaEm.toISOString(),
        custoRealCentavos,
        observacao: observacao.trim() === '' ? null : observacao,
      });
      if (message) {
        setSubmitError(message);
        return false;
      }
      // Salvou: a tela vai fechar, então o botão continua desabilitado até lá.
      return true;
    });
  }

  return (
    <>
      {modeChoices ? (
        <SectionCard title="Como você foi?">
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {modeChoices.map((choice) => (
              <ModeChoiceRow
                key={choice.modo}
                choice={choice}
                selected={choice.modo === modo}
                onPress={() => setModo(choice.modo)}
              />
            ))}
          </View>
        </SectionCard>
      ) : (
        <SectionCard title="Como você foi">
          <View style={styles.fixedMode}>
            <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
              <Icon name={MODE_ICONS[modoDoComparador(modo)]} color={theme.primary} size={18} />
            </View>
            <ThemedText type="smallBold" style={styles.flex}>
              {TRIP_MODE_LABELS[modo]}
            </ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            O modo define a estimativa da viagem. Para trocá-lo, exclua esta viagem e registre de
            novo a partir da comparação.
          </ThemedText>
        </SectionCard>
      )}

      <SectionCard title="Quando">
        <DateTimeField
          label="Data e hora da viagem"
          value={realizadaEm}
          onChange={setRealizadaEm}
          maximumDate={today}
        />
      </SectionCard>

      <SectionCard title="Valor pago" description="Opcional">
        <TextField
          label="Quanto você pagou (R$)"
          value={valorPago}
          onChangeText={(text) => {
            setValorPago(text);
            setValorError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="Ex.: 23,50"
          returnKeyType="done"
          error={valorError}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {estimateFor(modo)} Em branco, o histórico usa a estimativa.
        </ThemedText>
      </SectionCard>

      <SectionCard title="Observação" description="Opcional">
        <TextField
          label="Observação"
          value={observacao}
          onChangeText={setObservacao}
          placeholder="Ex.: chuva forte, tarifa dinâmica alta"
          multiline
          maxLength={TRIP_NOTE_MAX_LENGTH}
          autoCapitalize="sentences"
        />
      </SectionCard>

      {submitError ? <Notice icon="warning" message={submitError} /> : null}

      <Button title={submitLabel} loading={saving} onPress={submit} />
      {onDelete ? (
        <Button title="Excluir viagem" variant="danger" icon="delete" onPress={onDelete} />
      ) : null}
    </>
  );
}

function ModeChoiceRow({
  choice,
  selected,
  onPress,
}: {
  choice: TripModeChoice;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const label = TRIP_MODE_LABELS[choice.modo];

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={[label, choice.custo, choice.tempo, choice.selo].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          backgroundColor: theme.background,
          borderColor: selected ? theme.primary : theme.backgroundSelected,
        },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
        <Icon name={MODE_ICONS[modoDoComparador(choice.modo)]} color={theme.primary} size={18} />
      </View>
      <View style={styles.flex}>
        <ThemedText type="smallBold">{label}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {choice.custo} · {choice.tempo}
        </ThemedText>
        {choice.selo ? (
          <ThemedText type="small" style={{ color: theme.primary }}>
            {choice.selo}
          </ThemedText>
        ) : null}
      </View>
      {selected ? <Icon name="check" color={theme.primary} size={20} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choices: {
    gap: Spacing.two,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: 12,
    padding: Spacing.three,
  },
  fixedMode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
