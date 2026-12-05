/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    /** Cor principal da marca (verde-petróleo). */
    primary: '#0E7C66',
    /** Fundo suave da cor principal (ex.: indicador da aba selecionada). */
    primarySoft: '#D3EEE7',
    /** Cor principal translúcida, para preencher sobre outras cores (ex.: barra parcial). */
    primaryFaint: 'rgba(14, 124, 102, 0.3)',
    /** Mensagens de erro e ações destrutivas. */
    danger: '#B3261E',
    /**
     * Alerta (ex.: orçamento a partir de 80%). Âmbar escuro: contraste 5,3:1 com
     * `backgroundElement`, legível também como texto.
     */
    warning: '#8F5600',
    /**
     * Trilho de controles desligado/não preenchido (slider, interruptor). Contraste 3,3:1 com
     * `backgroundElement` (mínimo de 3:1 para componentes de interface, WCAG 1.4.11).
     */
    trackInactive: '#80838D',
    /** Bolinha do interruptor desligado (Android). */
    thumbInactive: '#FFFFFF',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    /** Verde-petróleo clareado para manter contraste sobre fundo escuro. */
    primary: '#34C3A0',
    primarySoft: '#0F3A31',
    primaryFaint: 'rgba(52, 195, 160, 0.3)',
    danger: '#F2B8B5',
    /** Âmbar claro: contraste 9,4:1 com `backgroundElement` no tema escuro. */
    warning: '#F4BF5A',
    /** Contraste 3,4:1 com `backgroundElement` no tema escuro. */
    trackInactive: '#70757E',
    thumbInactive: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
