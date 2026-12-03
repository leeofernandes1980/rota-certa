// Gera os PNGs do ícone e do splash a partir de assets/brand/icone.svg.
// Uso: npm run icones (depois de mudar o SVG). Requer a devDependency "sharp".
//
// O SVG tem dois grupos, identificados por id:
//   - "fundo": o quadrado verde (#0E7C66)
//   - "simbolo": o desenho branco (origem → destino)
// Cada saída recorta ou recompõe esses grupos.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'assets', 'images');

const LADO = 1024;
const CENTRO = LADO / 2;

// O Android mostra o ícone adaptativo recortado em formas variadas (círculo, gota, quadrado).
// Só o círculo central de 66 dp dos 108 dp da camada (61%) é garantido; o símbolo é reduzido
// para caber nele com folga.
const ESCALA_ADAPTATIVO = 0.74;

const svg = await readFile(join(raiz, 'assets', 'brand', 'icone.svg'), 'utf8');

/** Devolve o elemento (com filhos) cujo id é o dado. */
function elemento(id) {
  const autoFechado = new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*/>`).exec(svg);
  if (autoFechado) return autoFechado[0];
  const aberto = new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?</\\1>`).exec(svg);
  if (aberto) return aberto[0];
  throw new Error(`assets/brand/icone.svg não tem o elemento id="${id}".`);
}

const fundo = elemento('fundo');
const simbolo = elemento('simbolo');

/** Monta um SVG de 1024×1024 com o conteúdo dado, opcionalmente reduzido em torno do centro. */
function montar(conteudo, escala = 1) {
  const transformacao =
    escala === 1 ? '' : ` transform="translate(${CENTRO} ${CENTRO}) scale(${escala}) translate(${-CENTRO} ${-CENTRO})"`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}" viewBox="0 0 ${LADO} ${LADO}">` +
      `<g${transformacao}>${conteudo}</g></svg>`,
  );
}

const saidas = [
  // Ícone geral e do iOS: quadrado cheio, sem transparência (exigência da Apple).
  { arquivo: 'icon.png', svg: montar(fundo + simbolo), lado: 1024, opaco: true },
  // Ícone adaptativo do Android: frente (símbolo, fundo transparente), fundo e monocromático.
  // A frente e o fundo precisam ter o mesmo tamanho.
  { arquivo: 'android-icon-foreground.png', svg: montar(simbolo, ESCALA_ADAPTATIVO), lado: 1024 },
  { arquivo: 'android-icon-background.png', svg: montar(fundo), lado: 1024, opaco: true },
  // Monocromático (ícones temáticos do Android 13+): o sistema usa só a transparência.
  { arquivo: 'android-icon-monochrome.png', svg: montar(simbolo, ESCALA_ADAPTATIVO), lado: 1024 },
  // Splash: só o símbolo, fundo transparente; a cor de fundo vem do app.json.
  { arquivo: 'splash-icon.png', svg: montar(simbolo), lado: 1024 },
  // Favicon (a web não é suportada, mas o app.json o referencia).
  { arquivo: 'favicon.png', svg: montar(fundo + simbolo), lado: 48, opaco: true },
];

for (const saida of saidas) {
  let imagem = sharp(saida.svg, { density: 72 }).resize(saida.lado, saida.lado);
  // O fundo já cobre tudo; tirar o canal alfa garante um PNG sem transparência.
  if (saida.opaco) imagem = imagem.removeAlpha();
  await imagem.png({ compressionLevel: 9 }).toFile(join(destino, saida.arquivo));
  console.log(`assets/images/${saida.arquivo} (${saida.lado}×${saida.lado})`);
}
