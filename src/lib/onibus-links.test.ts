import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CIDADES, MANAUS, type AppDeOnibus } from '@/constants/cidades';
import type { Armazenamento } from '@/lib/aviso-unico';
import {
  abrirAppDeOnibus,
  abrirGoogleMaps,
  AVISO_GOOGLE_MAPS,
  buildGoogleMapsTransitUrl,
  paginaNaLoja,
} from '@/lib/onibus-links';

const T1 = { latitude: -3.1228534, longitude: -60.02667 };
const AMAZONAS_SHOPPING = { latitude: -3.0943356, longitude: -60.0225154 };

describe('buildGoogleMapsTransitUrl', () => {
  test('usa o link documentado, com as coordenadas codificadas', () => {
    expect(buildGoogleMapsTransitUrl({ origem: T1, destino: AMAZONAS_SHOPPING })).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=-3.122853%2C-60.026670&destination=-3.094336%2C-60.022515&travelmode=transit'
    );
  });

  test('lida de volta, tem os parâmetros esperados e ponto decimal', () => {
    const url = new URL(
      buildGoogleMapsTransitUrl({ origem: T1, destino: AMAZONAS_SHOPPING }) ?? ''
    );
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: '1',
      origin: '-3.122853,-60.026670',
      destination: '-3.094336,-60.022515',
      travelmode: 'transit',
    });
  });

  test('números inteiros e muito pequenos não viram notação científica', () => {
    const url = buildGoogleMapsTransitUrl({
      origem: { latitude: 0.0000001, longitude: -60 },
      destino: { latitude: 1, longitude: 2 },
    });
    expect(url).toContain('origin=0.000000%2C-60.000000&destination=1.000000%2C2.000000');
  });

  test.each([
    [{ latitude: Number.NaN, longitude: -60 }],
    [{ latitude: 91, longitude: -60 }],
    [{ latitude: -3, longitude: Number.POSITIVE_INFINITY }],
  ])('coordenada inválida %p → null', (invalida) => {
    expect(buildGoogleMapsTransitUrl({ origem: invalida, destino: T1 })).toBeNull();
    expect(buildGoogleMapsTransitUrl({ origem: T1, destino: invalida })).toBeNull();
  });
});

describe('abrirGoogleMaps', () => {
  const URL_MAPS = 'https://www.google.com/maps/dir/?api=1';

  function preparar({ continuar = true, salvo = null as string | null } = {}) {
    const dados = new Map<string, string>();
    const armazenamento: Armazenamento = {
      getItemAsync: jest.fn(async (chave) => dados.get(chave) ?? salvo),
      setItemAsync: jest.fn(async (chave, valor) => void dados.set(chave, valor)),
    };
    const confirmar = jest.fn(async (_aviso: string) => continuar);
    const abrirUrl = jest.fn(async (_url: string) => true);
    return { url: URL_MAPS, armazenamento, confirmar, abrirUrl };
  }

  test('avisa só antes da primeira vez', async () => {
    const opcoes = preparar();

    expect(await abrirGoogleMaps(opcoes)).toBe(true);
    expect(opcoes.confirmar).toHaveBeenCalledWith(AVISO_GOOGLE_MAPS);
    expect(await abrirGoogleMaps(opcoes)).toBe(true);

    expect(opcoes.confirmar).toHaveBeenCalledTimes(1);
    expect(opcoes.abrirUrl).toHaveBeenCalledTimes(2);
    expect(opcoes.abrirUrl).toHaveBeenCalledWith(URL_MAPS);
  });

  test('se o usuário cancelar, não abre e avisa de novo na próxima', async () => {
    const opcoes = preparar({ continuar: false });

    expect(await abrirGoogleMaps(opcoes)).toBe(false);
    expect(await abrirGoogleMaps(opcoes)).toBe(false);

    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
    expect(opcoes.confirmar).toHaveBeenCalledTimes(2);
  });

  test('sem conseguir ler ou salvar, avisa e abre do mesmo jeito', async () => {
    const opcoes = preparar({ salvo: 'aceito' });
    opcoes.armazenamento.getItemAsync = async () => Promise.reject(new Error('disco'));
    opcoes.armazenamento.setItemAsync = async () => Promise.reject(new Error('disco'));

    expect(await abrirGoogleMaps(opcoes)).toBe(true);
    expect(opcoes.confirmar).toHaveBeenCalledTimes(1);
  });

  test('erro ao abrir o link segue para quem chamou', async () => {
    const opcoes = preparar();
    opcoes.abrirUrl.mockRejectedValueOnce(new Error('sem navegador'));
    await expect(abrirGoogleMaps(opcoes)).rejects.toThrow('sem navegador');
  });
});

describe('app de previsão', () => {
  const app = MANAUS.appDeOnibus as AppDeOnibus;
  const LOJA_ANDROID = 'https://play.google.com/store/apps/details?id=solucoes.zeno.sinetram';
  const LOJA_IOS = 'https://apps.apple.com/br/app/id1146645203';

  test('página da loja de cada plataforma', () => {
    expect(paginaNaLoja(app, 'android')).toBe(LOJA_ANDROID);
    expect(paginaNaLoja(app, 'ios')).toBe(LOJA_IOS);
  });

  test('os pacotes das cidades estão declarados no app.json', () => {
    // Sem isso, o Android 11+ esconde o app instalado e o botão abriria sempre a loja.
    const appJson = readFileSync(join(__dirname, '../../app.json'), 'utf8');
    for (const { appDeOnibus } of CIDADES) {
      if (appDeOnibus) expect(appJson).toContain(`"${appDeOnibus.androidPackage}"`);
    }
  });

  function preparar(plataforma: string, instalado: boolean) {
    const abrirPacote = jest.fn((_pacote: string) => {
      if (!instalado) throw new Error('Package not found');
    });
    const abrirUrl = jest.fn(async (_url: string) => true);
    return { app, plataforma, abrirPacote, abrirUrl };
  }

  test('Android com o app instalado: abre o app', async () => {
    const opcoes = preparar('android', true);
    expect(await abrirAppDeOnibus(opcoes)).toBe('app');
    expect(opcoes.abrirPacote).toHaveBeenCalledWith('solucoes.zeno.sinetram');
    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
  });

  test('Android sem o app: abre a Play Store', async () => {
    const opcoes = preparar('android', false);
    expect(await abrirAppDeOnibus(opcoes)).toBe('loja');
    expect(opcoes.abrirUrl).toHaveBeenCalledWith(LOJA_ANDROID);
  });

  test('iOS: abre a App Store, sem tentar abrir por pacote', async () => {
    const opcoes = preparar('ios', true);
    expect(await abrirAppDeOnibus(opcoes)).toBe('loja');
    expect(opcoes.abrirPacote).not.toHaveBeenCalled();
    expect(opcoes.abrirUrl).toHaveBeenCalledWith(LOJA_IOS);
  });

  test('erro ao abrir a loja segue para quem chamou', async () => {
    const opcoes = preparar('android', false);
    opcoes.abrirUrl.mockRejectedValueOnce(new Error('sem loja'));
    await expect(abrirAppDeOnibus(opcoes)).rejects.toThrow('sem loja');
  });
});
