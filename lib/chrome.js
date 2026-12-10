// Encontra o Chrome instalado que o Lighthouse vai usar (ou o indicado em CHROME_PATH).
const fs = require('node:fs');

// Devolve { caminho } ou { erro }.
function encontrar() {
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

module.exports = { encontrar };
