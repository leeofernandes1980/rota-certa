import { mudancasNoBanco, type TabelaObservada } from '@/db/avisos';
import { apagarDadosDeExemplo, contarDadosDeExemplo, gerarDadosDeExemplo } from '@/db/demo-data';
import { migrateDbIfNeeded } from '@/db/migrations';
import { createPlacesRepository } from '@/db/places-repository';
import { createQuotesRepository } from '@/db/quotes-repository';
import { createTestConnection, type TestConnection } from '@/db/test-connection';
import { createTripsRepository } from '@/db/trips-repository';
import { LOCAIS_DE_EXEMPLO } from '@/lib/demo-places';
import { gerarCotacoesDeExemplo } from '@/lib/demo-quotes';
import { gerarViagensDeExemplo } from '@/lib/demo-trips';
import type { PlaceInput, PlaceType } from '@/lib/places';
import type { TripInput } from '@/lib/trips';

const HOJE = new Date(2026, 11, 15, 12, 0);

let db: TestConnection;

beforeEach(async () => {
  db = createTestConnection();
  await migrateDbIfNeeded(db);
});

afterEach(() => {
  db.close();
});

function localReal(nome: string, tipo: PlaceType): PlaceInput {
  return { nome, tipo, endereco: 'Endereço real', latitude: -3.05, longitude: -60.0 };
}

function viagemReal(): TripInput {
  return {
    realizadaEm: new Date(2026, 11, 10, 8, 0).toISOString(),
    origemNome: 'Minha casa',
    destinoNome: 'Meu trabalho',
    distanciaM: 5_000,
    modo: 'onibus',
    custoEstimadoCentavos: 500,
    custoRealCentavos: null,
    duracaoEstimadaS: 1_800,
    economiaEstimadaCentavos: 0,
    observacao: null,
    exemplo: false,
  };
}

describe('gerarDadosDeExemplo', () => {
  test('cria as viagens, os locais e as cotações de exemplo, todos marcados', async () => {
    const criados = await gerarDadosDeExemplo(db, HOJE);

    expect(criados).toEqual({
      viagens: gerarViagensDeExemplo(HOJE).length,
      locais: LOCAIS_DE_EXEMPLO.length,
      cotacoes: gerarCotacoesDeExemplo(HOJE).length,
      convertidos: [],
    });
    expect(await contarDadosDeExemplo(db)).toEqual({
      viagens: criados.viagens,
      locais: criados.locais,
      cotacoes: criados.cotacoes,
    });
    expect((await createQuotesRepository(db).listarTodas()).every((cotacao) => cotacao.exemplo)).toBe(true);

    const locais = await createPlacesRepository(db).listar();
    expect(locais.map((local) => [local.nome, local.tipo, local.exemplo])).toEqual([
      ['Casa (exemplo)', 'casa', true],
      ['Trabalho (exemplo)', 'trabalho', true],
      ['Parque do Mindu (exemplo)', 'outro', true],
    ]);
    expect((await createTripsRepository(db).listarTodas()).every((viagem) => viagem.exemplo)).toBe(true);
  });

  test('com Casa real salva, a Casa de exemplo entra como Outro e a real não muda', async () => {
    const casa = await createPlacesRepository(db).criar(localReal('Minha casa', 'casa'));

    const criados = await gerarDadosDeExemplo(db, HOJE);

    expect(criados.convertidos).toEqual(['casa']);
    const locais = await createPlacesRepository(db).listar();
    expect(locais.find((local) => local.tipo === 'casa')).toEqual(casa);
    expect(locais.find((local) => local.nome === 'Casa (exemplo)')?.tipo).toBe('outro');
  });

  test('tudo ou nada: se as viagens falham, nenhum local de exemplo fica salvo', async () => {
    db.execRaw(`CREATE TRIGGER falha BEFORE INSERT ON trips BEGIN SELECT RAISE(ABORT, 'falha'); END`);

    await expect(gerarDadosDeExemplo(db, HOJE)).rejects.toThrow(/falha/);

    expect(await contarDadosDeExemplo(db)).toEqual({ viagens: 0, locais: 0, cotacoes: 0 });
    expect(await createPlacesRepository(db).listar()).toEqual([]);
  });
});

describe('apagarDadosDeExemplo', () => {
  test('remove viagens, locais e cotações de exemplo sem tocar nos reais', async () => {
    const places = createPlacesRepository(db);
    const trips = createTripsRepository(db);
    const quotes = createQuotesRepository(db);
    const trabalho = await places.criar(localReal('Meu trabalho', 'trabalho'));
    const viagem = await trips.criar(viagemReal(), HOJE);
    const cotacao = await quotes.inserir(
      {
        app: 'uber',
        modo: 'app_carro',
        distanciaM: 6_200,
        duracaoS: 420,
        horario: 600,
        valorCentavos: 1_490,
        estimativaCentavos: 1_425,
        viagemS: 780,
      },
      HOJE
    );
    const criados = await gerarDadosDeExemplo(db, HOJE);

    expect(await apagarDadosDeExemplo(db)).toEqual({
      viagens: criados.viagens,
      locais: criados.locais,
      cotacoes: criados.cotacoes,
    });

    expect(await contarDadosDeExemplo(db)).toEqual({ viagens: 0, locais: 0, cotacoes: 0 });
    expect(await places.listar()).toEqual([trabalho]);
    expect(await trips.listarTodas()).toEqual([viagem]);
    expect(await quotes.listarTodas()).toEqual([cotacao]);
  });

  test('sem dados de exemplo, não apaga nada', async () => {
    expect(await apagarDadosDeExemplo(db)).toEqual({ viagens: 0, locais: 0, cotacoes: 0 });
  });

  test('tudo ou nada: se as cotações falham, nem viagens nem locais de exemplo ficam', async () => {
    db.execRaw(`CREATE TRIGGER falha BEFORE INSERT ON quotes BEGIN SELECT RAISE(ABORT, 'falha'); END`);

    await expect(gerarDadosDeExemplo(db, HOJE)).rejects.toThrow(/falha/);

    expect(await contarDadosDeExemplo(db)).toEqual({ viagens: 0, locais: 0, cotacoes: 0 });
  });

  test('um local de exemplo editado pelo usuário continua sendo apagado', async () => {
    await gerarDadosDeExemplo(db, HOJE);
    const places = createPlacesRepository(db);
    const parque = (await places.listar()).find((local) => local.tipo === 'outro');
    await places.atualizar(parque!.id, { ...LOCAIS_DE_EXEMPLO[2], nome: 'Parque editado' });

    await apagarDadosDeExemplo(db);

    expect(await places.listar()).toEqual([]);
  });
});

describe('aviso às telas abertas', () => {
  // A transação exclusiva roda em outra conexão e o listener do expo-sqlite não a vê: sem o
  // aviso, o Histórico aberto continuava sem as cotações de exemplo até reabrir o app.
  test('gerar e apagar avisam viagens, locais e cotações, já com os dados gravados', async () => {
    const avisos: { tabelas: TabelaObservada[]; contagem: Promise<unknown> }[] = [];
    const parar = mudancasNoBanco.ouvir((tabelas) =>
      avisos.push({ tabelas: [...tabelas].sort(), contagem: contarDadosDeExemplo(db) })
    );
    try {
      const criados = await gerarDadosDeExemplo(db, HOJE);
      expect(avisos).toHaveLength(1);
      expect(avisos[0].tabelas).toEqual(['places', 'quotes', 'trips']);
      // Quando a tela recarrega, os dados já estão lá.
      expect(await avisos[0].contagem).toEqual({
        viagens: criados.viagens,
        locais: criados.locais,
        cotacoes: criados.cotacoes,
      });

      await apagarDadosDeExemplo(db);
      expect(avisos).toHaveLength(2);
      expect(avisos[1].tabelas).toEqual(['places', 'quotes', 'trips']);
      expect(await avisos[1].contagem).toEqual({ viagens: 0, locais: 0, cotacoes: 0 });
    } finally {
      parar();
    }
  });

  test('se a transação falhar, não avisa', async () => {
    const ouvinte = jest.fn();
    const parar = mudancasNoBanco.ouvir(ouvinte);
    db.close();
    try {
      await expect(gerarDadosDeExemplo(db, HOJE)).rejects.toThrow();
      expect(ouvinte).not.toHaveBeenCalled();
    } finally {
      parar();
      db = createTestConnection();
    }
  });
});
