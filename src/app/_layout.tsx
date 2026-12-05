import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRouter,
  type ErrorBoundaryProps,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { HeaderButton } from '@/components/header-button';
import { Screen } from '@/components/screen';
import { ThemedStatusBar } from '@/components/themed-status-bar';
import { ThemedText } from '@/components/themed-text';
import { ToastProvider } from '@/components/toast';
import { DatabaseProvider } from '@/db/database';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { SettingsProvider } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const theme = useTheme();
  const baseTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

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
      <ThemedStatusBar />
      <DatabaseProvider>
        <SettingsProvider>
          <ToastProvider>
            <RootStack />
          </ToastProvider>
        </SettingsProvider>
      </DatabaseProvider>
    </ThemeProvider>
  );
}

/** Stack raiz: as abas e, por cima delas, os modais. Só monta depois que o banco abre. */
function RootStack() {
  const router = useRouter();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  // No iOS o modal também fecha arrastando para baixo; o "Cancelar" deixa isso explícito.
  // No Android, o botão/gesto de voltar fecha o modal.
  const modalOptions = {
    presentation: 'modal',
    headerLeft:
      Platform.OS === 'ios'
        ? () => <HeaderButton title="Cancelar" onPress={() => router.back()} />
        : undefined,
  } as const;

  return (
    <Stack>
      {/* Apresentação explícita: as abas são sempre um "card", nunca um modal. */}
      <Stack.Screen
        name="(tabs)"
        options={{ headerShown: false, title: 'Início', presentation: 'card' }}
      />
      <Stack.Screen name="rota" options={{ title: 'Rota' }} />
      <Stack.Screen name="local/novo" options={{ ...modalOptions, title: 'Novo local' }} />
      <Stack.Screen name="local/[id]" options={{ ...modalOptions, title: 'Editar local' }} />
      <Stack.Screen name="viagem/nova" options={{ ...modalOptions, title: 'Registrar viagem' }} />
      <Stack.Screen name="viagem/[id]" options={{ ...modalOptions, title: 'Editar viagem' }} />
      <Stack.Screen name="cotacoes" options={{ title: 'Minhas cotações' }} />
      <Stack.Screen name="cotacao/[id]" options={{ ...modalOptions, title: 'Editar cotação' }} />
      <Stack.Screen name="calibrar" options={{ title: 'Calibrar tarifas' }} />
    </Stack>
  );
}

/** Mostrado se algo falhar ao abrir o app (ex.: o banco de dados). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <Screen variant="standalone">
      <ThemedStatusBar />
      <EmptyState
        icon="warning"
        title="Algo deu errado"
        description="Não foi possível abrir o Rota Certa. Tente de novo; se continuar, feche e abra o app.">
        <Button title="Tentar de novo" onPress={() => void retry()} />
      </EmptyState>
      <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {error.message}
      </ThemedText>
    </Screen>
  );
}
