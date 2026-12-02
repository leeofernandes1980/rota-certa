import { useEffect } from 'react';
import { StyleSheet, type DimensionValue } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';

export type SkeletonProps = {
  width: DimensionValue;
  height: number;
};

/** Bloco cinza pulsando no lugar de um conteúdo que ainda está carregando. */
export function Skeleton({ width, height }: SkeletonProps) {
  const theme = useTheme();
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.4, { duration: 700 }), -1, true));
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.block,
        { width, height, backgroundColor: theme.backgroundSelected },
        animatedStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  block: {
    borderRadius: 8,
  },
});
