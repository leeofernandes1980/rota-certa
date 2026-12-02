import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, StyleSheet, useWindowDimensions, type ColorValue } from 'react-native';

/** Ícones do app: SF Symbols no iOS e Material Symbols no Android/web. */
const ICONS = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  work: { ios: 'briefcase.fill', android: 'work', web: 'work' },
  place: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  map: { ios: 'map.fill', android: 'map', web: 'map' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  myLocation: { ios: 'location.fill', android: 'my_location', web: 'my_location' },
  locationOff: { ios: 'location.slash', android: 'location_off', web: 'location_off' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  chevronUp: { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  swap: { ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' },
  route: {
    ios: 'arrow.triangle.turn.up.right.diamond.fill',
    android: 'directions',
    web: 'directions',
  },
  compare: { ios: 'arrow.triangle.branch', android: 'alt_route', web: 'alt_route' },
  car: { ios: 'car.fill', android: 'directions_car', web: 'directions_car' },
  bus: { ios: 'bus.fill', android: 'directions_bus', web: 'directions_bus' },
  rideApp: { ios: 'car.side.fill', android: 'local_taxi', web: 'local_taxi' },
  moto: { ios: 'scooter', android: 'two_wheeler', web: 'two_wheeler' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  receipt: { ios: 'list.bullet.clipboard', android: 'receipt_long', web: 'receipt_long' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof ICONS;

export type IconProps = {
  name: IconName;
  color: ColorValue;
  /** Tamanho com a fonte do sistema no padrão; cresce junto com a fonte (até 1,5×). */
  size?: number;
};

/**
 * Limite de crescimento com a fonte do sistema: os ícones acompanham o texto ao lado, mas sem
 * estourar os círculos de tamanho fixo em que alguns deles ficam (ícone = metade do círculo).
 */
const MAX_ICON_SCALE = 1.5;

/**
 * Ícone que acompanha a escala de fonte de acessibilidade em todas as plataformas.
 *
 * No iOS o símbolo é nativo e desenhado no tamanho pedido. No Android (e na web) o
 * `SymbolView` desenha o símbolo como um caractere de fonte dentro de uma caixa de
 * `size × size`, e o sistema amplia esse caractere pela escala de fonte, mas não a caixa: com a
 * fonte aumentada, o desenho passava da caixa e era cortado embaixo. Aqui a caixa tem o tamanho
 * final e o caractere é pedido já dividido pela escala que o sistema vai aplicar.
 */
export function Icon({ name, color, size = 20 }: IconProps) {
  const { fontScale } = useWindowDimensions();
  const scale = fontScale > 0 ? fontScale : 1;
  const finalSize = size * Math.min(scale, MAX_ICON_SCALE);

  return (
    <SymbolView
      name={ICONS[name]}
      size={Platform.OS === 'ios' ? finalSize : finalSize / scale}
      tintColor={color}
      style={[styles.box, { width: finalSize, height: finalSize }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  // No Android, centraliza o caractere na caixa (com a escala de fonte não linear do Android 14+
  // ele pode sair um pouco menor que a caixa).
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
