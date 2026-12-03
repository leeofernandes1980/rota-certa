// Comprime PNGs para o README sem perda visível. Uso:
//   npm run imagens:comprimir                      (todos os PNG de docs/imagens/)
//   node scripts/comprimir-png.mjs <arq.png> ...   (só os arquivos indicados)
// O capturar-tela.ps1 chama este script depois de cada print.
//
// Reduz a imagem a uma paleta de até 256 cores com a libimagequant (a mesma biblioteca do
// pngquant), embutida no sharp, que já é devDependency. Prints de tela têm poucas cores e
// áreas lisas, então a diferença não aparece; o mapa, com mais detalhes, é o que mais pesa
// (~1 MB → ~300 KB). Se a versão comprimida não ficar menor, o arquivo fica como estava.
// PNG que já usa paleta é pulado: requantizar de novo acumularia perda a cada passada.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');

// Qualidade mínima aceitável da libimagequant (0–100). Com 90, a diferença não aparece
// lado a lado em tamanho real, inclusive no mapa.
const QUALIDADE = 90;

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

async function arquivosPadrao() {
  const pasta = join(raiz, 'docs', 'imagens');
  const nomes = await readdir(pasta);
  return nomes.filter((nome) => nome.toLowerCase().endsWith('.png')).map((nome) => join(pasta, nome));
}

const arquivos = process.argv.length > 2 ? process.argv.slice(2) : await arquivosPadrao();

for (const arquivo of arquivos) {
  const original = await readFile(arquivo);
  const caminho = relative(raiz, arquivo);
  const nome = caminho.startsWith('..') ? arquivo : caminho;
  if ((await sharp(original).metadata()).isPalette) {
    console.log(`${nome}: ${kb(original.length)} (já estava comprimido)`);
    continue;
  }
  const comprimido = await sharp(original)
    .png({ palette: true, quality: QUALIDADE, effort: 10, compressionLevel: 9 })
    .toBuffer();
  if (comprimido.length < original.length) {
    await writeFile(arquivo, comprimido);
    console.log(`${nome}: ${kb(original.length)} → ${kb(comprimido.length)}`);
  } else {
    console.log(`${nome}: ${kb(original.length)} (a compressão não reduziu; mantido)`);
  }
}
