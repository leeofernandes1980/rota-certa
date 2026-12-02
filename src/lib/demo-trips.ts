/**
 * Dados de demonstração para prints e GIFs do portfólio: cerca de 4 meses de viagens em Manaus,
 * só com nomes de bairros e locais públicos (nenhum dado pessoal, endereço ou coordenada).
 * Lógica pura e determinística: a mesma data e a mesma semente geram sempre as mesmas viagens.
 *
 * Os custos vêm do próprio comparador com os ajustes padrão, então os números do histórico
 * batem com os da tela Comparar.
 */

import { calcularOpcoes, type Modo } from '@/lib/comparador';
import { centavos } from '@/lib/currency';
import { DEFAULT_SETTINGS } from '@/lib/settings';
import { registroDaOpcao, type TripInput } from '@/lib/trips';

type RotaExemplo = {
  origem: string;
  destino: string;
  distanciaM: number;
  /** Duração de carro sem trânsito, em segundos. */
  duracaoS: number;
};

/** Ida e volta do dia a dia (dias úteis). */
const IDA: RotaExemplo = {
  origem: 'Cidade Nova',
  destino: 'Distrito Industrial',
  distanciaM: 14_200,
  duracaoS: 22 * 60,
};
const VOLTA: RotaExemplo = { ...IDA, origem: IDA.destino, destino: IDA.origem };

/** Passeios e compromissos (fins de semana e de vez em quando). */
const PASSEIOS: readonly RotaExemplo[] = [
  { origem: 'Cidade Nova', destino: 'Ponta Negra', distanciaM: 21_500, duracaoS: 30 * 60 },
  { origem: 'Cidade Nova', destino: 'Teatro Amazonas', distanciaM: 13_100, duracaoS: 24 * 60 },
  { origem: 'Cidade Nova', destino: 'Manauara Shopping', distanciaM: 9_800, duracaoS: 16 * 60 },
  { origem: 'Cidade Nova', destino: 'Arena da Amazônia', distanciaM: 10_600, duracaoS: 18 * 60 },
  { origem: 'Cidade Nova', destino: 'Bosque da Ciência', distanciaM: 8_300, duracaoS: 15 * 60 },
  { origem: 'Cidade Nova', destino: 'Parque do Mindu', distanciaM: 6_900, duracaoS: 13 * 60 },
  {
    origem: 'Distrito Industrial',
    destino: 'Mercado Adolpho Lisboa',
    distanciaM: 7_400,
    duracaoS: 14 * 60,
  },
  {
    origem: 'Cidade Nova',
    destino: 'Aeroporto Eduardo Gomes',
    distanciaM: 16_900,
    duracaoS: 25 * 60,
  },
];

/** Todos os nomes usados nos dados de exemplo (para conferência nos testes). */
export const NOMES_DE_EXEMPLO: readonly string[] = [
  ...new Set([IDA, ...PASSEIOS].flatMap((rota) => [rota.origem, rota.destino])),
];

const OBSERVACOES = ['Chuva forte', 'Tarifa dinâmica alta', 'Ônibus lotado', 'Trânsito parado na Torquato'];

/** Gerador pseudoaleatório pequeno e determinístico (mulberry32). */
function criarAleatorio(semente: number) {
  let estado = semente >>> 0;
  return function aleatorio(): number {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function escolherPorPeso<T>(opcoes: readonly (readonly [T, number])[], sorteio: number): T {
  const total = opcoes.reduce((soma, [, peso]) => soma + peso, 0);
  let acumulado = 0;
  for (const [valor, peso] of opcoes) {
    acumulado += peso / total;
    if (sorteio < acumulado) return valor;
  }
  return opcoes[opcoes.length - 1][0];
}

const MODOS_DIA_UTIL = [
  ['onibus', 45],
  ['carro', 25],
  ['moto', 20],
  ['app', 10],
] as const satisfies readonly (readonly [Modo, number])[];

const MODOS_PASSEIO = [
  ['carro', 40],
  ['app', 35],
  ['onibus', 15],
  ['moto', 10],
] as const satisfies readonly (readonly [Modo, number])[];

/**
 * Viagens de exemplo do primeiro dia de 3 meses atrás até `hoje` (nunca no futuro), marcadas
 * como `exemplo` para poderem ser apagadas sem tocar nas reais.
 */
export function gerarViagensDeExemplo(hoje: Date, semente = 2026): TripInput[] {
  const aleatorio = criarAleatorio(semente);
  const viagens: TripInput[] = [];

  function registrar(rota: RotaExemplo, dia: Date, minutos: number, modos: typeof MODOS_DIA_UTIL | typeof MODOS_PASSEIO) {
    const quando = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, minutos);
    if (quando.getTime() > hoje.getTime()) return;

    const opcoes = calcularOpcoes({
      distanciaMetros: rota.distanciaM,
      duracaoBaseSegundos: rota.duracaoS,
      partidaMinutos: minutos,
      ajustes: DEFAULT_SETTINGS,
    });
    const modo = escolherPorPeso(modos, aleatorio());
    const opcao = opcoes.find((item) => item.modo === modo);
    if (!opcao) return;

    // Nos apps, a maioria informa o valor pago (dentro da faixa estimada); no ônibus, às vezes.
    const app = modo === 'app' || modo === 'moto';
    const informouValor = aleatorio() < (app ? 0.7 : modo === 'onibus' ? 0.4 : 0);
    const custoRealCentavos = informouValor
      ? centavos(opcao.custoMinimo + (opcao.custoMaximo - opcao.custoMinimo) * aleatorio())
      : null;
    const observacao = aleatorio() < 0.08 ? OBSERVACOES[Math.floor(aleatorio() * OBSERVACOES.length)] : null;

    viagens.push({
      realizadaEm: quando.toISOString(),
      origemNome: rota.origem,
      destinoNome: rota.destino,
      distanciaM: rota.distanciaM,
      ...registroDaOpcao(opcoes, modo),
      custoRealCentavos,
      observacao,
      exemplo: true,
    });
  }

  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 3, 1);
  for (
    let dia = inicio;
    dia.getTime() <= hoje.getTime();
    dia = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + 1)
  ) {
    const diaDaSemana = dia.getDay();
    const diaUtil = diaDaSemana >= 1 && diaDaSemana <= 5;

    if (diaUtil) {
      // Ida entre 07:00 e 07:45, volta entre 17:30 e 18:30; às vezes a pessoa não sai.
      if (aleatorio() < 0.88) registrar(IDA, dia, 7 * 60 + Math.floor(aleatorio() * 46), MODOS_DIA_UTIL);
      if (aleatorio() < 0.85) {
        registrar(VOLTA, dia, 17 * 60 + 30 + Math.floor(aleatorio() * 61), MODOS_DIA_UTIL);
      }
      if (aleatorio() < 0.06) {
        registrar(PASSEIOS[Math.floor(aleatorio() * PASSEIOS.length)], dia, 19 * 60 + 30, MODOS_PASSEIO);
      }
    } else {
      const passeios = aleatorio() < 0.75 ? (aleatorio() < 0.3 ? 2 : 1) : 0;
      for (let i = 0; i < passeios; i += 1) {
        const rota = PASSEIOS[Math.floor(aleatorio() * PASSEIOS.length)];
        registrar(rota, dia, (10 + i * 5) * 60 + Math.floor(aleatorio() * 120), MODOS_PASSEIO);
      }
    }
  }

  return viagens;
}
