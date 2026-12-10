// Gera os ícones PNG da extensão (16, 32, 48 e 128 px) a partir de extensao/icones/icone.svg, desenhando no Chrome.
// Só precisa rodar quando o desenho mudar; os PNGs ficam no Git.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { encontrar } from '../terminal/chrome.js';

const pasta = fileURLToPath(new URL('../extensao/icones/', import.meta.url));
const svg = fs.readFileSync(`${pasta}icone.svg`, 'utf8');
const chrome = encontrar();
if (chrome.erro) { console.error(`Erro: ${chrome.erro}`); process.exit(1); }

const navegador = await puppeteer.launch({ executablePath: chrome.caminho, headless: true });
try {
  const pagina = await navegador.newPage();
  for (const tamanho of [16, 32, 48, 128]) {
    await pagina.setViewport({ width: tamanho, height: tamanho, deviceScaleFactor: 1 });
    await pagina.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${tamanho}" height="${tamanho}" `)}</body></html>`);
    await pagina.screenshot({ path: `${pasta}icone-${tamanho}.png`, omitBackground: true, clip: { x: 0, y: 0, width: tamanho, height: tamanho } });
    console.log(`icone-${tamanho}.png`);
  }
} finally {
  await navegador.close();
}
