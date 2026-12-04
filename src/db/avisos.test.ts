import { criarAvisoDeMudancas, type TabelaObservada } from '@/db/avisos';

describe('aviso de mudanças no banco', () => {
  test('avisa cada ouvinte com as tabelas que mudaram', () => {
    const aviso = criarAvisoDeMudancas();
    const recebidos: TabelaObservada[][] = [];
    aviso.ouvir((tabelas) => recebidos.push([...tabelas]));
    aviso.ouvir((tabelas) => recebidos.push([...tabelas]));

    aviso.avisar(['trips', 'quotes', 'trips']);
    expect(recebidos).toEqual([
      ['trips', 'quotes'],
      ['trips', 'quotes'],
    ]);
  });

  test('quem parou de ouvir não é avisado', () => {
    const aviso = criarAvisoDeMudancas();
    const ouvinte = jest.fn();
    const parar = aviso.ouvir(ouvinte);
    parar();
    aviso.avisar(['places']);
    expect(ouvinte).not.toHaveBeenCalled();
  });

  test('lista vazia não avisa ninguém', () => {
    const aviso = criarAvisoDeMudancas();
    const ouvinte = jest.fn();
    aviso.ouvir(ouvinte);
    aviso.avisar([]);
    expect(ouvinte).not.toHaveBeenCalled();
  });

  test('um ouvinte com erro não impede os outros', () => {
    const aviso = criarAvisoDeMudancas();
    const aviso2 = jest.fn();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    aviso.ouvir(() => {
      throw new Error('falhou');
    });
    aviso.ouvir(aviso2);
    aviso.avisar(['quotes']);
    expect(aviso2).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('parar de ouvir durante um aviso não pula os outros ouvintes', () => {
    const aviso = criarAvisoDeMudancas();
    const segundo = jest.fn();
    const parar = aviso.ouvir(() => parar());
    aviso.ouvir(segundo);
    aviso.avisar(['trips']);
    aviso.avisar(['trips']);
    expect(segundo).toHaveBeenCalledTimes(2);
  });
});
