import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AddressSearch } from '@/components/address-search';
import { Button } from '@/components/button';
import { EndpointBadge } from '@/components/endpoint-badge';
import { Icon, type IconName } from '@/components/icon';
import { SectionCard } from '@/components/section-card';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/lib/address';
import type { AddressSearchResult } from '@/lib/geocoding';
import type { Place, PlaceType } from '@/lib/places';
import {
  CURRENT_LOCATION_LABEL,
  describeEndpoint,
  isSameEndpoint,
  type Endpoint,
} from '@/lib/route-endpoints';

type Side = 'origem' | 'destino';

export type RoutePlannerProps = {
  places: readonly Place[];
  /** Origem em uso (a escolhida ou a padrão); `null` se não houver nenhuma possível. */
  origem: Endpoint | null;
  destino: Endpoint | null;
  onChangeOrigem: (endpoint: Endpoint) => void;
  onChangeDestino: (endpoint: Endpoint) => void;
  onSwap: () => void;
  onSubmit: () => void;
  /** Posição do usuário, para priorizar resultados próximos na busca de endereço. */
  near: Coordinates | null;
  /** Se a permissão de localização foi negada (muda a explicação de "Minha localização"). */
  locationDenied: boolean;
};

const PLACE_ICONS: Record<PlaceType, IconName> = {
  casa: 'home',
  trabalho: 'work',
  outro: 'place',
};

/**
 * Escolha de origem e destino na tela inicial. Origem: "Minha localização" ou um local salvo.
 * Destino: um local salvo ou um endereço buscado. Tocar num campo abre as opções logo abaixo.
 */
export function RoutePlanner({
  places,
  origem,
  destino,
  onChangeOrigem,
  onChangeDestino,
  onSwap,
  onSubmit,
  near,
  locationDenied,
}: RoutePlannerProps) {
  const theme = useTheme();
  const [open, setOpen] = useState<Side | null>(null);

  const origemInfo = origem ? describeEndpoint(origem, places) : null;
  const destinoInfo = destino ? describeEndpoint(destino, places) : null;
  const samePlace = !!origem && !!destino && isSameEndpoint(origem, destino, places);
  const canSubmit = !!origemInfo && !!destinoInfo && !samePlace;

  function toggle(side: Side) {
    setOpen((current) => (current === side ? null : side));
  }

  function choose(side: Side, endpoint: Endpoint) {
    if (side === 'origem') onChangeOrigem(endpoint);
    else onChangeDestino(endpoint);
    setOpen(null);
  }

  function chooseSearchResult(result: AddressSearchResult) {
    choose('destino', {
      tipo: 'endereco',
      nome: result.placeName ?? result.title,
      endereco: result.address,
      latitude: result.latitude,
      longitude: result.longitude,
    });
  }

  function isChosen(current: Endpoint | null, option: Endpoint): boolean {
    return !!current && isSameEndpoint(current, option, places);
  }

  const placeOptions = (side: Side, current: Endpoint | null) =>
    places.map((place) => {
      const option: Endpoint = { tipo: 'local', localId: place.id };
      return (
        <OptionRow
          key={place.id}
          icon={PLACE_ICONS[place.tipo]}
          title={place.nome}
          subtitle={place.endereco}
          selected={isChosen(current, option)}
          onPress={() => choose(side, option)}
        />
      );
    });

  const currentLocationOption: Endpoint = { tipo: 'atual' };

  return (
    <SectionCard title="Traçar rota">
      <View style={styles.fields}>
        <EndpointField
          side="origem"
          label="Origem"
          value={origemInfo?.nome ?? null}
          placeholder="Escolha a origem"
          expanded={open === 'origem'}
          onPress={() => toggle('origem')}
        />
        {open === 'origem' ? (
          <OptionList>
            <OptionRow
              icon="myLocation"
              title={CURRENT_LOCATION_LABEL}
              subtitle={
                locationDenied
                  ? 'Precisa da permissão de localização'
                  : 'Onde você estiver ao abrir a rota'
              }
              selected={isChosen(origem, currentLocationOption)}
              onPress={() => choose('origem', currentLocationOption)}
            />
            {placeOptions('origem', origem)}
            {places.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.listHint}>
                Salve seus locais para usá-los como origem.
              </ThemedText>
            ) : null}
          </OptionList>
        ) : null}

        <View style={styles.swapRow}>
          <View style={[styles.swapLine, { backgroundColor: theme.backgroundSelected }]} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Inverter origem e destino"
            accessibilityState={{ disabled: !destino }}
            disabled={!destino}
            onPress={() => {
              setOpen(null);
              onSwap();
            }}
            hitSlop={Spacing.two}
            style={({ pressed }) => [
              styles.swapButton,
              { borderColor: theme.backgroundSelected, backgroundColor: theme.background },
              (pressed || !destino) && styles.dimmed,
            ]}>
            <Icon name="swap" color={theme.primary} size={16} />
            <LabelText type="smallBold" style={{ color: theme.primary }}>
              Inverter
            </LabelText>
          </Pressable>
        </View>

        <EndpointField
          side="destino"
          label="Destino"
          value={destinoInfo?.nome ?? null}
          placeholder="Escolha o destino"
          expanded={open === 'destino'}
          onPress={() => toggle('destino')}
        />
        {open === 'destino' ? (
          <OptionList>
            {placeOptions('destino', destino)}
            <View style={places.length > 0 ? styles.searchAfterPlaces : undefined}>
              <AddressSearch near={near} onSelect={chooseSearchResult} />
            </View>
          </OptionList>
        ) : null}
      </View>

      {samePlace ? (
        <ThemedText type="small" accessibilityLiveRegion="polite" style={{ color: theme.danger }}>
          A origem e o destino são o mesmo lugar. Troque um deles.
        </ThemedText>
      ) : null}

      <Button title="Ver rota" icon="route" disabled={!canSubmit} onPress={onSubmit} />
    </SectionCard>
  );
}

function EndpointField({
  side,
  label,
  value,
  placeholder,
  expanded,
  onPress,
}: {
  side: Side;
  label: string;
  value: string | null;
  placeholder: string;
  expanded: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? 'não escolhida'}`}
      accessibilityHint={`Mostra as opções de ${label.toLowerCase()}`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.field,
        { backgroundColor: theme.background, borderColor: expanded ? theme.primary : 'transparent' },
        pressed && styles.dimmed,
      ]}>
      <EndpointBadge ponto={side} />
      <View style={styles.fieldTexts}>
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText
          type="smallBold"
          numberOfLines={1}
          style={[styles.fieldValue, !value && { color: theme.textSecondary }]}>
          {value ?? placeholder}
        </ThemedText>
      </View>
      <Icon name={expanded ? 'chevronUp' : 'chevronDown'} color={theme.textSecondary} size={16} />
    </Pressable>
  );
}

function OptionList({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.options, { backgroundColor: theme.background }]}>{children}</View>
  );
}

function OptionRow({
  icon,
  title,
  subtitle,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.dimmed]}>
      <View style={[styles.optionIcon, { backgroundColor: theme.primarySoft }]}>
        <Icon name={icon} color={theme.primary} size={16} />
      </View>
      <View style={styles.fieldTexts}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {subtitle}
        </ThemedText>
      </View>
      {selected ? <Icon name="check" color={theme.primary} size={18} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: Spacing.two,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  fieldTexts: {
    flex: 1,
    gap: Spacing.half,
  },
  fieldValue: {
    fontSize: 16,
    lineHeight: 22,
  },
  swapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  swapLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  swapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
  },
  options: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 52,
    paddingVertical: Spacing.two,
  },
  optionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHint: {
    paddingVertical: Spacing.two,
  },
  searchAfterPlaces: {
    paddingTop: Spacing.two,
  },
  dimmed: {
    opacity: 0.6,
  },
});
