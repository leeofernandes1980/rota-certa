import { migrateDbIfNeeded } from '@/db/migrations';
import {
  createPlacesRepository,
  describePlaceError,
  PlaceNotFoundError,
  PlaceTypeTakenError,
  PlaceValidationError,
  type PlacesRepository,
} from '@/db/places-repository';
import { createTestConnection, type TestConnection } from '@/db/test-connection';
import type { PlaceInput, PlaceType } from '@/lib/places';

let db: TestConnection;
let repo: PlacesRepository;

beforeEach(async () => {
  db = createTestConnection();
  await migrateDbIfNeeded(db);
  repo = createPlacesRepository(db);
});

afterEach(() => {
  db.close();
});

function input(nome: string, tipo: PlaceType, extra: Partial<PlaceInput> = {}): PlaceInput {
  return {
    nome,
    tipo,
    endereco: `Endereço de ${nome || tipo}`,
    latitude: -3.1,
    longitude: -60.02,
    ...extra,
  };
}

function insertRaw(tipo: string, latitude = 0) {
  db.execRaw(
    `INSERT INTO places (nome, tipo, endereco, latitude, longitude, criado_em, atualizado_em)
     VALUES ('x', '${tipo}', 'x', ${latitude}, 0, '', '')`
  );
}

describe('places-repository', () => {
  test('criar devolve o local salvo, com datas', async () => {
    const created = await repo.criar(input('Academia', 'outro'));

    expect(created).toMatchObject({ nome: 'Academia', tipo: 'outro', latitude: -3.1 });
    expect(created.id).toBeGreaterThan(0);
    expect(created.criadoEm).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(created.atualizadoEm).toBe(created.criadoEm);
  });

  test('locais são reais por padrão; os de exemplo são contados e apagados sem tocar nos reais', async () => {
    const real = await repo.criar(input('Casa', 'casa'));
    const exemplo = await repo.criar(input('Parque (exemplo)', 'outro'), { exemplo: true });

    expect(real.exemplo).toBe(false);
    expect(exemplo.exemplo).toBe(true);
    expect(await repo.contarExemplos()).toBe(1);

    expect(await repo.excluirExemplos()).toBe(1);
    expect(await repo.contarExemplos()).toBe(0);
    expect((await repo.listar()).map((place) => place.id)).toEqual([real.id]);
  });

  test('atualizar um local de exemplo mantém a marca de exemplo', async () => {
    const exemplo = await repo.criar(input('Parque (exemplo)', 'outro'), { exemplo: true });
    const updated = await repo.atualizar(exemplo.id, input('Parque', 'outro'));
    expect(updated.exemplo).toBe(true);
  });

  test('criar normaliza: Casa sem nome vira "Casa"', async () => {
    const casa = await repo.criar(input('  ', 'casa'));
    expect(casa.nome).toBe('Casa');
  });

  test('listar traz Casa, Trabalho e depois os outros em ordem alfabética', async () => {
    await repo.criar(input('academia', 'outro'));
    await repo.criar(input('Trabalho', 'trabalho'));
    await repo.criar(input('Casa', 'casa'));
    await repo.criar(input('Bar', 'outro'));

    expect((await repo.listar()).map((place) => place.nome)).toEqual([
      'Casa',
      'Trabalho',
      'academia',
      'Bar',
    ]);
  });

  test('buscarPorId encontra o local ou devolve null', async () => {
    const created = await repo.criar(input('Academia', 'outro'));

    expect((await repo.buscarPorId(created.id))?.endereco).toBe('Endereço de Academia');
    expect(await repo.buscarPorId(999)).toBeNull();
  });

  test('atualizar altera os dados e mantém a data de criação', async () => {
    const created = await repo.criar(input('Academia', 'outro'));

    const updated = await repo.atualizar(
      created.id,
      input('Academia Centro', 'outro', { latitude: -3.2 })
    );

    expect(updated).toMatchObject({ id: created.id, nome: 'Academia Centro', latitude: -3.2 });
    expect(updated.criadoEm).toBe(created.criadoEm);
  });

  test('excluir remove o local', async () => {
    const created = await repo.criar(input('Academia', 'outro'));
    await repo.criar(input('Bar', 'outro'));

    await repo.excluir(created.id);

    expect(await repo.buscarPorId(created.id)).toBeNull();
    expect(await repo.listar()).toHaveLength(1);
  });

  describe('só uma Casa e um Trabalho', () => {
    test('não cria uma segunda Casa nem um segundo Trabalho', async () => {
      await repo.criar(input('Casa', 'casa'));
      await repo.criar(input('Trabalho', 'trabalho'));

      await expect(repo.criar(input('Outra casa', 'casa'))).rejects.toBeInstanceOf(
        PlaceTypeTakenError
      );
      await expect(repo.criar(input('Outro trabalho', 'trabalho'))).rejects.toBeInstanceOf(
        PlaceTypeTakenError
      );
    });

    test('não transforma outro local em Casa se ela já existe', async () => {
      await repo.criar(input('Casa', 'casa'));
      const mae = await repo.criar(input('Mãe', 'outro'));

      await expect(repo.atualizar(mae.id, input('Mãe', 'casa'))).rejects.toBeInstanceOf(
        PlaceTypeTakenError
      );
    });

    test('a própria Casa pode ser editada e vários "outro" são permitidos', async () => {
      const casa = await repo.criar(input('Casa', 'casa'));
      await expect(repo.atualizar(casa.id, input('Minha casa', 'casa'))).resolves.toMatchObject({
        nome: 'Minha casa',
      });

      await repo.criar(input('A', 'outro'));
      await repo.criar(input('B', 'outro'));
      expect(await repo.listar()).toHaveLength(3);
    });

    test('o índice do banco também impede, mesmo sem passar pelo repositório', async () => {
      await repo.criar(input('Casa', 'casa'));
      expect(() => insertRaw('casa')).toThrow(/UNIQUE constraint failed/);
      expect(() => insertRaw('outro')).not.toThrow();
      expect(() => insertRaw('outro')).not.toThrow();
    });
  });

  describe('integridade e erros', () => {
    test('o banco recusa tipo desconhecido e coordenada inválida', () => {
      expect(() => insertRaw('praia')).toThrow(/CHECK constraint failed/);
      expect(() => insertRaw('outro', 95)).toThrow(/CHECK constraint failed/);
    });

    test('dados inválidos são recusados antes de chegar ao banco', async () => {
      await expect(repo.criar(input('', 'outro'))).rejects.toBeInstanceOf(PlaceValidationError);
      await expect(
        repo.criar(input('X', 'outro', { latitude: Number.NaN }))
      ).rejects.toBeInstanceOf(PlaceValidationError);
      expect(await repo.listar()).toEqual([]);
    });

    test('atualizar local inexistente', async () => {
      await expect(repo.atualizar(123, input('X', 'outro'))).rejects.toBeInstanceOf(
        PlaceNotFoundError
      );
    });

    test('describePlaceError dá mensagens amigáveis', async () => {
      await repo.criar(input('Casa', 'casa'));
      const error = await repo.criar(input('Outra', 'casa')).catch((e: unknown) => e);

      expect(describePlaceError(error)).toMatch(/^Você já tem um local salvo como Casa/);
      expect(describePlaceError(new Error('qualquer'))).toBe(
        'Não foi possível salvar o local. Tente de novo.'
      );
    });
  });
});
