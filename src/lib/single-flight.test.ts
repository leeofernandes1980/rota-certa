import { createSingleFlight } from '@/lib/single-flight';

/** Promessa que só termina quando o teste mandar. */
function deferred() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('createSingleFlight', () => {
  test('toque duplo: a segunda chamada é ignorada enquanto a primeira roda', async () => {
    const flight = createSingleFlight();
    const gate = deferred();
    const task = jest.fn(async () => {
      await gate.promise;
    });

    const primeira = flight.run(task);
    const segunda = flight.run(task);

    expect(flight.busy).toBe(true);
    await expect(segunda).resolves.toBe(false);
    gate.resolve();
    await expect(primeira).resolves.toBe(true);
    expect(task).toHaveBeenCalledTimes(1);
    expect(flight.busy).toBe(false);
  });

  test('depois de terminar, pode rodar de novo', async () => {
    const flight = createSingleFlight();
    const task = jest.fn(async () => {});
    await flight.run(task);
    await flight.run(task);
    expect(task).toHaveBeenCalledTimes(2);
  });

  test('tarefa que devolve true mantém a trava fechada (a tela vai fechar)', async () => {
    const flight = createSingleFlight();
    const task = jest.fn(async () => true);

    await flight.run(task);
    await expect(flight.run(task)).resolves.toBe(false);
    expect(task).toHaveBeenCalledTimes(1);
    expect(flight.busy).toBe(true);
  });

  test('erro abre a trava e segue para quem chamou', async () => {
    const flight = createSingleFlight();
    await expect(
      flight.run(async () => {
        throw new Error('falhou');
      })
    ).rejects.toThrow('falhou');
    expect(flight.busy).toBe(false);
  });

  test('avisa as mudanças de estado (para desabilitar o botão)', async () => {
    const changes: boolean[] = [];
    const flight = createSingleFlight((busy) => changes.push(busy));
    await flight.run(async () => {});
    await flight.run(async () => true);
    expect(changes).toEqual([true, false, true]);
  });
});
