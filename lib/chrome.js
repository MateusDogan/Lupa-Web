// Encontra o Chrome que o Lighthouse vai usar: o do sistema ou uma versão fixa do Chrome for Testing.
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

// Versão fixa usada com "chrome": "fixo". Troque aqui para atualizar (e rode qa-site --instalar-chrome).
const VERSAO_FIXA = '159.0.8154.59';
const PASTA = path.join(os.homedir(), '.qa-site', 'chrome');

function chromeFixo() {
  const b = require('@puppeteer/browsers');
  const platform = b.detectBrowserPlatform();
  if (!platform) return { erro: 'sistema operacional sem Chrome for Testing' };
  const caminho = b.computeExecutablePath({ browser: b.Browser.CHROME, buildId: VERSAO_FIXA, cacheDir: PASTA, platform });
  return fs.existsSync(caminho) ? { caminho } : { erro: `Chrome ${VERSAO_FIXA} não instalado; rode: qa-site --instalar-chrome` };
}

function chromeDoSistema() {
  if (process.env.CHROME_PATH) {
    return fs.existsSync(process.env.CHROME_PATH) ? { caminho: process.env.CHROME_PATH }
      : { erro: `CHROME_PATH aponta para um arquivo que não existe: ${process.env.CHROME_PATH}` };
  }
  try {
    const [caminho] = require('chrome-launcher').Launcher.getInstallations();
    if (caminho) return { caminho };
  } catch { /* sem chrome-launcher ou sem Chrome */ }
  return { erro: 'Chrome não encontrado; instale o Google Chrome ou indique o caminho em CHROME_PATH' };
}

// modo: "sistema" ou "fixo". Devolve { caminho, versao? } ou { erro }.
function encontrar(modo) {
  return modo === 'fixo' ? { ...chromeFixo(), versao: VERSAO_FIXA } : chromeDoSistema();
}

async function instalar() {
  const b = require('@puppeteer/browsers');
  const platform = b.detectBrowserPlatform();
  if (!platform) throw new Error('sistema operacional sem Chrome for Testing');
  console.log(`Baixando o Chrome for Testing ${VERSAO_FIXA} para ${PASTA} (cerca de 150 MB)...`);
  let ultimo = -1;
  const r = await b.install({
    browser: b.Browser.CHROME, buildId: VERSAO_FIXA, cacheDir: PASTA, platform,
    downloadProgressCallback: (feito, total) => {
      const p = Math.floor((feito / total) * 10) * 10;
      if (p !== ultimo) { ultimo = p; process.stdout.write(`  ${p}%\n`); }
    },
  });
  console.log(`Pronto: ${r.executablePath}\nUse "chrome": "fixo" no qa.config.json.`);
}

module.exports = { encontrar, instalar, VERSAO_FIXA };
