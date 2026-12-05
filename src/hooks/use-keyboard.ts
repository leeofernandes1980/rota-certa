import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

export type KeyboardState = {
  /** Altura do teclado na tela (0 quando fechado). */
  altura: number;
  /** Onde o teclado começa, na janela (`null` quando fechado). */
  topo: number | null;
};

const FECHADO: KeyboardState = { altura: 0, topo: null };

/**
 * Teclado na tela: altura e topo, atualizados quando ele abre e fecha.
 * Com `enabled = false`, não escuta o teclado e o retorno é sempre "fechado".
 */
export function useKeyboard(enabled = true): KeyboardState {
  const [state, setState] = useState<KeyboardState>(FECHADO);

  useEffect(() => {
    if (!enabled) return;

    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setState({ altura: event.endCoordinates.height, topo: event.endCoordinates.screenY });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setState(FECHADO);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [enabled]);

  return enabled ? state : FECHADO;
}
