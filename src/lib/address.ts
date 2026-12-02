/**
 * Formatação de endereços brasileiros vindos da geocodificação (do aparelho ou do Nominatim),
 * no formato "Rua X, 123 - Bairro, Cidade - UF". Lógica pura.
 */

export type Coordinates = {
  latitude: number;
  longitude: number;
};

const UF_BY_STATE: Record<string, string> = {
  acre: 'AC',
  alagoas: 'AL',
  amapa: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceara: 'CE',
  'distrito federal': 'DF',
  'espirito santo': 'ES',
  goias: 'GO',
  maranhao: 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  para: 'PA',
  paraiba: 'PB',
  parana: 'PR',
  pernambuco: 'PE',
  piaui: 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  rondonia: 'RO',
  roraima: 'RR',
  'santa catarina': 'SC',
  'sao paulo': 'SP',
  sergipe: 'SE',
  tocantins: 'TO',
};

/** Texto sem espaços nas pontas, ou `null` se ficar vazio. */
export function cleanText(value: string | null | undefined): string | null {
  const text = value?.replace(/\s+/g, ' ').trim();
  return text ? text : null;
}

export function withoutAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** "Amazonas" → "AM", "BR-AM" → "AM", "AM" → "AM". Estado desconhecido volta como veio. */
export function toStateAbbreviation(state: string): string {
  const text = state.trim();
  const iso = /^BR-([A-Z]{2})$/.exec(text);
  if (iso) return iso[1];
  if (/^[A-Z]{2}$/.test(text)) return text;
  return UF_BY_STATE[withoutAccents(text).toLowerCase()] ?? text;
}

export type AddressParts = {
  street?: string | null;
  number?: string | null;
  district?: string | null;
  city?: string | null;
  state?: string | null;
};

/** Monta "Rua X, 123 - Bairro, Cidade - UF", omitindo as partes ausentes. */
export function formatAddress(parts: AddressParts): string {
  const street = cleanText(parts.street);
  const number = cleanText(parts.number);
  const city = cleanText(parts.city);
  const rawState = cleanText(parts.state);
  const state = rawState ? toStateAbbreviation(rawState) : null;
  const rawDistrict = cleanText(parts.district);
  const district = rawDistrict && rawDistrict !== city ? rawDistrict : null;

  const line = street ? (number ? `${street}, ${number}` : street) : null;
  const cityState = [city, state].filter(Boolean).join(' - ') || null;
  const locality = [district, cityState].filter(Boolean).join(', ') || null;

  return [line, locality].filter(Boolean).join(' - ');
}

/** Coordenadas com 5 casas (~1 m), ex.: "-3.11903, -60.02173". */
export function formatCoordinates({ latitude, longitude }: Coordinates): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

/** Campos usados do endereço devolvido pelo `reverseGeocodeAsync` do expo-location. */
export type DeviceGeocodedAddress = {
  street: string | null;
  streetNumber: string | null;
  district: string | null;
  city: string | null;
  subregion: string | null;
  region: string | null;
  name: string | null;
  formattedAddress?: string | null;
};

/** Endereço do aparelho em texto, ou `null` se não houver nada aproveitável. */
export function formatDeviceAddress(address: DeviceGeocodedAddress): string | null {
  const text = formatAddress({
    street: address.street ?? address.name,
    number: address.street ? address.streetNumber : null,
    district: address.district,
    city: address.city ?? address.subregion,
    state: address.region,
  });
  return cleanText(text) ?? cleanText(address.formattedAddress);
}

/** Campos de `address` do Nominatim (com `addressdetails=1`). */
export type NominatimAddress = Partial<Record<string, string>>;

/** Endereço do Nominatim em texto, ou `""` se não houver rua, bairro nem cidade. */
export function formatNominatimAddress(address: NominatimAddress): string {
  return formatAddress({
    street: address.road ?? address.pedestrian ?? address.footway ?? address.path,
    number: address.house_number,
    district:
      address.suburb ?? address.neighbourhood ?? address.quarter ?? address.city_district,
    city: address.city ?? address.town ?? address.village ?? address.municipality,
    state: address['ISO3166-2-lvl4'] ?? address.state,
  });
}

/** Encurta o `display_name` do Nominatim para as 3 primeiras partes. */
export function shortenDisplayName(displayName: string): string {
  return displayName
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(', ');
}
