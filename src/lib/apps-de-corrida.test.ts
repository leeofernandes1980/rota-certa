import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  abrirAppDeCorrida,
  alternarApp,
  APPS,
  APPS_PADRAO,
  AVISO_APPS_DE_CORRIDA,
  buildUberUrl,
  MENSAGEM_ENDERECO_COPIADO,
  mensagemCopiadoSemAbrir,
  normalizarApps,
  paginaNaPlayStore,
  textoDoDestino,
  type AppDeCorrida,
  type OrigemCorrida,
  type PontoFixo,
} from '@/lib/apps-de-corrida';
import type { Armazenamento } from '@/lib/aviso-unico';

// Locais de exemplo (pontos públicos de Manaus).
const ARENA: PontoFixo = {
  nome: 'Casa (exemplo)',
  endereco: 'Arena da Amazônia, Avenida Constantino Nery, Flores, Manaus',
  latitude: -3.0831132,
  longitude: -60.0280052,
};
const TEATRO: PontoFixo = {
  nome: 'Trabalho (exemplo)',
  endereco: 'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus',
  latitude: -3.1302835,
  longitude: -60.0234054,
};
const ORIGEM_ARENA: OrigemCorrida = { tipo: 'ponto', ...ARENA };

/** Parâmetros da URL na ordem, com os valores já decodificados. */
function parametros(url: string): [string, string][] {
  const [, query] = url.split('?');
  return query.split('&').map((par) => {
    const [chave, valor] = par.split('=');
    return [chave, decodeURIComponent(valor)];
  });
}

describe('lista de apps', () => {
  test('padrão: Uber e 99', () => {
    expect(APPS_PADRAO).toEqual(['uber', '99']);
  });

  test('normaliza a lista salva: só ids válidos, sem repetir, na ordem fixa', () => {
    expect(normalizarApps(['indrive', 'uber', 'uber', 'taxi', 3])).toEqual(['uber', 'indrive']);
    expect(normalizarApps([])).toEqual([]);
    expect(normalizarApps('uber')).toBeNull();
    expect(normalizarApps(null)).toBeNull();
  });

  test('liga e desliga um app mantendo a ordem', () => {
    expect(alternarApp(['uber', '99'], 'indrive')).toEqual(['uber', '99', 'indrive']);
    expect(alternarApp(['99', 'indrive'], 'uber')).toEqual(['uber', '99', 'indrive']);
    expect(alternarApp(['uber', '99'], 'uber')).toEqual(['99']);
    expect(alternarApp(['99'], '99')).toEqual([]);
  });

  test('os pacotes dos apps que abrem pelo pacote estão declarados no app.json', () => {
    // Sem isso, o Android 11+ esconde o app instalado e o botão abriria sempre a loja.
    const appJson = readFileSync(join(__dirname, '../../app.json'), 'utf8');
    for (const app of Object.values(APPS)) {
      if (app.abertura === 'copiar') expect(appJson).toContain(`"${app.androidPackage}"`);
    }
  });
});

describe('buildUberUrl', () => {
  test('origem e destino fixos, com apelido e endereço', () => {
    const url = buildUberUrl(ORIGEM_ARENA, TEATRO) as string;

    expect(url.startsWith('https://m.uber.com/ul/?action=setPickup&')).toBe(true);
    expect(parametros(url)).toEqual([
      ['action', 'setPickup'],
      ['pickup[latitude]', '-3.083113'],
      ['pickup[longitude]', '-60.028005'],
      ['pickup[nickname]', 'Casa (exemplo)'],
      ['pickup[formatted_address]', 'Arena da Amazônia, Avenida Constantino Nery, Flores, Manaus'],
      ['dropoff[latitude]', '-3.130283'],
      ['dropoff[longitude]', '-60.023405'],
      ['dropoff[nickname]', 'Trabalho (exemplo)'],
      ['dropoff[formatted_address]', 'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus'],
    ]);
  });

  test('codifica espaços, acentos, vírgulas e "&" nos valores', () => {
    const url = buildUberUrl(ORIGEM_ARENA, { ...TEATRO, nome: 'Bar & Café', endereco: 'Rua Á, 1' }) as string;

    expect(url).toContain('dropoff[nickname]=Bar%20%26%20Caf%C3%A9');
    expect(url).toContain('dropoff[formatted_address]=Rua%20%C3%81%2C%201');
    expect(url).not.toContain(' ');
  });

  test('coordenadas sempre com ponto decimal, mesmo com o aparelho em pt-BR', () => {
    const url = buildUberUrl(ORIGEM_ARENA, TEATRO) as string;
    expect(url).toContain('dropoff[latitude]=-3.130283&');
    expect(url).not.toMatch(/latitude\]=-?\d+,\d/);
  });

  test('"Minha localização" vira pickup=my_location, sem coordenadas da origem', () => {
    const url = buildUberUrl({ tipo: 'atual' }, TEATRO) as string;
    const nomes = parametros(url).map(([chave]) => chave);

    expect(url).toContain('&pickup=my_location&');
    expect(nomes.filter((nome) => nome.startsWith('pickup['))).toEqual([]);
  });

  test('não usa client_id', () => {
    expect(buildUberUrl(ORIGEM_ARENA, TEATRO)).not.toContain('client_id');
  });

  test('sem endereço, o destino leva só o apelido; sem nome nem endereço, as coordenadas', () => {
    const semEndereco = buildUberUrl(ORIGEM_ARENA, { ...TEATRO, endereco: '  ' }) as string;
    expect(semEndereco).not.toContain('dropoff[formatted_address]');
    expect(semEndereco).toContain('dropoff[nickname]=Trabalho%20(exemplo)');

    const semNada = buildUberUrl(ORIGEM_ARENA, { ...TEATRO, nome: '', endereco: null }) as string;
    expect(parametros(semNada)).toContainEqual(['dropoff[nickname]', '-3.13028, -60.02341']);
  });

  test('coordenada inválida devolve null', () => {
    expect(buildUberUrl(ORIGEM_ARENA, { ...TEATRO, latitude: Number.NaN })).toBeNull();
    expect(buildUberUrl({ ...ORIGEM_ARENA, longitude: 200 }, TEATRO)).toBeNull();
  });
});

describe('textoDoDestino', () => {
  test('o endereço; sem ele, o nome; sem os dois, as coordenadas', () => {
    expect(textoDoDestino(TEATRO)).toBe('Teatro Amazonas, Largo de São Sebastião, Centro, Manaus');
    expect(textoDoDestino({ ...TEATRO, endereco: null })).toBe('Trabalho (exemplo)');
    expect(textoDoDestino({ ...TEATRO, endereco: ' ', nome: ' ' })).toBe('-3.13028, -60.02341');
  });

  test('junta espaços repetidos', () => {
    expect(textoDoDestino({ ...TEATRO, endereco: '  Rua X,\n 123  ' })).toBe('Rua X, 123');
  });
});

describe('abrirAppDeCorrida', () => {
  function preparar({
    app = APPS.uber as AppDeCorrida,
    origem = ORIGEM_ARENA as OrigemCorrida,
    plataforma = 'android',
    instalado = true,
    continuar = true,
  } = {}) {
    const dados = new Map<string, string>();
    const armazenamento: Armazenamento = {
      getItemAsync: jest.fn(async (chave) => dados.get(chave) ?? null),
      setItemAsync: jest.fn(async (chave, valor) => void dados.set(chave, valor)),
    };
    return {
      app,
      origem,
      destino: TEATRO,
      plataforma,
      armazenamento,
      confirmar: jest.fn(async (_aviso: string) => continuar),
      copiar: jest.fn(async (_texto: string) => true),
      avisar: jest.fn((_mensagem: string) => {}),
      abrirPacote: jest.fn((_pacote: string) => {
        if (!instalado) throw new Error('Package not found');
      }),
      abrirUrl: jest.fn(async (_url: string) => true),
      aoMontarLink: jest.fn((_url: string) => {}),
      aoAbrir: jest.fn(() => {}),
    };
  }

  test('avisa só antes da primeira vez, com o texto combinado', async () => {
    const opcoes = preparar();

    await abrirAppDeCorrida(opcoes);
    await abrirAppDeCorrida({ ...opcoes, app: APPS['99'] });

    expect(opcoes.confirmar).toHaveBeenCalledTimes(1);
    expect(opcoes.confirmar).toHaveBeenCalledWith(AVISO_APPS_DE_CORRIDA);
    expect(AVISO_APPS_DE_CORRIDA).toBe('A origem e o destino serão enviados ao app escolhido.');
  });

  test('se o usuário cancelar, não envia nada', async () => {
    const opcoes = preparar({ app: APPS['99'], continuar: false });

    expect(await abrirAppDeCorrida(opcoes)).toBe('cancelado');
    expect(opcoes.aoAbrir).not.toHaveBeenCalled();
    expect(opcoes.copiar).not.toHaveBeenCalled();
    expect(opcoes.abrirPacote).not.toHaveBeenCalled();
    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
  });

  test('Uber: abre o link com origem e destino e o entrega para o log', async () => {
    const opcoes = preparar();

    expect(await abrirAppDeCorrida(opcoes)).toBe('link');
    const url = buildUberUrl(ORIGEM_ARENA, TEATRO);
    expect(opcoes.aoMontarLink).toHaveBeenCalledWith(url);
    expect(opcoes.abrirUrl).toHaveBeenCalledWith(url);
    expect(opcoes.copiar).not.toHaveBeenCalled();
  });

  test('99 no Android: copia o endereço, avisa e abre o app pelo pacote', async () => {
    const opcoes = preparar({ app: APPS['99'] });

    expect(await abrirAppDeCorrida(opcoes)).toBe('app');
    expect(opcoes.copiar).toHaveBeenCalledWith(
      'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus'
    );
    expect(opcoes.avisar).toHaveBeenCalledWith(MENSAGEM_ENDERECO_COPIADO);
    expect(MENSAGEM_ENDERECO_COPIADO).toBe('Endereço do destino copiado: cole no app.');
    expect(opcoes.abrirPacote).toHaveBeenCalledWith('com.taxis99');
    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
  });

  test('inDrive não instalado: copia e abre a Play Store', async () => {
    const opcoes = preparar({ app: APPS.indrive, instalado: false });

    expect(await abrirAppDeCorrida(opcoes)).toBe('loja');
    expect(opcoes.copiar).toHaveBeenCalled();
    expect(opcoes.abrirUrl).toHaveBeenCalledWith(
      'https://play.google.com/store/apps/details?id=sinet.startup.inDriver'
    );
    expect(paginaNaPlayStore(APPS.indrive)).toBe(
      'https://play.google.com/store/apps/details?id=sinet.startup.inDriver'
    );
  });

  test('99 no iOS: só copia e diz para abrir o app', async () => {
    const opcoes = preparar({ app: APPS['99'], plataforma: 'ios' });

    expect(await abrirAppDeCorrida(opcoes)).toBe('copiado');
    expect(opcoes.avisar).toHaveBeenCalledWith(mensagemCopiadoSemAbrir(APPS['99']));
    expect(mensagemCopiadoSemAbrir(APPS['99'])).toBe(
      'Endereço do destino copiado: abra o 99 e cole.'
    );
    expect(opcoes.abrirPacote).not.toHaveBeenCalled();
    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
  });

  test('erro ao copiar não abre o app e segue para quem chamou', async () => {
    const opcoes = preparar({ app: APPS['99'] });
    opcoes.copiar.mockRejectedValueOnce(new Error('sem área de transferência'));

    await expect(abrirAppDeCorrida(opcoes)).rejects.toThrow('sem área de transferência');
    expect(opcoes.abrirPacote).not.toHaveBeenCalled();
  });

  test('avisa a tela antes de abrir o outro app', async () => {
    const opcoes = preparar({ app: APPS['99'] });
    const ordem: string[] = [];
    opcoes.aoAbrir.mockImplementation(() => void ordem.push('aoAbrir'));
    opcoes.copiar.mockImplementation(async () => {
      ordem.push('copiar');
      return true;
    });
    opcoes.abrirPacote.mockImplementation(() => void ordem.push('abrirPacote'));

    await abrirAppDeCorrida(opcoes);

    expect(ordem).toEqual(['aoAbrir', 'copiar', 'abrirPacote']);
  });

  test('Uber com coordenada inválida lança erro', async () => {
    const opcoes = preparar({ origem: { ...ORIGEM_ARENA, latitude: 999 } });
    await expect(abrirAppDeCorrida(opcoes)).rejects.toThrow();
    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
  });
});
