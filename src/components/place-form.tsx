import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddressSearch } from '@/components/address-search';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { SectionCard } from '@/components/section-card';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/lib/address';
import type { AddressSearchResult } from '@/lib/geocoding';
import {
  getCurrentLocation,
  getKnownPosition,
  LocationError,
  openAppSettings,
} from '@/lib/location';
import {
  normalizePlaceInput,
  PLACE_NAME_MAX_LENGTH,
  PLACE_TYPE_LABELS,
  PLACE_TYPES,
  validatePlaceInput,
  type PlaceInput,
  type PlaceInputErrors,
  type PlaceType,
} from '@/lib/places';

export type PlaceLocation = Coordinates & { endereco: string };

export type PlaceFormValues = {
  nome: string;
  tipo: PlaceType;
  location: PlaceLocation | null;
};

export type PlaceFormProps = {
  initialValues: PlaceFormValues;
  /** Tipos únicos (Casa/Trabalho) já usados por outros locais. */
  takenTypes: readonly PlaceType[];
  /** Salva o local. Retorna a mensagem de erro, ou `null` se deu certo. */
  onSubmit: (input: PlaceInput) => Promise<string | null>;
  /** Quando informado, mostra o botão "Excluir local". */
  onDelete?: () => void;
};

function describeTakenTypes(types: readonly PlaceType[]): string | null {
  const labels = types.map((tipo) => PLACE_TYPE_LABELS[tipo]);
  if (labels.length === 0) return null;
  return labels.length === 1
    ? `Já existe um local salvo como ${labels[0]}. Para mudar o endereço dele, edite-o pela tela inicial.`
    : `Já existem locais salvos como ${labels.join(' e ')}. Para mudar o endereço deles, edite-os pela tela inicial.`;
}

/** Formulário de local: nome, tipo e endereço (por busca ou pela localização atual). */
export function PlaceForm({ initialValues, takenTypes, onSubmit, onDelete }: PlaceFormProps) {
  const theme = useTheme();
  const [nome, setNome] = useState(initialValues.nome);
  const [tipo, setTipo] = useState(initialValues.tipo);
  const [location, setLocation] = useState(initialValues.location);
  const [errors, setErrors] = useState<PlaceInputErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Toque duplo em "Salvar" nunca grava duas vezes.
  const { busy: saving, run } = useSingleFlight();
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<LocationError | null>(null);
  const [near, setNear] = useState<Coordinates | null>(initialValues.location);

  useEffect(() => {
    let active = true;
    // Sem pedir permissão: só usa a posição se o usuário já tiver permitido antes.
    getKnownPosition().then((position) => {
      if (active && position) setNear(position);
    });
    return () => {
      active = false;
    };
  }, []);

  const otherTakenTypes = takenTypes.filter((taken) => taken !== tipo);
  const typeOptions = PLACE_TYPES.map((value) => ({
    value,
    label: PLACE_TYPE_LABELS[value],
    disabled: otherTakenTypes.includes(value),
  }));
  const takenHint = describeTakenTypes(otherTakenTypes);

  function chooseLocation(next: PlaceLocation) {
    setLocation(next);
    setNear({ latitude: next.latitude, longitude: next.longitude });
    setErrors((current) => ({ ...current, endereco: undefined }));
    setLocationError(null);
  }

  function selectSearchResult(result: AddressSearchResult) {
    chooseLocation({
      endereco: result.address,
      latitude: result.latitude,
      longitude: result.longitude,
    });
    // Ex.: ao escolher "Teatro Amazonas" num local sem nome, já sugere o nome.
    if (!nome.trim() && tipo === 'outro' && result.placeName) {
      setNome(result.placeName.slice(0, PLACE_NAME_MAX_LENGTH));
    }
  }

  async function fillWithCurrentLocation() {
    setLocating(true);
    setLocationError(null);
    try {
      chooseLocation(await getCurrentLocation());
    } catch (error) {
      setLocationError(error instanceof LocationError ? error : new LocationError('unavailable'));
    } finally {
      setLocating(false);
    }
  }

  function submit() {
    void run(async () => {
      const input = normalizePlaceInput({
        nome,
        tipo,
        endereco: location?.endereco ?? '',
        latitude: location?.latitude ?? Number.NaN,
        longitude: location?.longitude ?? Number.NaN,
      });
      const validation = validatePlaceInput(input);
      setErrors(validation.errors);
      setSubmitError(null);
      if (!validation.valid) return false;

      const message = await onSubmit(input);
      if (message) {
        setSubmitError(message);
        return false;
      }
      // Salvou: a tela vai fechar, então o botão continua desabilitado até lá.
      return true;
    });
  }

  return (
    <>
      <SectionCard title="Local">
        <TextField
          label="Nome"
          value={nome}
          onChangeText={(text) => {
            setNome(text);
            setErrors((current) => ({ ...current, nome: undefined }));
          }}
          placeholder={tipo === 'outro' ? 'Ex.: Academia, casa da mãe' : PLACE_TYPE_LABELS[tipo]}
          maxLength={PLACE_NAME_MAX_LENGTH}
          autoCapitalize="sentences"
          returnKeyType="done"
          error={errors.nome}
        />
        <View style={styles.group}>
          <ThemedText type="small">Tipo</ThemedText>
          <SegmentedControl
            accessibilityLabel="Tipo de local"
            options={typeOptions}
            value={tipo}
            onChange={setTipo}
          />
          {takenHint ? (
            <ThemedText type="small" themeColor="textSecondary">
              {takenHint}
            </ThemedText>
          ) : null}
        </View>
      </SectionCard>

      <SectionCard title="Endereço">
        {location ? (
          <ThemedView
            type="background"
            style={[styles.selected, { borderColor: theme.primary }]}
            accessibilityLabel={`Endereço escolhido: ${location.endereco}`}>
            <Icon name="place" color={theme.primary} size={22} />
            <ThemedText style={styles.selectedText}>{location.endereco}</ThemedText>
          </ThemedView>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Busque pelo nome da rua, do lugar ou do bairro, ou use sua localização atual.
          </ThemedText>
        )}
        {errors.endereco ? (
          <ThemedText type="small" accessibilityLiveRegion="polite" style={{ color: theme.danger }}>
            {errors.endereco}
          </ThemedText>
        ) : null}

        <AddressSearch near={near} onSelect={selectSearchResult} />

        <Button
          title={locating ? 'Obtendo sua localização…' : 'Usar minha localização atual'}
          variant="outline"
          icon="myLocation"
          loading={locating}
          onPress={fillWithCurrentLocation}
        />
        {locationError ? (
          <Notice
            icon="locationOff"
            message={locationError.message}
            action={
              locationError.canOpenSettings
                ? { label: 'Abrir configurações', onPress: () => void openAppSettings() }
                : undefined
            }
          />
        ) : null}
      </SectionCard>

      {submitError ? <Notice message={submitError} /> : null}

      <Button title="Salvar" loading={saving} onPress={submit} />
      {onDelete ? (
        <Button title="Excluir local" variant="danger" icon="delete" onPress={onDelete} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.one,
  },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1.5,
    borderRadius: 12,
    padding: Spacing.three,
  },
  selectedText: {
    flex: 1,
  },
});
