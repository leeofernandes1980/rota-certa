/**
 * Trava de "uma execução por vez", para ações como salvar: um segundo toque enquanto a primeira
 * ainda roda é ignorado. A trava é síncrona, então funciona mesmo antes de a tela redesenhar o
 * botão como desabilitado (o estado do React só muda no próximo render). Lógica pura.
 */

export type SingleFlight = {
  /** Se há uma execução em andamento (ou mantida travada). */
  readonly busy: boolean;
  /**
   * Roda `task` se nada estiver rodando; senão, ignora e devolve `false`.
   * Se `task` devolver `true`, a trava continua fechada (ex.: salvou e a tela vai fechar).
   * Se lançar erro, a trava abre e o erro segue para quem chamou.
   */
  run(task: () => Promise<boolean | void>): Promise<boolean>;
};

export function createSingleFlight(onBusyChange?: (busy: boolean) => void): SingleFlight {
  let busy = false;

  function setBusy(value: boolean) {
    busy = value;
    onBusyChange?.(value);
  }

  return {
    get busy() {
      return busy;
    },
    async run(task) {
      if (busy) return false;
      setBusy(true);
      let keepLocked = false;
      try {
        keepLocked = (await task()) === true;
        return true;
      } finally {
        if (!keepLocked) setBusy(false);
      }
    },
  };
}
