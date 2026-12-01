import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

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
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof ICONS;

export type IconProps = {
  name: IconName;
  color: ColorValue;
  size?: number;
};

export function Icon({ name, color, size = 20 }: IconProps) {
  return (
    <SymbolView
      name={ICONS[name]}
      size={size}
      tintColor={color}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
