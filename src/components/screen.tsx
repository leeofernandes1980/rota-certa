import { useEffect, useRef, type PropsWithChildren } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useKeyboard } from '@/hooks/use-keyboard';
import { useTheme } from '@/hooks/use-theme';
import { rolagemAteCampo } from '@/lib/layout';

/** Espaço entre o campo em foco e o teclado depois da rolagem automática. */
const FOLGA_DO_TECLADO = Spacing.four;

export type ScreenProps = PropsWithChildren<{
  /** Estilo extra aplicado ao contêiner do conteúdo (dentro da rolagem). */
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * `tab` (padrão): tela de aba, sem cabeçalho e acima da barra de abas.
   * `stack`: tela do Stack com cabeçalho nativo (ex.: modais), fora das abas.
   * `standalone`: fora das abas e sem cabeçalho (ex.: a tela de erro do app).
   */
  variant?: 'tab' | 'stack' | 'standalone';
}>;

/**
 * Base de toda tela: rolagem, área segura, padding padrão e fundo do tema.
 *
 * O `ScrollView` precisa ser o primeiro filho da tela para o sistema tratar os insets:
 * - iOS: a rolagem ajusta sozinha os insets do topo, do cabeçalho, da barra de abas e do teclado.
 * - Android: o NativeTabs só aplica o inset inferior das abas e o cabeçalho do Stack cuida do
 *   topo; o restante (topo nas abas, rodapé fora delas e laterais) é aplicado aqui.
 *
 * Rodapé fora das abas (Android): o app é edge-to-edge e a barra de navegação do sistema fica
 * por cima da janela, com um véu translúcido (3 botões) ou só o traço dos gestos. O recuo entra
 * como `marginBottom` da própria rolagem, não como padding do conteúdo: assim a área rolável
 * termina no topo da barra e nada passa por baixo dela, em qualquer posição da rolagem. (Com
 * padding, só o fim do conteúdo ficava acima da barra; no meio da rolagem, um botão podia ficar
 * cortado atrás dela, como o "Atualizar ajustes" da Calibrar tarifas.) Nas abas não há recuo
 * aqui: a barra de abas nativa já ocupa esse espaço.
 *
 * Teclado no Android: a janela não encolhe (o app é edge-to-edge) e o
 * `automaticallyAdjustKeyboardInsets` só vale no iOS. Então, enquanto o teclado está aberto:
 * - o rodapé ganha espaço extra da altura do teclado, para os últimos campos alcançarem a área
 *   visível;
 * - ao abrir, a rolagem leva o campo em foco para cima do teclado, com folga
 *   (`rolagemAteCampo`, src/lib/layout.ts). Só o `Screen` que contém o campo rola: as telas das
 *   outras abas e as que ficam por baixo de um modal não se mexem;
 * - arrastar não fecha o teclado (no iOS, fecha), para dar para rolar até o botão de salvar
 *   com ele aberto; e o toque num botão com o teclado aberto já aciona o botão
 *   (`keyboardShouldPersistTaps="handled"`).
 *
 * Barra de status nas abas: sem cabeçalho, nada cobre a área da barra e o conteúdo rolado
 * passaria por baixo do relógio. Uma faixa com o fundo do tema, da altura do inset do topo,
 * fica por cima da rolagem. Ela vem depois do `ScrollView`, que continua sendo o primeiro filho.
 * Nas telas do Stack (incluindo os modais), o cabeçalho nativo já cobre essa área.
 */
export function Screen({ children, contentStyle, variant = 'tab' }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const applyInsets = Platform.OS !== 'ios';
  const keyboard = useKeyboard(applyInsets);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const contentRef = useRef<ViewInstance>(null);
  const scrollY = useRef(0);
  // Quem cuida de cada borda: o cabeçalho do Stack, o topo; a barra de abas, o rodapé.
  const topInset = variant === 'stack' ? 0 : insets.top;
  const bottomInset = variant === 'tab' ? 0 : insets.bottom;

  // Ao abrir o teclado, leva o campo em foco para cima dele (Android). O destino é medido uma
  // vez, logo ao abrir: medir de novo depois de rolar pegaria a posição antiga do campo e
  // rolaria duas vezes. Quando o conteúdo cresce com o espaço extra do rodapé, o mesmo destino
  // é reaplicado: antes disso, a rolagem para no fim antigo do conteúdo e pode não alcançá-lo.
  const tecladoTopo = useRef<number | null>(null);
  // 'medir': falta medir; 'medindo': medida em andamento; número: destino; null: nada a fazer.
  const destino = useRef<number | null | 'medir' | 'medindo'>(null);

  function rolarAteODestino() {
    if (typeof destino.current === 'number') {
      scrollRef.current?.scrollTo({ y: destino.current, animated: false });
    }
  }

  useEffect(() => {
    tecladoTopo.current = keyboard.topo;
    destino.current = keyboard.topo === null ? null : 'medir';
    if (keyboard.topo === null) return;

    function medirDestino() {
      const topo = tecladoTopo.current;
      const campo = TextInput.State.currentlyFocusedInput();
      const scroll = scrollRef.current;
      const content = contentRef.current;
      if (destino.current !== 'medir' || topo === null || !campo || !scroll || !content) return;
      destino.current = 'medindo';
      // `measureLayout` só dá certo se o campo estiver dentro deste conteúdo; senão, esta tela
      // (outra aba, ou a que fica por baixo de um modal) não rola.
      campo.measureLayout(
        content,
        () => {
          // `measure` (pageY), não `measureInWindow`: o topo do teclado vem em coordenadas da
          // tela, e no Android o `measureInWindow` pode descontar a barra de status.
          scroll.measure((_x, _y, _w, areaAltura, _pageX, areaTopo) => {
            campo.measure((_cx, _cy, _largura, campoAltura, _cPageX, campoTopo) => {
              destino.current = rolagemAteCampo({
                campoTopo,
                campoAltura,
                tecladoTopo: topo,
                areaTopo,
                areaBase: areaTopo + areaAltura,
                rolagemAtual: scrollY.current,
                folga: FOLGA_DO_TECLADO,
              });
              rolarAteODestino();
            });
          });
        },
        () => {
          destino.current = null;
        }
      );
    }

    // Espera um quadro: o espaço extra do rodapé entra no layout antes da medida.
    const frame = requestAnimationFrame(medirDestino);
    return () => cancelAnimationFrame(frame);
  }, [keyboard.topo]);

  return (
    <>
      <ScrollView
        ref={scrollRef}
        onScroll={(event) => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        onContentSizeChange={rolarAteODestino}
        style={[
          styles.scroll,
          { backgroundColor: theme.background },
          applyInsets && { marginBottom: bottomInset },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : 'none'}
        contentContainerStyle={[
          styles.scrollContent,
          applyInsets && {
            paddingTop: topInset + Spacing.four,
            paddingLeft: insets.left + Spacing.three,
            paddingRight: insets.right + Spacing.three,
            paddingBottom: Spacing.four + keyboard.altura,
          },
        ]}>
        <View ref={contentRef} style={[styles.content, contentStyle]}>
          {children}
        </View>
      </ScrollView>
      {topInset > 0 && (
        <View
          style={[
            styles.statusBarBackground,
            { height: topInset, backgroundColor: theme.background },
          ]}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    paddingHorizontal: Spacing.three,
  },
  statusBarBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    pointerEvents: 'none',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
  },
});
