import { Children, useState, type ReactNode } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';

/** O texto simples dos filhos (strings e números), para comparar com o que foi desenhado. */
function plainText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => (typeof child === 'string' || typeof child === 'number' ? String(child) : ''))
    .join('');
}

/**
 * Texto numa caixa do tamanho do próprio conteúdo (botões, chips, selos, valores ao lado de
 * rótulos): fica numa linha só quando cabe e quebra linha quando não cabe.
 *
 * Por que existe: no Android, com algumas fontes do sistema (ex.: a "Rookery" dos Motorola), o
 * texto é medido um pouco mais estreito (menos de 1 px) do que o necessário para desenhá-lo numa
 * linha. Numa caixa do tamanho medido, a última palavra quebra para uma segunda linha: visível
 * ("Ver / histórico") ou cortada, quando a altura da caixa é a de uma linha ("Ver"). Acontece com
 * cerca de 3% dos textos, em pesos e tamanhos variados, e muda com a escala de fonte; não dá para
 * prever quais. Testado: `textBreakStrategy="simple"` e `paddingRight` não resolvem.
 *
 * Com `numberOfLines={1}` o Android não quebra a linha e desenha o texto inteiro na mesma caixa.
 * Se o texto realmente não cabe (fonte grande, tela estreita), a linha sai com reticências: o
 * `onTextLayout` percebe e o componente volta a permitir a quebra, como um texto comum.
 *
 * Texto que ocupa a largura do contêiner (coluna esticada ou `flex: 1`) não precisa disto: a
 * caixa é a da linha, não a do texto medido. Ver também bar-rows.tsx.
 */
export function LabelText({ numberOfLines, onTextLayout, ...props }: ThemedTextProps) {
  const { width, fontScale } = useWindowDimensions();
  const text = plainText(props.children);
  // A decisão de quebrar vale para este texto nesta largura de tela e escala de fonte.
  const key = `${text}|${width}|${fontScale}`;
  const [wrapsFor, setWrapsFor] = useState<string | null>(null);

  if (Platform.OS !== 'android' || numberOfLines !== undefined) {
    return <ThemedText numberOfLines={numberOfLines} onTextLayout={onTextLayout} {...props} />;
  }

  const wraps = wrapsFor === key;
  return (
    <ThemedText
      {...props}
      numberOfLines={wraps ? undefined : 1}
      onTextLayout={(event) => {
        onTextLayout?.(event);
        if (wraps) return;
        const { lines } = event.nativeEvent;
        const drawn = lines.map((line) => line.text).join('');
        if (lines.length > 1 || drawn !== text) setWrapsFor(key);
      }}
    />
  );
}
