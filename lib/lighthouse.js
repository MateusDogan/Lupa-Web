// Roda o Lighthouse num processo separado e devolve as notas e os problemas encontrados.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const cli = require.resolve('lighthouse/cli/index.js');

function temChrome() {
  if (process.env.CHROME_PATH) return true;
  try { return require('chrome-launcher').Launcher.getInstallations().length > 0; }
  catch { return false; }
}

// base: caminho sem extensão; o Lighthouse grava <base>.report.json e <base>.report.html
function rodar(url, modo, base) {
  const json = `${base}.report.json`;
  fs.rmSync(json, { force: true });
  const args = [cli, url, '--output=json', '--output=html', `--output-path=${base}`,
    '--chrome-flags=--headless=new', '--quiet', '--locale=pt-BR'];
  if (modo === 'desktop') args.push('--preset=desktop');
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 180000 });

  // no Windows o Lighthouse pode falhar ao apagar a pasta temporária depois de já ter gravado
  if (!fs.existsSync(json)) {
    const erro = r.error?.code === 'ETIMEDOUT' ? 'passou de 3 minutos'
      : (r.stderr || '').trim().split('\n').filter(Boolean).pop() || 'motivo desconhecido';
    return { modo, erro };
  }

  const rel = JSON.parse(fs.readFileSync(json, 'utf8'));
  const notas = Object.values(rel.categories).map((c) => ({
    id: c.id, titulo: c.title, nota: c.score === null ? null : Math.round(c.score * 100),
  }));
  const problemas = [];
  for (const c of Object.values(rel.categories)) {
    for (const ref of c.auditRefs) {
      const a = rel.audits[ref.id];
      if (a.score === null || a.score >= 0.9 || ref.group === 'hidden') continue;
      const itens = Array.isArray(a.details?.items) ? a.details.items : [];
      problemas.push({
        categoria: c.id,
        id: a.id,
        titulo: a.title,
        valor: a.displayValue || null,
        alvos: itens.map((i) => i.node?.selector).filter(Boolean).slice(0, 3),
      });
    }
  }
  return { modo, aviso: rel.runtimeError?.message || null, notas, problemas };
}

module.exports = { rodar, temChrome };
