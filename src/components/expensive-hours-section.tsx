import { useState } from 'react';

import { BarRows } from '@/components/bar-rows';
import { SectionCard } from '@/components/section-card';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import type { Quote } from '@/lib/cotacoes';
import {
  faixasDeHorario,
  MIN_COTACOES_POR_FAIXA,
  rotuloDaFaixa,
  rotuloDaRazao,
  TIPO_DE_DIA_LABELS,
  type TipoDeDia,
} from '@/lib/horarios-caros';

const TIPOS: readonly TipoDeDia[] = ['util', 'fimDeSemana'];
const OPCOES = TIPOS.map((value) => ({ value, label: TIPO_DE_DIA_LABELS[value] }));

export type ExpensiveHoursSectionProps = {
  quotes: readonly Quote[];
  /** Tipo de dia mostrado ao abrir (o de hoje). */
  tipoInicial: TipoDeDia;
};

/**
 * "Quando sai mais caro para você": quanto as suas cotações ficaram acima ou abaixo da
 * estimativa, por faixa de 1 hora. Só aparecem faixas com pelo menos 3 cotações, com o N.
 */
export function ExpensiveHoursSection({ quotes, tipoInicial }: ExpensiveHoursSectionProps) {
  const [tipo, setTipo] = useState<TipoDeDia>(tipoInicial);
  const faixas = faixasDeHorario(quotes, tipo);
  const maior = Math.max(...faixas.map((faixa) => faixa.razaoMediana), 0);
  const maisCara = faixas.length > 1 ? faixas.find((faixa) => faixa.razaoMediana === maior) : undefined;

  return (
    <SectionCard
      title="Quando sai mais caro para você"
      description="Preço no app em relação à estimativa, por horário (mediana das suas cotações)">
      <SegmentedControl
        accessibilityLabel="Tipo de dia"
        options={OPCOES}
        value={tipo}
        onChange={setTipo}
      />
      {faixas.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Ainda sem dados para {TIPO_DE_DIA_LABELS[tipo].toLowerCase()}: cada horário precisa de
          pelo menos {MIN_COTACOES_POR_FAIXA} cotações.
        </ThemedText>
      ) : (
        <>
          <BarRows
            rows={faixas.map((faixa) => {
              const rotulo = rotuloDaFaixa(faixa.hora);
              const razao = rotuloDaRazao(faixa.razaoMediana);
              const corridas = `${faixa.cotacoes} corridas`;
              return {
                key: String(faixa.hora),
                label: rotulo,
                valueText: `${razao} · ${corridas}`,
                fraction: maior > 0 ? faixa.razaoMediana / maior : 0,
                // Só a mais cara em destaque; as outras ficam normais (não esmaecidas).
                highlighted: faixa === maisCara ? true : undefined,
                accessibilityLabel: `${rotulo}: ${razao} em relação à estimativa, base de ${corridas}`,
              };
            })}
          />
          <ThemedText type="small" themeColor="textSecondary">
            +12% = o app cobrou 12% acima da estimativa do Rota Certa. Só aparecem horários com
            pelo menos {MIN_COTACOES_POR_FAIXA} cotações.
          </ThemedText>
        </>
      )}
    </SectionCard>
  );
}
