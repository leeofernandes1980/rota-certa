import type { Coordinates } from '@/lib/address';
import {
  cameraForFrame,
  DEFAULT_FRAME_MARGIN,
  DEFAULT_MAP_CENTER,
  regionForFrame,
  screenPointForCoordinate,
  type MapFrame,
  type MapRegion,
} from '@/lib/map-region';

describe('regionForFrame', () => {
  // Mapa da tela Rota num celular em pé: o cartão de resumo cobre 20 pontos da borda inferior.
  const RETRATO: MapFrame = { width: 411, height: 560, bottomInset: 20, margin: 56 };
  // Casa (exemplo) → Trabalho (exemplo): rota quase norte–sul, ~5 km.
  const CASA: Coordinates = { latitude: -3.0831132, longitude: -60.0280052 };
  const TRABALHO: Coordinates = { latitude: -3.1302835, longitude: -60.0234054 };

  /** Onde cada ponto aparece na tela com a região calculada. */
  function naTela(region: MapRegion, frame: MapFrame, points: readonly Coordinates[]) {
    return points.map((point) => screenPointForCoordinate(region, frame, point));
  }

  /** Todos os pontos dentro da área visível, respeitando a folga em cada borda. */
  function expectDentroDaFolga(region: MapRegion, frame: MapFrame, points: readonly Coordinates[]) {
    const margin = frame.margin ?? DEFAULT_FRAME_MARGIN;
    const visibleBottom = frame.height - (frame.bottomInset ?? 0);
    for (const { x, y } of naTela(region, frame, points)) {
      expect(x).toBeGreaterThanOrEqual(margin - 1e-6);
      expect(x).toBeLessThanOrEqual(frame.width - margin + 1e-6);
      expect(y).toBeGreaterThanOrEqual(margin - 1e-6);
      expect(y).toBeLessThanOrEqual(visibleBottom - margin + 1e-6);
    }
  }

  test('rota norte–sul: a altura visível limita a escala e A e B tocam a folga de cima e de baixo', () => {
    const region = regionForFrame([CASA, TRABALHO], RETRATO);
    expectDentroDaFolga(region, RETRATO, [CASA, TRABALHO]);

    const [a, b] = naTela(region, RETRATO, [CASA, TRABALHO]);
    // A (mais ao norte) no topo da área útil, B na base, acima do cartão.
    expect(a.y).toBeCloseTo(56, 6);
    expect(b.y).toBeCloseTo(560 - 20 - 56, 6);
    // Na horizontal sobra espaço: os dois ficam longe das bordas laterais.
    expect(Math.min(a.x, b.x)).toBeGreaterThan(56 + 50);
  });

  test('rota leste–oeste: a largura limita a escala e a altura sobra', () => {
    const oeste: Coordinates = { latitude: -3.1, longitude: -60.08 };
    const leste: Coordinates = { latitude: -3.1, longitude: -59.96 };
    const region = regionForFrame([oeste, leste], RETRATO);
    expectDentroDaFolga(region, RETRATO, [oeste, leste]);

    const [a, b] = naTela(region, RETRATO, [oeste, leste]);
    expect(a.x).toBeCloseTo(56, 6);
    expect(b.x).toBeCloseTo(411 - 56, 6);
    // Na mesma latitude, os dois ficam no meio da área visível (que termina no cartão).
    expect(a.y).toBeCloseTo((560 - 20) / 2, 6);
    expect(region.longitudeDelta).toBeCloseTo((0.12 * 411) / (411 - 2 * 56), 9);
  });

  test('o centro sobe metade do painel: os pontos ficam no meio da área visível', () => {
    const frame: MapFrame = { width: 400, height: 800, bottomInset: 300, margin: 40 };
    const region = regionForFrame([CASA, TRABALHO], frame);
    const [a, b] = naTela(region, frame, [CASA, TRABALHO]);
    expect((a.y + b.y) / 2).toBeCloseTo((800 - 300) / 2, 6);
    // Sem o deslocamento, o meio dos pontos estaria no centro do mapa todo (y = 400).
    expect(region.latitude).toBeLessThan((CASA.latitude + TRABALHO.latitude) / 2);
    expectDentroDaFolga(region, frame, [CASA, TRABALHO]);
  });

  test('rota curta não passa do zoom mínimo (~1 km no lado mais curto)', () => {
    const a: Coordinates = { latitude: -3.1, longitude: -60.02 };
    const b: Coordinates = { latitude: -3.1009, longitude: -60.0201 }; // ~100 m
    const region = regionForFrame([a, b], RETRATO);
    // O lado mais curto da área visível é a largura (411 < 540): mostra 0,01° de longitude.
    expect(region.longitudeDelta).toBeCloseTo(0.01, 9);
    expect(region.latitudeDelta).toBeGreaterThan(0.01);
    expectDentroDaFolga(region, RETRATO, [a, b]);
  });

  test('pontos quase iguais: região finita, zoom mínimo e centrada na área visível', () => {
    const a: Coordinates = { latitude: -3.1, longitude: -60.02 };
    const b: Coordinates = { latitude: -3.1 + 1e-9, longitude: -60.02 - 1e-9 };
    const region = regionForFrame([a, b], RETRATO);
    for (const value of Object.values(region)) expect(Number.isFinite(value)).toBe(true);
    expect(region.longitudeDelta).toBeCloseTo(0.01, 9);

    const [p] = naTela(region, RETRATO, [a]);
    expect(p.x).toBeCloseTo(411 / 2, 4);
    expect(p.y).toBeCloseTo((560 - 20) / 2, 4);
  });

  test('a folga mantém A e B visíveis em vários formatos de mapa e direções', () => {
    const frames: MapFrame[] = [
      RETRATO,
      { width: 800, height: 360, bottomInset: 20, margin: 56 }, // celular deitado
      { width: 360, height: 900, bottomInset: 450, margin: 32 }, // cartão alto (fonte grande)
      { width: 1024, height: 1200, margin: 80 }, // tablet, sem painel
    ];
    const rotas: Coordinates[][] = [
      [CASA, TRABALHO],
      [TRABALHO, CASA],
      [
        { latitude: -3.04, longitude: -60.1 },
        { latitude: -3.13, longitude: -59.95 },
      ],
      // Rota que faz uma curva para fora da linha reta entre A e B.
      [CASA, { latitude: -3.1, longitude: -60.06 }, TRABALHO],
      // São Paulo: longe do Equador, onde a projeção de Mercator estica a latitude.
      [
        { latitude: -23.5, longitude: -46.7 },
        { latitude: -23.62, longitude: -46.6 },
      ],
    ];
    for (const frame of frames) {
      for (const rota of rotas) {
        expectDentroDaFolga(regionForFrame(rota, frame), frame, rota);
      }
    }
  });

  test('a região tem a proporção do mapa, para o ajuste nativo não esticar nenhum lado', () => {
    const region = regionForFrame([CASA, TRABALHO], RETRATO);
    const cantos = naTela(region, RETRATO, [
      {
        latitude: region.latitude + region.latitudeDelta / 2,
        longitude: region.longitude - region.longitudeDelta / 2,
      },
      {
        latitude: region.latitude - region.latitudeDelta / 2,
        longitude: region.longitude + region.longitudeDelta / 2,
      },
    ]);
    expect(cantos[0].x).toBeCloseTo(0, 6);
    expect(cantos[0].y).toBeCloseTo(0, 6);
    expect(cantos[1].x).toBeCloseTo(411, 6);
    expect(cantos[1].y).toBeCloseTo(560, 6);
  });

  test('sem pontos, mostra o centro padrão no meio da área visível', () => {
    const region = regionForFrame([], RETRATO);
    const [p] = naTela(region, RETRATO, [DEFAULT_MAP_CENTER]);
    expect(p.x).toBeCloseTo(411 / 2, 6);
    expect(p.y).toBeCloseTo((560 - 20) / 2, 6);
  });

  test('a câmera equivale à região: mesmo zoom e centro no meio da área visível', () => {
    for (const frame of [RETRATO, { width: 400, height: 800, bottomInset: 300, margin: 40 }]) {
      const region = regionForFrame([CASA, TRABALHO], frame);
      const camera = cameraForFrame([CASA, TRABALHO], frame);
      // No zoom z, a largura do mapa mostra width × 360 / (256 × 2^z) graus de longitude.
      expect((frame.width * 360) / (256 * 2 ** camera.zoom)).toBeCloseTo(region.longitudeDelta, 9);
      const centro = screenPointForCoordinate(region, frame, camera.center);
      expect(centro.x).toBeCloseTo(frame.width / 2, 6);
      expect(centro.y).toBeCloseTo((frame.height - (frame.bottomInset ?? 0)) / 2, 6);
    }
  });

  test('zoom da câmera: mais perto para rota curta, limitado pelo zoom mínimo', () => {
    const longa = cameraForFrame([CASA, TRABALHO], RETRATO).zoom;
    const a: Coordinates = { latitude: -3.1, longitude: -60.02 };
    const curta = cameraForFrame([a, { latitude: -3.1009, longitude: -60.0201 }], RETRATO).zoom;
    const igual = cameraForFrame([a, a], RETRATO).zoom;
    expect(curta).toBeGreaterThan(longa);
    expect(curta).toBeCloseTo(igual, 9);
    // Zoom mínimo: 0,01° nos 411 pontos de largura.
    expect(igual).toBeCloseTo(Math.log2((360 * 411) / (256 * 0.01)), 9);
  });

  test('painel maior que o mapa ou mapa sem tamanho não gera região inválida', () => {
    for (const frame of [
      { width: 0, height: 0 },
      { width: 300, height: 400, bottomInset: 1000, margin: 500 },
    ]) {
      const region = regionForFrame([CASA, TRABALHO], frame);
      for (const value of Object.values(region)) expect(Number.isFinite(value)).toBe(true);
      expect(region.latitudeDelta).toBeGreaterThan(0);
      expect(region.longitudeDelta).toBeGreaterThan(0);
    }
  });
});
