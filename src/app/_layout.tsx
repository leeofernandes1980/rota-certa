import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import AppTabs from '@/components/app-tabs';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { SettingsProvider } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const theme = useTheme();
  const baseTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    // Nada para carregar por enquanto: esconde o splash assim que o layout monta.
    SplashScreen.hideAsync();
  }, []);

  return (
    <ThemeProvider
      value={{
        ...baseTheme,
        colors: {
          ...baseTheme.colors,
          primary: theme.primary,
          background: theme.background,
          card: theme.background,
          text: theme.text,
        },
      }}>
      <SettingsProvider>
        <AppTabs />
      </SettingsProvider>
    </ThemeProvider>
  );
}
