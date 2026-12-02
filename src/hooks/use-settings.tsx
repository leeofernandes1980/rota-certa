import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import {
  DEFAULT_SETTINGS,
  mergeSettings,
  parseStoredSettings,
  serializeSettings,
  type Settings,
  type SettingsPatch,
} from '@/lib/settings';

/** Nome fixo da chave; a versão do conteúdo fica dentro dele (`serializeSettings`). */
const STORAGE_KEY = 'settings.v1';

export type SettingsContextValue = {
  settings: Settings;
  /** Aplica a alteração na hora e salva no aparelho. Rejeita se não conseguir salvar. */
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  /** Volta todos os ajustes aos valores padrão. */
  resetSettings: () => Promise<void>;
  /** `true` enquanto os ajustes salvos ainda estão sendo lidos. */
  loading: boolean;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: PropsWithChildren) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  // Valor mais recente, para alterações seguidas não partirem de um estado desatualizado.
  const latest = useRef<Settings>(DEFAULT_SETTINGS);
  const changedBeforeLoad = useRef(false);

  useEffect(() => {
    let active = true;

    Storage.getItemAsync(STORAGE_KEY)
      .then((raw) => {
        if (!active || changedBeforeLoad.current) return;
        const stored = parseStoredSettings(raw);
        latest.current = stored;
        setSettings(stored);
      })
      .catch((error: unknown) => {
        console.warn('Não foi possível ler os ajustes salvos; usando os valores padrão.', error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function updateSettings(patch: SettingsPatch) {
    changedBeforeLoad.current = true;
    const next = mergeSettings(latest.current, patch);
    latest.current = next;
    setSettings(next);
    await Storage.setItemAsync(STORAGE_KEY, serializeSettings(next));
  }

  async function resetSettings() {
    changedBeforeLoad.current = true;
    latest.current = DEFAULT_SETTINGS;
    setSettings(DEFAULT_SETTINGS);
    await Storage.removeItemAsync(STORAGE_KEY);
  }

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, resetSettings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings precisa ser usado dentro de <SettingsProvider>.');
  }
  return context;
}
