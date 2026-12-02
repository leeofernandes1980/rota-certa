import { CABECALHO_CSV, escaparCampoCsv, gerarCsvViagens, nomeArquivoCsv } from '@/lib/csv';
import type { Trip } from '@/lib/trips';

function viagem(id: number, quando: Date, extra: Partial<Trip> = {}): Trip {
  return {
    id,
    realizadaEm: quando.toISOString(),
    origemNome: 'Minha localização',
    destinoNome: 'Teatro Amazonas',
    distanciaM: 11_480,
    modo: 'app_carro',
    custoEstimadoCentavos: 2_225,
    custoRealCentavos: 2_480,
    duracaoEstimadaS: 1_680,
    economiaEstimadaCentavos: 0,
    observacao: null,
    exemplo: false,
    criadoEm: '',
    atualizadoEm: '',
    ...extra,
  };
}

/** Linhas do CSV sem o BOM. */
function linhas(csv: string): string[] {
  return csv.slice(1).split('\r\n');
}

describe('gerarCsvViagens', () => {
  const csv = gerarCsvViagens([
    viagem(2, new Date(2026, 11, 2, 18, 5), {
      modo: 'onibus',
      custoEstimadoCentavos: 500,
      custoRealCentavos: null,
      economiaEstimadaCentavos: 1_725,
      observacao: 'Ônibus lotado; esperei "bastante"',
    }),
    viagem(1, new Date(2026, 11, 1, 7, 30)),
  ]);

  test('começa com BOM UTF-8 e usa CRLF, terminando com quebra de linha', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(csv.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  test('cabeçalho com acentos e separador ";"', () => {
    expect(linhas(csv)[0]).toBe(
      'Data;Hora;Origem;Destino;Modo;Distância (km);Custo estimado (R$);Valor pago (R$);' +
        'Custo considerado (R$);Tempo estimado (min);Economia estimada (R$);Observação'
    );
    expect(CABECALHO_CSV).toHaveLength(12);
  });

  test('vírgula decimal, valor pago considerado e ordem cronológica', () => {
    expect(linhas(csv)[1]).toBe(
      '01/12/2026;07:30;Minha localização;Teatro Amazonas;Carro por app;11,5;22,25;24,80;24,80;28;0,00;'
    );
  });

  test('sem valor pago: campo vazio e custo considerado = estimado; observação escapada', () => {
    expect(linhas(csv)[2]).toBe(
      '02/12/2026;18:05;Minha localização;Teatro Amazonas;Ônibus;11,5;5,00;;5,00;28;17,25;' +
        '"Ônibus lotado; esperei ""bastante"""'
    );
  });

  test('valores grandes sem separador de milhar (o Excel lê como número)', () => {
    const grande = gerarCsvViagens([viagem(1, new Date(2026, 11, 1), { custoRealCentavos: 123_456 })]);
    expect(linhas(grande)[1]).toContain(';1234,56;1234,56;');
  });

  test('observação com quebra de linha fica entre aspas', () => {
    const csvQuebra = gerarCsvViagens([
      viagem(1, new Date(2026, 11, 1), { observacao: 'linha 1\nlinha 2' }),
    ]);
    expect(csvQuebra).toContain(';"linha 1\nlinha 2"\r\n');
  });

  test('texto que pareceria fórmula ganha apóstrofo (injeção de CSV)', () => {
    const perigosa = gerarCsvViagens([
      viagem(1, new Date(2026, 11, 1), {
        origemNome: '=HYPERLINK("http://exemplo")',
        destinoNome: '@SOMA(1;2)',
        observacao: '-2+3',
      }),
    ]);
    const linha = linhas(perigosa)[1];
    expect(linha).toContain(`;"'=HYPERLINK(""http://exemplo"")";`);
    expect(linha).toContain(`;"'@SOMA(1;2)";`);
    expect(linha.endsWith(";'-2+3")).toBe(true);
  });

  test('sem viagens: só o cabeçalho', () => {
    expect(linhas(gerarCsvViagens([]))).toEqual([CABECALHO_CSV.join(';'), '']);
  });
});

describe('escaparCampoCsv', () => {
  test.each([
    ['simples', 'simples'],
    ['com;ponto e vírgula', '"com;ponto e vírgula"'],
    ['com "aspas"', '"com ""aspas"""'],
    ['com\r\nCRLF', '"com\r\nCRLF"'],
    ['', ''],
  ])('%p → %p', (entrada, saida) => {
    expect(escaparCampoCsv(entrada)).toBe(saida);
  });
});

test('nomeArquivoCsv', () => {
  expect(nomeArquivoCsv({ ano: 2026, mes: 11 })).toBe('rota-certa-viagens-2026-12.csv');
  expect(nomeArquivoCsv('todas')).toBe('rota-certa-viagens-todas.csv');
});
