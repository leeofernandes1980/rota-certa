import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Altura atual do teclado na tela (0 quando fechado).
 * Com `enabled = false`, não escuta o teclado e retorna sempre 0.
 */
export function useKeyboardHeight(enabled = true): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (!enabled) return;

    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setHeight(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [enabled]);

  return enabled ? height : 0;
}
