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

function combinar(valores, calculo) {
  if (calculo === 'media') return Math.round(valores.reduce((a, b) => a + b, 0) / valores.length);
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
}

// Roda o Lighthouse n vezes e combina as notas (mediana ou média).
// Os problemas e os relatórios completos vêm da execução mais próxima da nota de desempenho combinada,
// gravados em <base>.report.*; os das outras execuções são apagados.
function rodarVarias(url, modo, base, n, calculo, aoRodar = () => {}) {
  const execs = [];
  for (let k = 1; k <= n; k++) {
    aoRodar(k);
    execs.push({ ...rodar(url, modo, n === 1 ? base : `${base}-${k}`), base: n === 1 ? base : `${base}-${k}` });
  }
  const ok = execs.filter((e) => !e.erro);
  if (!ok.length) return { modo, erro: execs[execs.length - 1].erro };

  const notas = ok[0].notas.map((c) => {
    const valores = ok.map((e) => e.notas.find((x) => x.id === c.id)?.nota).filter((x) => x !== null && x !== undefined);
    return { id: c.id, titulo: c.titulo, nota: valores.length ? combinar(valores, calculo) : null, valores };
  });

  const desemp = notas.find((c) => c.id === 'performance');
  const doDesemp = (e) => e.notas.find((x) => x.id === 'performance')?.nota ?? 0;
  const escolhida = desemp?.nota === null || !desemp ? ok[0]
    : ok.reduce((m, e) => (Math.abs(doDesemp(e) - desemp.nota) < Math.abs(doDesemp(m) - desemp.nota) ? e : m));

  if (n > 1) {
    for (const ext of ['json', 'html']) {
      const destino = `${base}.report.${ext}`;
      fs.rmSync(destino, { force: true });
      if (fs.existsSync(`${escolhida.base}.report.${ext}`)) fs.renameSync(`${escolhida.base}.report.${ext}`, destino);
      for (const e of execs) fs.rmSync(`${e.base}.report.${ext}`, { force: true });
    }
  }

  return {
    modo,
    execucoes: { total: n, ok: ok.length, calculo },
    aviso: escolhida.aviso,
    notas,
    problemas: escolhida.problemas,
  };
}

module.exports = { rodar, rodarVarias, temChrome };
