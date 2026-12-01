import {
  formatAddress,
  formatCoordinates,
  formatDeviceAddress,
  formatNominatimAddress,
  shortenDisplayName,
  toStateAbbreviation,
  type DeviceGeocodedAddress,
} from '@/lib/address';

describe('toStateAbbreviation', () => {
  test.each([
    ['Amazonas', 'AM'],
    ['São Paulo', 'SP'],
    ['BR-AM', 'AM'],
    ['AM', 'AM'],
    ['Lisboa', 'Lisboa'],
  ])('%s → %s', (state, expected) => {
    expect(toStateAbbreviation(state)).toBe(expected);
  });
});

describe('formatAddress', () => {
  test('monta "Rua, nº - Bairro, Cidade - UF"', () => {
    expect(
      formatAddress({
        street: 'Rua X',
        number: '123',
        district: 'Centro',
        city: 'Manaus',
        state: 'Amazonas',
      })
    ).toBe('Rua X, 123 - Centro, Manaus - AM');
  });

  test('omite partes ausentes e bairro igual à cidade', () => {
    expect(formatAddress({ district: 'Centro', city: 'Manaus' })).toBe('Centro, Manaus');
    expect(formatAddress({ street: 'Rua X', district: 'Manaus', city: 'Manaus' })).toBe(
      'Rua X - Manaus'
    );
    expect(formatAddress({})).toBe('');
  });

  test('formatCoordinates usa 5 casas', () => {
    expect(formatCoordinates({ latitude: -3.119031, longitude: -60.021731 })).toBe(
      '-3.11903, -60.02173'
    );
  });
});

describe('formatDeviceAddress', () => {
  const empty: DeviceGeocodedAddress = {
    street: null,
    streetNumber: null,
    district: null,
    city: null,
    subregion: null,
    region: null,
    name: null,
  };

  test('usa rua, número, bairro, cidade e UF', () => {
    expect(
      formatDeviceAddress({
        ...empty,
        street: 'Av. Eduardo Ribeiro',
        streetNumber: '520',
        district: 'Centro',
        city: 'Manaus',
        region: 'AM',
      })
    ).toBe('Av. Eduardo Ribeiro, 520 - Centro, Manaus - AM');
  });

  test('sem rua, usa o nome do lugar e a sub-região como cidade', () => {
    expect(
      formatDeviceAddress({
        ...empty,
        name: 'Teatro Amazonas',
        subregion: 'Manaus',
        region: 'Amazonas',
      })
    ).toBe('Teatro Amazonas - Manaus - AM');
  });

  test('cai no endereço formatado do sistema ou em null', () => {
    expect(formatDeviceAddress({ ...empty, formattedAddress: 'Algum lugar' })).toBe('Algum lugar');
    expect(formatDeviceAddress(empty)).toBeNull();
  });
});

describe('Nominatim', () => {
  test('formatNominatimAddress usa a UF do código ISO', () => {
    expect(
      formatNominatimAddress({
        road: 'Avenida Djalma Batista',
        house_number: '482',
        suburb: 'Parque 10 de Novembro',
        city: 'Manaus',
        'ISO3166-2-lvl4': 'BR-AM',
        state: 'Amazonas',
      })
    ).toBe('Avenida Djalma Batista, 482 - Parque 10 de Novembro, Manaus - AM');
  });

  test('shortenDisplayName mantém as 3 primeiras partes', () => {
    expect(shortenDisplayName('A, B, C, D, Brasil')).toBe('A, B, C');
  });
});
