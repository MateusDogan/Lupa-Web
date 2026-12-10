#!/usr/bin/env node
// Auditoria de um site: Lighthouse (celular e desktop), HTML e links. Grava um resumo curto.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const AJUDA = `qa-site: auditoria de qualidade de um site

Uso:
  qa-site <endereço> [outras páginas...] [opções]
  qa-site                      (lê as páginas do qa.config.json)

Opções:
  --config <arquivo>   arquivo de configuração (padrão: qa.config.json, se existir)
  --saida <pasta>      onde gravar os relatórios (padrão: ./relatorios)
  -h, --help           mostra esta ajuda
  -v, --version        mostra a versão

Faz, para cada página: Lighthouse no celular e no desktop, validação do HTML
e, no fim, a conferência dos links. O resumo fica em <saida>/<site>/resumo.md.

Precisa do Google Chrome (ou Chromium). Se ele estiver num lugar fora do comum,
indique o caminho na variável CHROME_PATH.`;

function sair(msg) { console.error(`Erro: ${msg}`); process.exit(1); }

// ---- argumentos e configuração ----
const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) { console.log(AJUDA); process.exit(0); }
if (args.includes('-v') || args.includes('--version')) { console.log(require('./package.json').version); process.exit(0); }

const opcoes = {};
const urls = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--config' || a === '--saida') {
    if (!args[i + 1]) sair(`${a} precisa de um valor`);
    opcoes[a.slice(2)] = args[++i];
  } else if (a.startsWith('-')) sair(`opção desconhecida: ${a} (veja qa-site --help)`);
  else urls.push(a);
}

const arquivoConfig = opcoes.config || (fs.existsSync('qa.config.json') ? 'qa.config.json' : null);
let config = {};
if (arquivoConfig) {
  if (!fs.existsSync(arquivoConfig)) sair(`arquivo de configuração não encontrado: ${arquivoConfig}`);
  try { config = JSON.parse(fs.readFileSync(arquivoConfig, 'utf8')); }
  catch (e) { sair(`${arquivoConfig} não é um JSON válido: ${e.message}`); }
}
const paginas = urls.length ? urls : (config.paginas || []);
const aparelhos = config.aparelhos || ['mobile', 'desktop'];
const recusamRobos = config.recusamRobos || ['linkedin.com', 'instagram.com'];
const saida = path.resolve(opcoes.saida || config.saida || 'relatorios');

if (!paginas.length) { console.log(AJUDA); process.exit(1); }
for (const u of paginas) {
  if (!/^https?:\/\//.test(u)) sair(`endereço inválido: ${u} (comece com http:// ou https://)`);
  try { new URL(u); } catch { sair(`endereço inválido: ${u}`); }
}
for (const a of aparelhos) if (!['mobile', 'desktop'].includes(a)) sair(`aparelho inválido em "aparelhos": ${a} (use mobile ou desktop)`);

// ---- Chrome ----
let temChrome = true;
try {
  const { Launcher } = require('chrome-launcher');
  if (!process.env.CHROME_PATH && !Launcher.getInstallations().length) temChrome = false;
} catch { temChrome = false; }
if (!temChrome) console.warn('Aviso: Chrome não encontrado. Instale o Google Chrome ou indique o caminho em CHROME_PATH. O Lighthouse será pulado.');

const pasta = path.join(saida, new URL(paginas[0]).host.replace(/[^\w.-]/g, '_'));
fs.mkdirSync(pasta, { recursive: true });
const cli = require.resolve('lighthouse/cli/index.js');
const linhas = [`# Auditoria ${new Date().toLocaleString('pt-BR')}`];
const diz = (s) => linhas.push(s);

function lighthouse(url, modo, n) {
  const base = path.join(pasta, `p${n}-${modo}`);
  fs.rmSync(`${base}.report.json`, { force: true });
  const a = [cli, url, '--output=json', '--output=html', `--output-path=${base}`,
    '--chrome-flags=--headless=new', '--quiet', '--locale=pt-BR'];
  if (modo === 'desktop') a.push('--preset=desktop');
  process.stdout.write(`  Lighthouse ${modo}...\n`);
  const r = spawnSync(process.execPath, a, { encoding: 'utf8', timeout: 180000 });
  // no Windows o Lighthouse pode falhar ao apagar a pasta temporária depois de já ter gravado
  if (!fs.existsSync(`${base}.report.json`)) {
    const motivo = r.error?.code === 'ETIMEDOUT' ? 'passou de 3 minutos'
      : (r.stderr || '').trim().split('\n').filter(Boolean).pop() || 'motivo desconhecido';
    diz(`\n### ${modo}\n- Lighthouse não gerou relatório: ${motivo}`);
    return;
  }
  const rel = JSON.parse(fs.readFileSync(`${base}.report.json`, 'utf8'));
  if (rel.runtimeError) diz(`\n### ${modo}\n- aviso do Lighthouse: ${rel.runtimeError.message}`);
  else diz(`\n### ${modo}`);
  diz(Object.values(rel.categories).map((c) => `${c.title} ${c.score === null ? '-' : Math.round(c.score * 100)}`).join(' | '));
  for (const c of Object.values(rel.categories)) {
    for (const ref of c.auditRefs) {
      const au = rel.audits[ref.id];
      if (au.score === null || au.score >= 0.9 || ref.group === 'hidden') continue;
      const alvos = (Array.isArray(au.details?.items) ? au.details.items : []).map((i) => i.node?.selector).filter(Boolean).slice(0, 3);
      diz(`- [${c.id}] ${au.title}${au.displayValue ? ` (${au.displayValue})` : ''}${alvos.length ? `: ${alvos.join(' ; ')}` : ''}`);
    }
  }
}

(async () => {
  const { HtmlValidate } = require('html-validate');
  const { LinkChecker } = await import('linkinator');
  const validador = new HtmlValidate({ extends: ['html-validate:standard'] });

  for (const [i, url] of paginas.entries()) {
    console.log(`Auditando ${url}`);
    diz(`\n## ${url}`);
    let html;
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!resp.ok) { diz(`- a página respondeu ${resp.status}; auditoria pulada`); continue; }
      html = await resp.text();
    } catch (e) {
      diz(`- site fora do ar ou inacessível (${e.cause?.code || e.message}); auditoria pulada`);
      continue;
    }

    if (temChrome) for (const modo of aparelhos) lighthouse(url, modo, i + 1);
    else diz('\n- Lighthouse pulado: Chrome não encontrado');

    diz('\n### HTML');
    try {
      const msgs = (await validador.validateString(html)).results.flatMap((r) => r.messages);
      const porRegra = {};
      msgs.forEach((m) => { (porRegra[m.ruleId] ||= []).push(m); });
      if (!msgs.length) diz('sem erros');
      for (const [regra, l] of Object.entries(porRegra)) diz(`- ${regra} x${l.length}: ${l[0].message} (linha ${l[0].line})`);
    } catch (e) { diz(`- não foi possível validar: ${e.message}`); }
  }

  console.log('Conferindo links...');
  diz('\n## Links');
  try {
    const r = await new LinkChecker().check({ path: paginas, timeout: 15000 });
    // redes sociais costumam recusar robôs (999, 403, 429): não é link quebrado, confira no navegador
    const recusado = (l) => recusamRobos.some((d) => l.url.includes(d)) && [999, 403, 429].includes(l.status);
    const falhas = r.links.filter((l) => l.state === 'BROKEN');
    const quebrados = falhas.filter((l) => !recusado(l));
    diz(`${r.links.length} conferidos, ${quebrados.length} com falha`);
    falhas.filter(recusado).forEach((l) => diz(`- recusou o robô (${l.status}), conferir à mão: ${l.url}`));
    quebrados.slice(0, 20).forEach((l) => diz(`- ${l.status || '?'} ${l.url}`));
  } catch (e) { diz(`- não foi possível conferir: ${e.message}`); }

  diz('\n## Conferir à mão\n- teclado (Tab, Enter, Esc)\n- leitor de tela\n- aparência no celular de verdade');
  const texto = linhas.join('\n') + '\n';
  fs.writeFileSync(path.join(pasta, 'resumo.md'), texto);
  console.log('\n' + texto);
  console.log(`Resumo e relatórios completos em: ${pasta}`);
})().catch((e) => sair(e.message));
