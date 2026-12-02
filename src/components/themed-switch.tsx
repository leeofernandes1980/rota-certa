import { Platform, Switch, type SwitchProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type ThemedSwitchProps = Omit<
  SwitchProps,
  'trackColor' | 'thumbColor' | 'ios_backgroundColor'
> & {
  value: boolean;
};

/**
 * Interruptor com as cores do tema nos modos claro e escuro (sem o azul padrão do Android).
 * - Android: ligado = bolinha na cor principal e trilho suave; desligado = cinzas do tema.
 * - iOS: trilho na cor principal quando ligado; a bolinha branca nativa é mantida, como é o
 *   padrão da plataforma.
 */
export function ThemedSwitch({ value, ...rest }: ThemedSwitchProps) {
  const theme = useTheme();
  const android = Platform.OS === 'android';

  return (
    <Switch
      {...rest}
      value={value}
      trackColor={{
        false: theme.trackInactive,
        true: android ? theme.primarySoft : theme.primary,
      }}
      thumbColor={android ? (value ? theme.primary : theme.thumbInactive) : undefined}
      ios_backgroundColor={theme.trackInactive}
    />
  );
}
