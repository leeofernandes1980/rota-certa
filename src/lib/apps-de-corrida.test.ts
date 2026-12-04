import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  abrirAppDeCorrida,
  alternarApp,
  APPS,
  APPS_PADRAO,
  AVISO_APPS_DE_CORRIDA,
  buildUberUrl,
  DURACAO_AVISO_COPIA_MS,
  mensagemEnderecoCopiado,
  noApp,
  resumirEndereco,
  mensagemSemEndereco,
  normalizarApps,
  paginaNaPlayStore,
  pontosDaCorrida,
  textoDoDestino,
  type AppDeCorrida,
  type OrigemCorrida,
  type PontoFixo,
} from '@/lib/apps-de-corrida';
import type { Armazenamento } from '@/lib/aviso-unico';
import {
  buildComparisonParams,
  parseComparisonParams,
  readComparisonParams,
  type ComparisonRoute,
} from '@/lib/route-endpoints';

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
  test('1º o endereço', () => {
    expect(textoDoDestino(TEATRO, 'Manaus')).toBe('Teatro Amazonas, Largo de São Sebastião, Centro, Manaus');
    expect(textoDoDestino(TEATRO, null)).toBe('Teatro Amazonas, Largo de São Sebastião, Centro, Manaus');
  });

  test('2º sem endereço, o nome com a cidade', () => {
    expect(textoDoDestino({ ...TEATRO, endereco: null }, 'Manaus')).toBe('Trabalho (exemplo), Manaus');
    expect(textoDoDestino({ ...TEATRO, endereco: '  ' }, 'Manaus')).toBe('Trabalho (exemplo), Manaus');
  });

  test('3º sem endereço e sem cidade (ou sem nome), não copia nada', () => {
    expect(textoDoDestino({ ...TEATRO, endereco: null }, null)).toBeNull();
    expect(textoDoDestino({ ...TEATRO, endereco: null, nome: ' ' }, 'Manaus')).toBeNull();
  });

  test('junta espaços repetidos', () => {
    expect(textoDoDestino({ ...TEATRO, endereco: '  Rua X,\n 123  ' }, null)).toBe('Rua X, 123');
  });
});

describe('aviso de cópia', () => {
  test('resume o endereço nas duas primeiras partes, com no máximo 48 caracteres', () => {
    expect(resumirEndereco('Teatro Amazonas, Largo de São Sebastião, Centro, Manaus')).toBe(
      'Teatro Amazonas, Largo de São Sebastião'
    );
    expect(resumirEndereco('  Rua X,\n 123 ')).toBe('Rua X, 123');
    expect(resumirEndereco('Avenida Governador José Lindoso, 1234 - Bloco B, Apto 1201')).toBe(
      'Avenida Governador José Lindoso, 1234 - Bloco B'
    );
    expect(resumirEndereco('Avenida Presidente Getúlio Dornelles Vargas, 12345678')).toBe(
      'Avenida Presidente Getúlio Dornelles Vargas, 12…'
    );
    expect(resumirEndereco('Avenida Presidente Getúlio Dornelles Vargas, 12345678')).toHaveLength(48);
  });

  test('instrução para colar, com o artigo certo e tempo de leitura maior', () => {
    expect(mensagemEnderecoCopiado('Rua A, 1', APPS.indrive, 'android')).toBe(
      'Endereço copiado: Rua A, 1. Toque em “Para onde?” e cole.'
    );
    expect(mensagemEnderecoCopiado('Rua A, 1', APPS.indrive, 'ios')).toBe(
      'Endereço copiado: Rua A, 1. Abra o inDrive, toque em “Para onde?” e cole.'
    );
    expect(noApp(APPS.uber)).toBe('no Uber');
    expect(noApp(APPS['99'])).toBe('na 99');
    expect(DURACAO_AVISO_COPIA_MS).toBeGreaterThanOrEqual(10_000);
  });
});

describe('abrirAppDeCorrida', () => {
  function preparar({
    app = APPS.uber as AppDeCorrida,
    origem = ORIGEM_ARENA as OrigemCorrida,
    destino = TEATRO,
    cidade = 'Manaus' as string | null,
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
      destino,
      plataforma,
      cidade,
      armazenamento,
      confirmar: jest.fn(async (_aviso: string) => continuar),
      copiar: jest.fn(async (_texto: string) => true),
      avisar: jest.fn((_mensagem: string) => {}),
      abrirPacote: jest.fn((_pacote: string) => {
        if (!instalado) throw new Error('Package not found');
      }),
      abrirUrl: jest.fn(async (_url: string) => true),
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

  test('Uber: abre o link com origem e destino', async () => {
    const opcoes = preparar();

    expect(await abrirAppDeCorrida(opcoes)).toBe('link');
    const url = buildUberUrl(ORIGEM_ARENA, TEATRO);
    expect(opcoes.abrirUrl).toHaveBeenCalledWith(url);
    expect(opcoes.copiar).not.toHaveBeenCalled();
  });

  test('99 no Android: copia o endereço, avisa e abre o app pelo pacote', async () => {
    const opcoes = preparar({ app: APPS['99'] });

    expect(await abrirAppDeCorrida(opcoes)).toBe('app');
    expect(opcoes.copiar).toHaveBeenCalledWith(
      'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus'
    );
    expect(opcoes.avisar).toHaveBeenCalledWith(
      'Endereço copiado: Teatro Amazonas, Largo de São Sebastião. Toque em “Para onde?” e cole.'
    );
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
    expect(opcoes.avisar).toHaveBeenCalledWith(
      'Endereço copiado: Teatro Amazonas, Largo de São Sebastião. Abra a 99, toque em “Para onde?” e cole.'
    );
    expect(opcoes.abrirPacote).not.toHaveBeenCalled();
    expect(opcoes.abrirUrl).not.toHaveBeenCalled();
  });

  test('99 sem endereço, em Manaus: copia o nome com a cidade', async () => {
    const opcoes = preparar({ app: APPS['99'], destino: { ...TEATRO, endereco: null } });

    expect(await abrirAppDeCorrida(opcoes)).toBe('app');
    expect(opcoes.copiar).toHaveBeenCalledWith('Trabalho (exemplo), Manaus');
    expect(opcoes.avisar).toHaveBeenCalledWith(
      'Endereço copiado: Trabalho (exemplo), Manaus. Toque em “Para onde?” e cole.'
    );
  });

  test('inDrive sem endereço e fora das cidades conhecidas: não copia, avisa e abre o app', async () => {
    const opcoes = preparar({ app: APPS.indrive, destino: { ...TEATRO, endereco: null }, cidade: null });

    expect(await abrirAppDeCorrida(opcoes)).toBe('app');
    expect(opcoes.copiar).not.toHaveBeenCalled();
    expect(opcoes.avisar).toHaveBeenCalledWith(mensagemSemEndereco(APPS.indrive));
    expect(mensagemSemEndereco(APPS.indrive)).toBe(
      'Endereço do destino desconhecido: digite o destino no inDrive.'
    );
    expect(opcoes.avisar).toHaveBeenCalledTimes(1);
    expect(opcoes.abrirPacote).toHaveBeenCalledWith('sinet.startup.inDriver');
  });

  test('sem endereço no iOS: só avisa, sem copiar nem abrir', async () => {
    const opcoes = preparar({
      app: APPS['99'],
      destino: { ...TEATRO, endereco: null },
      cidade: null,
      plataforma: 'ios',
    });

    expect(await abrirAppDeCorrida(opcoes)).toBe('sem-endereco');
    expect(opcoes.copiar).not.toHaveBeenCalled();
    expect(opcoes.avisar).toHaveBeenCalledWith(mensagemSemEndereco(APPS['99']));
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

describe('regressão: da tela Rota ao app de corrida', () => {
  // Coordenadas fictícias de "Minha localização": não podem aparecer no link do Uber.
  const MINHA_POSICAO = { latitude: -3.0987654, longitude: -60.0123456 };

  function rotaDaTelaRota(origemAtual: boolean): ComparisonRoute {
    return {
      origemNome: origemAtual ? 'Minha localização' : ARENA.nome,
      destinoNome: TEATRO.nome,
      origemAtual,
      origemEndereco: origemAtual ? null : ARENA.endereco,
      destinoEndereco: TEATRO.endereco,
      distanciaMetros: 6_200,
      duracaoSegundos: 420,
      trajeto: { origem: origemAtual ? MINHA_POSICAO : ARENA, destino: TEATRO },
      corredores: [],
    };
  }

  /**
   * O caminho real: a Rota monta os parâmetros da URL, a Comparar lê os parâmetros (com outros
   * do Expo Router misturados) e monta a origem e o destino da corrida.
   */
  function pontosNaComparar(origemAtual: boolean) {
    const daUrl = { ...buildComparisonParams(rotaDaTelaRota(origemAtual)), screen: 'comparar' };
    const rota = parseComparisonParams(readComparisonParams(daUrl));
    if (!rota) throw new Error('rota inválida');
    const pontos = pontosDaCorrida(rota);
    if (!pontos) throw new Error('sem pontos');
    return pontos;
  }

  async function abrir(app: AppDeCorrida, origemAtual: boolean) {
    const { origem, destino } = pontosNaComparar(origemAtual);
    const copiar = jest.fn(async (_texto: string) => true);
    const abrirUrl = jest.fn(async (_url: string) => true);
    await abrirAppDeCorrida({
      app,
      origem,
      destino,
      plataforma: 'android',
      cidade: 'Manaus',
      armazenamento: { getItemAsync: async () => '1', setItemAsync: async () => {} },
      confirmar: async () => true,
      copiar,
      avisar: () => {},
      abrirPacote: () => {},
      abrirUrl,
    });
    return { copiar, abrirUrl };
  }

  test.each([APPS['99'], APPS.indrive])('$nome: copia o endereço, não o nome do local', async (app) => {
    const { copiar } = await abrir(app, false);
    expect(copiar).toHaveBeenCalledWith('Teatro Amazonas, Largo de São Sebastião, Centro, Manaus');
    expect(copiar).not.toHaveBeenCalledWith(expect.stringContaining('Trabalho (exemplo)'));
  });

  test('Uber: formatted_address com o endereço e nickname com o nome', async () => {
    const { abrirUrl } = await abrir(APPS.uber, false);
    const dados = new Map(parametros(abrirUrl.mock.calls[0][0]));
    expect(dados.get('dropoff[formatted_address]')).toBe(
      'Teatro Amazonas, Largo de São Sebastião, Centro, Manaus'
    );
    expect(dados.get('dropoff[nickname]')).toBe('Trabalho (exemplo)');
    expect(dados.get('pickup[formatted_address]')).toBe(ARENA.endereco);
    expect(dados.get('pickup[nickname]')).toBe('Casa (exemplo)');
  });

  test('Uber com "Minha localização": pickup=my_location e nenhuma coordenada da origem', async () => {
    const { abrirUrl } = await abrir(APPS.uber, true);
    const url = abrirUrl.mock.calls[0][0];
    const chaves = parametros(url).map(([chave]) => chave);

    expect(new Map(parametros(url)).get('pickup')).toBe('my_location');
    expect(chaves.filter((chave) => chave.startsWith('pickup'))).toEqual(['pickup']);
    expect(url).not.toContain('3.098765');
    expect(url).not.toContain('60.012345');
    // As únicas coordenadas são as do destino, que o Uber precisa para a corrida.
    expect(chaves.filter((chave) => /\[(latitude|longitude)\]/.test(chave))).toEqual([
      'dropoff[latitude]',
      'dropoff[longitude]',
    ]);
  });
});
