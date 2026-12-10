// Roda o Lighthouse num processo separado e devolve notas, métricas e problemas.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(import.meta.resolve('lighthouse/cli/index.js'));

const METRICAS = [
  ['first-contentful-paint', 'FCP', 'primeiro conteúdo na tela'],
  ['largest-contentful-paint', 'LCP', 'maior conteúdo na tela'],
  ['total-blocking-time', 'TBT', 'tempo com a página travada'],
  ['cumulative-layout-shift', 'CLS', 'quanto o layout pula'],
  ['speed-index', 'SI', 'velocidade com que a tela se completa'],
];

function executar(args, env) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, args, { env });
    let stderr = '';
    p.stderr.on('data', (d) => { stderr += d; });
    p.stdout.resume();
    const limite = setTimeout(() => { p.kill(); resolve({ stderr, tempoEsgotado: true }); }, 180000);
    p.on('close', () => { clearTimeout(limite); resolve({ stderr }); });
    p.on('error', (e) => { clearTimeout(limite); resolve({ stderr: e.message }); });
  });
}

// base: caminho sem extensão; o Lighthouse grava <base>.report.json e <base>.report.html
async function rodar(url, modo, base, chrome) {
  const json = `${base}.report.json`;
  fs.rmSync(json, { force: true });
  const args = [cli, url, '--output=json', '--output=html', `--output-path=${base}`,
    '--chrome-flags=--headless=new', '--quiet', '--locale=pt-BR'];
  if (modo === 'desktop') args.push('--preset=desktop');
  const r = await executar(args, { ...process.env, CHROME_PATH: chrome });

  // no Windows o Lighthouse pode falhar ao apagar a pasta temporária depois de já ter gravado
  if (!fs.existsSync(json)) {
    const erro = r.tempoEsgotado ? 'passou de 3 minutos'
      : r.stderr.trim().split('\n').filter(Boolean).pop() || 'motivo desconhecido';
    return { modo, erro };
  }

  const rel = JSON.parse(fs.readFileSync(json, 'utf8'));
  const notas = Object.values(rel.categories).map((c) => ({
    id: c.id, titulo: c.title, nota: c.score === null ? null : Math.round(c.score * 100),
  }));
  const metricas = METRICAS.filter(([id]) => rel.audits[id]?.numericValue !== undefined).map(([id, sigla, descricao]) => ({
    id, sigla, descricao, valor: rel.audits[id].numericValue, pontuacao: rel.audits[id].score,
  }));
  const problemas = [];
  const conferirAMao = [];
  for (const c of Object.values(rel.categories)) {
    for (const ref of c.auditRefs) {
      const a = rel.audits[ref.id];
      if (c.id === 'accessibility' && a.scoreDisplayMode === 'manual') conferirAMao.push(a.id);
      if (a.score === null || a.score >= 0.9 || ref.group === 'hidden') continue;
      const itens = Array.isArray(a.details?.items) ? a.details.items : [];
      problemas.push({
        categoria: c.id, id: a.id, titulo: a.title, valor: a.displayValue || null,
        alvos: itens.map((i) => i.node?.selector).filter(Boolean).slice(0, 3),
      });
    }
  }
  return {
    modo, aviso: rel.runtimeError?.message || null, versaoChrome: rel.environment?.hostUserAgent?.match(/Chrome\/(\d+)/)?.[1] || null,
    notas, metricas, problemas, conferirAMao,
  };
}

function combinar(valores, calculo) {
  if (calculo === 'media') return valores.reduce((a, b) => a + b, 0) / valores.length;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Roda o Lighthouse n vezes e combina notas e métricas (mediana ou média).
// Os problemas e os relatórios completos vêm da execução mais próxima da nota de desempenho combinada,
// gravados em <base>.report.*; os das outras execuções são apagados.
async function rodarVarias(url, modo, base, { execucoes: n, calculo, chrome }, aoRodar = () => {}) {
  const execs = [];
  for (let k = 1; k <= n; k++) {
    aoRodar(k);
    const b = n === 1 ? base : `${base}-${k}`;
    execs.push({ ...(await rodar(url, modo, b, chrome)), base: b });
  }
  const ok = execs.filter((e) => !e.erro);
  if (!ok.length) return { modo, erro: execs[execs.length - 1].erro };

  const notas = ok[0].notas.map((c) => {
    const valores = ok.map((e) => e.notas.find((x) => x.id === c.id)?.nota).filter((x) => x !== null && x !== undefined);
    return { id: c.id, titulo: c.titulo, nota: valores.length ? Math.round(combinar(valores, calculo)) : null, valores };
  });
  const metricas = ok[0].metricas.map((m) => {
    const daMetrica = ok.map((e) => e.metricas.find((x) => x.id === m.id)).filter(Boolean);
    const pontos = daMetrica.map((x) => x.pontuacao).filter((x) => x !== null);
    return {
      id: m.id, sigla: m.sigla, descricao: m.descricao,
      valor: combinar(daMetrica.map((x) => x.valor), calculo),
      pontuacao: pontos.length ? combinar(pontos, calculo) : null,
    };
  });

  const desemp = notas.find((c) => c.id === 'performance');
  const doDesemp = (e) => e.notas.find((x) => x.id === 'performance')?.nota ?? 0;
  const escolhida = !desemp || desemp.nota === null ? ok[0]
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
    versaoChrome: escolhida.versaoChrome,
    notas,
    metricas,
    problemas: escolhida.problemas,
    conferirAMao: escolhida.conferirAMao,
  };
}

export { rodarVarias };
