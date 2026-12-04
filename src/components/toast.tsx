import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LabelText } from '@/components/label-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ToastOptions = {
  message: string;
  /** Ação opcional (ex.: "Ver histórico"). */
  action?: { label: string; onPress: () => void };
  /** Tempo na tela, em ms; padrão de 6 s. Use mais para textos longos. */
  durationMs?: number;
};

type ShowToast = (options: ToastOptions) => void;

const ToastContext = createContext<ShowToast | null>(null);

/** Tempo na tela: o suficiente para ler e tocar na ação. */
const VISIBLE_MS = 6000;

/**
 * Confirmações discretas na parte de baixo da tela, acima das abas. Também anuncia a
 * mensagem para o leitor de tela.
 */
export function ToastProvider({ children }: PropsWithChildren) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<(ToastOptions & { id: number }) | null>(null);
  const nextId = useRef(0);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.durationMs ?? VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const show = useCallback<ShowToast>((options) => {
    nextId.current += 1;
    setToast({ ...options, id: nextId.current });
    AccessibilityInfo.announceForAccessibility(options.message);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.overlay,
            { bottom: insets.bottom + BottomTabInset + Spacing.two, left: insets.left, right: insets.right },
          ]}>
          <Animated.View
            key={toast.id}
            entering={FadeInDown.duration(200)}
            exiting={FadeOutDown.duration(200)}
            accessibilityLiveRegion="polite"
            style={[styles.toast, { backgroundColor: theme.text }]}>
            <LabelText type="small" style={[styles.message, { color: theme.background }]}>
              {toast.message}
            </LabelText>
            {toast.action ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={Spacing.two}
                onPress={() => {
                  toast.action?.onPress();
                  setToast(null);
                }}
                style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                <LabelText type="smallBold" style={{ color: theme.primarySoft }}>
                  {toast.action.label}
                </LabelText>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

/** Mostra uma confirmação discreta. */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast precisa ser usado dentro de <ToastProvider>.');
  return show;
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.three,
    rowGap: Spacing.one,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minHeight: 48,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
  },
  message: {
    flexShrink: 1,
  },
  action: {
    paddingVertical: Spacing.one,
  },
  pressed: {
    opacity: 0.6,
  },
});
