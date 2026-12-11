// Monta a extensão em extensao/pronta/, a pasta que se carrega no Chrome
// (chrome://extensions → Modo do desenvolvedor → Carregar sem compactação).
// Com --zip, também gera dist/lupa-web-extensao-<versão>.zip, para distribuir.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { zipar } from './zip.js';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const fonte = `${raiz}extensao/`;
const saida = `${fonte}pronta/`;
const comum = { bundle: true, platform: 'browser', target: 'chrome120', absWorkingDir: raiz, outdir: saida, logLevel: 'warning', legalComments: 'none', minify: true };

fs.rmSync(saida, { recursive: true, force: true });
fs.mkdirSync(saida, { recursive: true });

// service worker e painel aceitam módulos; o content script não
await build({ ...comum, format: 'esm', entryPoints: { fundo: 'extensao/fundo.js', painel: 'extensao/painel.js', fora: 'extensao/fora.js', validador: 'extensao/validador.js', opcoes: 'extensao/opcoes.js' } });
await build({ ...comum, format: 'iife', entryPoints: { pagina: 'extensao/pagina.js', axe: 'extensao/axe.js' } });

const { version } = JSON.parse(fs.readFileSync(`${raiz}package.json`, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(`${fonte}manifest.json`, 'utf8'));
manifest.version = version;
fs.writeFileSync(`${saida}manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
for (const f of ['painel.html', 'fora.html', 'validador.html', 'opcoes.html']) fs.copyFileSync(`${fonte}${f}`, `${saida}${f}`);

fs.mkdirSync(`${saida}icones`, { recursive: true });
for (const f of fs.readdirSync(`${fonte}icones`).filter((x) => x.endsWith('.png'))) fs.copyFileSync(`${fonte}icones/${f}`, `${saida}icones/${f}`);

console.log(`Extensão ${version} montada em ${saida}`);

if (process.argv.includes('--zip')) {
  const zip = `${raiz}dist/lupa-web-extensao-${version}.zip`;
  zipar(saida, zip);
  console.log(`Pacote: ${zip}`);
}
