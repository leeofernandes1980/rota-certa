import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon } from '@/components/icon';
import { SectionCard } from '@/components/section-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  explicacaoDoNivel,
  formatarPercentual,
  fraseDaCalibracao,
  fraseDoComparativo,
  fraseDoPico,
  MELHORA_MINIMA_RELATIVA,
  rotuloDaBase,
  type ComparativoApp,
  type ResultadoCalibracao,
  type TarifasCalibraveis,
} from '@/lib/calibracao';
import { QUOTE_MODE_LABELS } from '@/lib/cotacoes';
import { formatarReais } from '@/lib/currency';
import type { RideAppRates } from '@/lib/settings';

export type CalibrationCardProps = {
  resultado: ResultadoCalibracao;
  comparativo: readonly ComparativoApp[];
  /** Ajustes atuais do modo. */
  tarifas: RideAppRates;
  /** Valores de antes da última atualização, se ainda dá para desfazer. */
  anteriores: TarifasCalibraveis | undefined;
  busy: boolean;
  onApply: () => void;
  onUndo: () => void;
};

const CAMPOS = [
  { chave: 'baseFare', rotulo: 'Bandeirada', sufixo: '' },
  { chave: 'perKm', rotulo: 'Preço por km', sufixo: '/km' },
  { chave: 'perMinute', rotulo: 'Preço por minuto', sufixo: '/min' },
] as const;

/** Calibração de um modo (carro por app ou moto por app). */
export function CalibrationCard({
  resultado,
  comparativo,
  tarifas,
  anteriores,
  busy,
  onApply,
  onUndo,
}: CalibrationCardProps) {
  const theme = useTheme();
  const frase = fraseDaCalibracao(resultado);
  const base = rotuloDaBase(resultado);
  const modeloBase = resultado.modelo?.nivel === 2 ? resultado.modelo : null;
  const { mapeAtual, mapeCalibrado, tarifasSugeridas } = resultado;
  const excluidas = [
    resultado.semTempo > 0
      ? `${resultado.semTempo} sem o tempo de viagem (registradas antes desta versão)`
      : null,
    resultado.naTarifaMinima > 0 ? `${resultado.naTarifaMinima} na corrida mínima` : null,
    resultado.outliers.length > 0 ? `${resultado.outliers.length} fora do padrão` : null,
  ].filter((item): item is string => item !== null);

  return (
    <SectionCard
      title={QUOTE_MODE_LABELS[resultado.modo]}
      description={`${resultado.usadas} ${resultado.usadas === 1 ? 'cotação usada' : 'cotações usadas'} de ${resultado.totalCotacoes}`}>
      {excluidas.length > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Fora do cálculo: {excluidas.join('; ')}.
        </ThemedText>
      ) : null}

      <ThemedText type="small">{explicacaoDoNivel(resultado)}</ThemedText>

      {frase ? (
        <View style={styles.highlight}>
          <FirstLineAligned>
            <Icon name="info" color={theme.primary} size={16} />
          </FirstLineAligned>
          <ThemedText type="smallBold" style={styles.flex}>
            {frase}
          </ThemedText>
        </View>
      ) : null}

      {base && modeloBase ? (
        <View style={styles.group}>
          <ThemedText type="smallBold">{base}</ThemedText>
          <ThemedText type="small">
            {formatarReais(modeloBase.bandeirada)} + {formatarReais(modeloBase.porKm)}/km +{' '}
            {formatarReais(modeloBase.porMinuto)}/min
          </ThemedText>
        </View>
      ) : null}

      {resultado.pico ? (
        <View style={styles.highlight}>
          <FirstLineAligned>
            <Icon name="clock" color={theme.primary} size={16} />
          </FirstLineAligned>
          <ThemedText type="small" style={styles.flex}>
            {fraseDoPico(resultado.pico)} O pico é tratado como tarifa dinâmica: não entra na
            tarifa base.
          </ThemedText>
        </View>
      ) : null}

      {mapeAtual !== null && mapeCalibrado !== null ? (
        <View
          style={styles.mape}
          accessible
          accessibilityLabel={`Erro médio das estimativas: ${formatarPercentual(mapeAtual)} com os seus ajustes, ${formatarPercentual(mapeCalibrado)} com a calibração`}>
          <View style={styles.mapeItem}>
            <ThemedText type="small" themeColor="textSecondary">
              Erro médio hoje
            </ThemedText>
            <ThemedText type="subtitle" style={styles.mapeValue}>
              {formatarPercentual(mapeAtual)}
            </ThemedText>
          </View>
          <View style={styles.mapeItem}>
            <ThemedText type="small" themeColor="textSecondary">
              Calibrado
            </ThemedText>
            <ThemedText type="subtitle" style={[styles.mapeValue, { color: theme.primary }]}>
              {formatarPercentual(mapeCalibrado)}
            </ThemedText>
          </View>
        </View>
      ) : null}
      {mapeAtual !== null ? (
        <ThemedText type="small" themeColor="textSecondary">
          Erro médio entre a estimativa e o preço real
          {resultado.avaliadas === 'fora-do-pico' ? ', nas corridas fora do pico' : ''}. No
          calibrado, cada corrida é prevista sem ela mesma no cálculo, para o teste ser justo.
        </ThemedText>
      ) : null}

      {resultado.sugerir && tarifasSugeridas ? (
        <View style={styles.group}>
          {CAMPOS.map(({ chave, rotulo, sufixo }) => (
            <View
              key={chave}
              style={styles.valueRow}
              accessible
              accessibilityLabel={`${rotulo}: de ${formatarReais(tarifas[chave])}${sufixo} para ${formatarReais(tarifasSugeridas[chave])}${sufixo}`}>
              <ThemedText type="small" style={styles.flex}>
                {rotulo}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatarReais(tarifas[chave])}
                {sufixo} →{' '}
              </ThemedText>
              <ThemedText type="smallBold">
                {formatarReais(tarifasSugeridas[chave])}
                {sufixo}
              </ThemedText>
            </View>
          ))}
          <ThemedText type="small" themeColor="textSecondary">
            A corrida mínima e a espera pelo motorista não mudam.
          </ThemedText>
          <Button title="Atualizar ajustes" loading={busy} onPress={onApply} />
        </View>
      ) : resultado.nivel > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Os seus ajustes já estão próximos: a calibração precisaria reduzir o erro em pelo menos{' '}
          {Math.round(MELHORA_MINIMA_RELATIVA * 100)}% para sugerir mudança.
        </ThemedText>
      ) : null}

      {anteriores ? (
        <Button
          title="Desfazer a última atualização"
          variant="outline"
          disabled={busy}
          accessibilityHint={`Volta para bandeirada ${formatarReais(anteriores.baseFare)}, ${formatarReais(anteriores.perKm)} por km e ${formatarReais(anteriores.perMinute)} por minuto`}
          onPress={onUndo}
        />
      ) : null}

      {comparativo.map((item) => (
        <ThemedText key={item.app} type="small">
          {fraseDoComparativo(item)}{' '}
          <ThemedText type="small" themeColor="textSecondary">
            (base: {item.cotacoes} + {item.cotacoesReferencia} corridas)
          </ThemedText>
        </ThemedText>
      ))}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  mape: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  mapeItem: {
    flexGrow: 1,
    flexBasis: 120,
    gap: Spacing.half,
  },
  mapeValue: {
    fontSize: 28,
    lineHeight: 34,
  },
  group: {
    gap: Spacing.two,
  },
  valueRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
});
