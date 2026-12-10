// Transforma o resultado da auditoria no resumo em Markdown.

const ICONE = { ok: '✅', aviso: '⚠️', erro: '❌', info: 'ℹ️' };
const COR = (p) => (p === null || p === undefined ? '⚪' : p >= 0.9 ? '🟢' : p >= 0.5 ? '🟡' : '🔴');
// Os itens manuais de acessibilidade do Lighthouse não vêm traduzidos
const A_MAO = {
  'focusable-controls': 'todos os controles recebem foco pelo teclado',
  'interactive-element-affordance': 'botões e links mostram para que servem e em que estado estão',
  'logical-tab-order': 'a ordem do Tab faz sentido',
  'visual-order-follows-dom': 'a ordem visual segue a ordem do HTML',
  'focus-traps': 'o foco não fica preso em nenhuma parte da página',
  'managed-focus': 'o foco vai para o conteúdo novo (pop-ups, menus)',
  'use-landmarks': 'a página usa header, nav, main e footer',
  'offscreen-content-hidden': 'o conteúdo escondido não é lido pelo leitor de tela',
  'custom-controls-labels': 'controles personalizados têm nome',
  'custom-controls-roles': 'controles personalizados têm papel ARIA',
};
const num = (x, casas) => x.toFixed(casas).replace('.', ',');

function formatarMetrica(m) {
  if (m.id === 'cumulative-layout-shift') return num(m.valor, 3);
  return m.valor >= 1000 ? `${num(m.valor / 1000, 1)} s` : `${Math.round(m.valor)} ms`;
}

function lighthouse(l) {
  const s = [`\n### ${l.modo}`];
  if (l.erro) return [...s, `- Lighthouse não gerou relatório: ${l.erro}`];
  const ex = l.execucoes;
  const varias = ex && ex.ok > 1;
  if (varias) s.push(`${ex.calculo === 'media' ? 'Média' : 'Mediana'} de ${ex.ok} execuções${ex.ok < ex.total ? ` (${ex.total - ex.ok} falharam)` : ''}`);
  if (l.aviso) s.push(`- aviso do Lighthouse: ${l.aviso}`);
  // as notas de cada execução aparecem entre parênteses quando variam
  const valor = (n) => {
    if (n.nota === null) return '-';
    return varias && new Set(n.valores).size > 1 ? `${n.nota} (${n.valores.join(', ')})` : `${n.nota}`;
  };
  s.push(l.notas.map((n) => `${n.titulo} ${valor(n)}`).join(' | '));
  if (l.metricas?.length) s.push(`\n${l.metricas.map((m) => `${COR(m.pontuacao)} ${m.sigla} ${formatarMetrica(m)}`).join(' · ')}\n`);
  for (const p of l.problemas) {
    s.push(`- [${p.categoria}] ${p.titulo}${p.valor ? ` (${p.valor})` : ''}${p.alvos.length ? `: ${p.alvos.join(' ; ')}` : ''}`);
  }
  return s;
}

function html(h) {
  const s = ['\n### HTML'];
  if (h.erro) return [...s, `- não foi possível validar: ${h.erro}`];
  if (!h.regras.length) return [...s, 'sem erros'];
  return [...s, ...h.regras.map((r) => `- ${r.regra} x${r.quantidade}: ${r.mensagem} (linha ${r.linha})`)];
}

const secao = (titulo, itens) => (itens?.length ? [`\n### ${titulo}`, ...itens.map((i) => `- ${ICONE[i.nivel]} ${i.texto}`)] : []);

function estimativa(e) {
  return ['\n### Estimativa de desempenho (sem Chrome)',
    `${COR(e.nota / 100)} ${e.nota} de 100${e.motivos.length ? `: ${e.motivos.join(', ')}` : ''}`,
    '- é só uma estimativa a partir dos arquivos, não a nota do Lighthouse'];
}

function links(l) {
  const s = ['\n## Links'];
  if (l.erro) return [...s, `- não foi possível conferir: ${l.erro}`];
  s.push(`${l.total} conferidos, ${l.quebrados.length} com falha`);
  l.recusados.forEach((x) => s.push(`- recusou o robô (${x.status}), conferir à mão: ${x.url}`));
  l.quebrados.slice(0, 20).forEach((x) => s.push(`- ${x.status || '?'} ${x.url}${x.pagina ? ` (em ${x.pagina})` : ''}`));
  return s;
}

function markdown(r) {
  const s = [`# Auditoria ${new Date(r.data).toLocaleString('pt-BR')}`];
  const info = [];
  if (r.descoberta) info.push(`${r.paginas.length} página(s) encontradas pelo ${r.descoberta.origem === 'sitemap' ? 'sitemap' : 'caminho dos links internos'}${r.descoberta.total > r.paginas.length ? ` (de ${r.descoberta.total}; aumente "limitePaginas" para ver mais)` : ''}`);
  if (r.chrome?.versao) info.push(`Chrome ${r.chrome.versao}`);
  if (r.chrome?.erro) info.push(`Lighthouse pulado: ${r.chrome.erro}`);
  if (info.length) s.push('', ...info.map((x) => `- ${x}`));

  for (const p of r.paginas) {
    s.push(`\n## ${p.url}`);
    if (p.erro) { s.push(`- ${p.erro}; auditoria pulada`); continue; }
    for (const l of p.lighthouse) s.push(...lighthouse(l));
    if (!p.lighthouse.length && p.arquivos?.estimativa) s.push(...estimativa(p.arquivos.estimativa));
    s.push(...html(p.html));
    s.push(...secao('SEO e redes sociais', p.seo));
    s.push(...secao('Segurança', p.seguranca));
    s.push(...secao('Conteúdo', p.conteudo));
    s.push(...secao('Arquivos', p.arquivos?.itens));
  }
  s.push(...links(r.links));

  const aMao = ['teclado (Tab, Enter, Esc)', 'leitor de tela', 'aparência no celular de verdade'];
  const doLighthouse = [...new Set(r.paginas.flatMap((p) => p.lighthouse.flatMap((l) => l.conferirAMao || [])))];
  s.push('\n## Conferir à mão', ...aMao.map((x) => `- ${x}`));
  if (doLighthouse.length) s.push('\nO Lighthouse também pede para conferir à mão:', ...doLighthouse.map((x) => `- ${A_MAO[x] || x}`));
  return s.join('\n') + '\n';
}

// ---------- resumo compacto (padrão) ----------
// Mostra só o que pede ação. O que fica de fora continua no resultado.json e com "detalhado": true.

const EXPLICACAO = {
  'first-contentful-paint': 'demora para aparecer qualquer coisa na tela',
  'largest-contentful-paint': 'demora para aparecer o conteúdo principal',
  'total-blocking-time': 'a página fica travada, sem responder ao toque, enquanto carrega',
  'cumulative-layout-shift': 'o conteúdo pula de lugar enquanto carrega',
  'speed-index': 'a tela demora para ficar completa',
};
const SEM_INTERESSE = ['agentic-browsing'];

function notasCompactas(l) {
  const varias = l.execucoes?.ok > 1;
  return l.notas.filter((n) => !SEM_INTERESSE.includes(n.id)).map((n) => {
    if (n.nota === null) return `${n.titulo} -`;
    const v = n.valores || [];
    // as notas de cada execução só aparecem quando variam muito (vale desconfiar)
    const instavel = varias && v.length > 1 && Math.max(...v) - Math.min(...v) > 5;
    return `${n.titulo} ${n.nota}${instavel ? ` (variou: ${v.join(', ')})` : ''}`;
  }).join(' | ');
}

function lighthouseCompacto(l, soNotas, cacheDaHospedagem) {
  const s = [`\n### ${l.modo}`];
  if (l.erro) return [...s, `- ❌ Lighthouse não gerou relatório: ${l.erro}`];
  if (l.aviso) s.push(`- aviso do Lighthouse: ${l.aviso}`);
  s.push(notasCompactas(l));
  if (soNotas) return s;
  for (const m of (l.metricas || []).filter((x) => x.pontuacao !== null && x.pontuacao < 0.9)) {
    s.push(`- ${COR(m.pontuacao)} ${m.sigla} ${formatarMetrica(m)}: ${EXPLICACAO[m.id] || m.descricao}`);
  }
  // só problemas com economia estimada (os outros são diagnósticos sem ação clara)
  // o cache curto imposto pela hospedagem já aparece em "Site"
  // e as métricas, que já aparecem explicadas acima
  for (const p of l.problemas.filter((x) => x.valor && !EXPLICACAO[x.id] && !(cacheDaHospedagem && x.id === 'cache-insight'))) {
    s.push(`- ${p.titulo} (${p.valor})${p.alvos.length ? `: ${p.alvos.join(' ; ')}` : ''}`);
  }
  return s;
}

// desktop vira só a linha de notas quando não é pior que o celular
function desktopSoNotas(p) {
  const mob = p.lighthouse.find((l) => l.modo === 'mobile' && !l.erro);
  const desk = p.lighthouse.find((l) => l.modo === 'desktop' && !l.erro);
  if (!mob || !desk) return false;
  return desk.notas.every((n) => (n.nota ?? 0) >= (mob.notas.find((x) => x.id === n.id)?.nota ?? 0));
}

const problemas = (itens) => (itens || []).filter((i) => i.nivel === 'aviso' || i.nivel === 'erro');

function markdownCompacto(r) {
  const s = [`# Auditoria ${new Date(r.data).toLocaleString('pt-BR')}`];
  const info = [];
  if (r.descoberta) info.push(`${r.paginas.length} página(s) encontradas pelo ${r.descoberta.origem === 'sitemap' ? 'sitemap' : 'caminho dos links internos'}${r.descoberta.total > r.paginas.length ? ` (de ${r.descoberta.total}; aumente "limitePaginas" para ver mais)` : ''}`);
  if (r.chrome?.versao) info.push(`Chrome ${r.chrome.versao}`);
  if (r.chrome?.erro) info.push(`Lighthouse pulado: ${r.chrome.erro}`);
  if (info.length) s.push('', ...info.map((x) => `- ${x}`));

  const SECOES = [['seo', 'SEO e redes sociais'], ['seguranca', 'Segurança'], ['conteudo', 'Conteúdo']];
  const doSite = new Map(); // texto → item, para mostrar uma vez só
  const hospedagem = new Set();
  const separar = (itens) => (itens || []).filter((i) => {
    if (i.marca === 'hospedagem') { hospedagem.add(i.texto); return false; }
    if (i.marca === 'site') { doSite.set(i.texto, i); return false; }
    return true;
  });

  for (const p of r.paginas) {
    s.push(`\n## ${p.url}`);
    if (p.erro) { s.push(`- ❌ ${p.erro}; auditoria pulada`); continue; }
    const soNotas = desktopSoNotas(p);
    const cacheDaHospedagem = (p.arquivos?.itens || []).some((i) => i.marca === 'hospedagem' && /cache/.test(i.texto));
    for (const l of p.lighthouse) s.push(...lighthouseCompacto(l, l.modo === 'desktop' && soNotas, cacheDaHospedagem));
    if (!p.lighthouse.length && p.arquivos?.estimativa) s.push(...estimativa(p.arquivos.estimativa));

    const semProblema = [];
    if (p.html?.erro) s.push('\n### HTML', `- não foi possível validar: ${p.html.erro}`);
    else if (p.html?.regras.length) s.push(...html(p.html));
    else semProblema.push('HTML');
    for (const [chave, titulo] of [...SECOES, ['arquivos', 'Arquivos']]) {
      const itens = separar(chave === 'arquivos' ? p.arquivos?.itens : p[chave]);
      const ruins = problemas(itens);
      if (ruins.length) s.push(`\n### ${titulo}`, ...ruins.map((i) => `- ${ICONE[i.nivel]} ${i.texto}`));
      else if (itens.length) semProblema.push(titulo);
    }
    if (semProblema.length) s.push(`\n✅ Sem problemas: ${semProblema.join(', ')}`);
  }

  const doSiteRuins = problemas([...doSite.values()]);
  if (doSiteRuins.length || hospedagem.size) {
    s.push('\n## Site');
    doSiteRuins.forEach((i) => s.push(`- ${ICONE[i.nivel]} ${i.texto}`));
    if (hospedagem.size) s.push('- ℹ️ Limitações da hospedagem, que o site não consegue corrigir:', ...[...hospedagem].map((t) => `  - ${t.replace(/ \(ex\.:.*\)$/, '')}`));
  }

  s.push(...links(r.links));
  s.push('\n## Conferir à mão', '- teclado (Tab, Enter, Esc)', '- leitor de tela', '- aparência no celular de verdade');
  return s.join('\n') + '\n';
}

module.exports = { markdown: (r, { detalhado = false } = {}) => (detalhado ? markdown(r) : markdownCompacto(r)) };
