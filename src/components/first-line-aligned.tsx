import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';

export type FirstLineAlignedProps = PropsWithChildren<{
  /** Tipo do texto ao lado (o mesmo passado ao `ThemedText`). */
  textType?: ThemedTextProps['type'];
  /** Estilo extra do texto ao lado, se mudar o tamanho da fonte ou a altura da linha. */
  textStyle?: StyleProp<TextStyle>;
}>;

/**
 * Centraliza um ícone (ou indicador) na PRIMEIRA linha do texto ao lado, com qualquer tamanho
 * de fonte de acessibilidade e mesmo se o texto quebrar em várias linhas.
 *
 * Um "esteio" invisível com o mesmo estilo do texto dá a altura real de uma linha (já com a
 * escala de fonte do sistema aplicada), e o conteúdo fica centralizado nessa altura. Use numa
 * linha com `flexDirection: 'row'` e `alignItems: 'flex-start'`.
 */
export function FirstLineAligned({ textType = 'small', textStyle, children }: FirstLineAlignedProps) {
  return (
    <View style={styles.row}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {/* Espaço de largura zero: ocupa a altura de uma linha sem ocupar largura. */}
        <ThemedText type={textType} style={textStyle}>
          {'​'}
        </ThemedText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
