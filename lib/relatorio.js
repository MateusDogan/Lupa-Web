// Transforma o resultado da auditoria no resumo em Markdown.
import { visao, CATEGORIAS, cor } from './visao.js';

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
  if (l.erro) return [...s, `- ${l.proprio ? 'não foi possível medir' : 'Lighthouse não gerou relatório'}: ${l.erro}`];
  const ex = l.execucoes;
  const varias = ex && ex.ok > 1;
  if (varias) s.push(`${ex.calculo === 'media' ? 'Média' : 'Mediana'} de ${ex.ok} execuções${ex.ok < ex.total ? ` (${ex.total - ex.ok} falharam)` : ''}`);
  if (l.aviso) s.push(`- aviso do Lighthouse: ${l.aviso}`);
  if (l.observacao) s.push(`- ℹ️ ${l.observacao}`);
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

const linha = (i) => `- ${ICONE[i.nivel]} ${i.texto}`;
const secao = (titulo, itens) => (itens?.length ? [`\n### ${titulo}`, ...itens.map(linha)] : []);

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

// título e linhas sobre como a auditoria rodou
function cabecalho(r) {
  const s = [`# Auditoria ${new Date(r.data).toLocaleString('pt-BR')}`];
  const info = [];
  if (r.descoberta) info.push(`${r.paginas.length} página(s) encontradas pelo ${r.descoberta.origem === 'sitemap' ? 'sitemap' : 'caminho dos links internos'}${r.descoberta.total > r.paginas.length ? ` (de ${r.descoberta.total}; aumente "limitePaginas" para ver mais)` : ''}`);
  if (r.chrome?.versao) info.push(`Chrome ${r.chrome.versao}`);
  if (r.chrome?.erro) info.push(`Medições no Chrome puladas: ${r.chrome.erro}`);
  if (info.length) s.push('', ...info.map((x) => `- ${x}`));
  return s;
}

function markdown(r) {
  const s = cabecalho(r);

  for (const p of r.paginas) {
    s.push(`\n## ${p.url}`);
    if (p.erro) { s.push(`- ${p.erro}; auditoria pulada`); continue; }
    for (const l of p.lighthouse) s.push(...lighthouse(l));
    if (!p.lighthouse.length && p.arquivos?.estimativa) s.push(...estimativa(p.arquivos.estimativa));
    s.push(...html(p.html));
    s.push(...secao('SEO e redes sociais', p.seo));
    s.push(...secao('Segurança', p.seguranca));
    s.push(...secao('Melhores práticas no navegador', p.praticas));
    s.push(...secao('Conteúdo', p.conteudo));
    if (p.acessibilidade?.erro) s.push('\n### Acessibilidade (axe-core)', `- não foi possível conferir: ${p.acessibilidade.erro}`);
    else if (p.acessibilidade) {
      s.push(`\n### Acessibilidade (axe-core): ${p.acessibilidade.nota ?? '-'}`, `${p.acessibilidade.aprovadas} regras aprovadas, ${p.acessibilidade.reprovadas} reprovadas`);
      s.push(...p.acessibilidade.problemas.map((x) => `- ${ICONE[x.nivel]} ${x.texto}`));
    }
    s.push(...secao('Arquivos', p.arquivos?.itens));
  }
  s.push(...links(r.links));

  const doLighthouse = [...new Set(r.paginas.flatMap((p) => p.lighthouse.flatMap((l) => l.conferirAMao || [])))];
  if (doLighthouse.length) s.push('\n## O Lighthouse pede para conferir à mão', ...doLighthouse.map((x) => `- ${A_MAO[x] || x}`));
  return s.join('\n') + '\n';
}

// ---------- resumo compacto (padrão) ----------
// Como o Lighthouse: as quatro notas e, embaixo, só as categorias que têm algo a corrigir.
// O que fica de fora continua no resultado.json e com "detalhado": true.

function tabelaDeNotas(notas) {
  const s = ['', `| | ${CATEGORIAS.map((c) => c.titulo).join(' | ')} |`, `|---|${CATEGORIAS.map(() => ':-:').join('|')}|`];
  for (const n of notas) {
    s.push(`| ${n.rotulo} | ${CATEGORIAS.map((c) => (n.notas[c.id] === null || n.notas[c.id] === undefined ? '—' : `${cor(n.notas[c.id])} ${n.notas[c.id]}`)).join(' | ')} |`);
  }
  return s;
}

const itemMd = (x) => `- ${x.icone} ${x.texto}`;

function markdownCompacto(r) {
  const v = visao(r);
  const s = [`# Auditoria ${new Date(v.data).toLocaleString('pt-BR')}`];
  if (v.infos.length) s.push('', ...v.infos.map((x) => `- ${x}`));

  for (const p of v.paginas) {
    s.push(`\n## ${p.url}`);
    if (p.erro) { s.push(`- ❌ ${p.erro}; auditoria pulada`); continue; }
    if (p.notas.length) s.push(...tabelaDeNotas(p.notas));
    if (p.avisos.length) s.push('', ...p.avisos.map((x) => `- ℹ️ ${x}`));
    for (const c of p.categorias) {
      s.push(`\n### ${c.nota === null || c.nota === undefined ? '' : `${cor(c.nota)} `}${c.titulo}`, ...c.problemas.map(itemMd));
    }
    if (p.semProblemas.length) s.push(`\n✅ Sem problemas: ${p.semProblemas.join(', ')}`);
  }

  if (v.site.categorias.length || v.site.hospedagem.length) {
    s.push('\n## Todo o site');
    for (const c of v.site.categorias) s.push(`\n### ${c.titulo}`, ...c.problemas.map(itemMd));
    if (v.site.hospedagem.length) {
      s.push('\n### Limitações da hospedagem', 'O site não consegue corrigir:', ...v.site.hospedagem.map((t) => `- ℹ️ ${t}`));
    }
  }

  const l = v.links;
  s.push('\n## Links');
  if (!l) s.push('- não conferidos');
  else if (l.erro) s.push(`- não foi possível conferir: ${l.erro}`);
  else {
    s.push(l.quebrados.length ? `${l.total} conferidos, ${l.quebrados.length} com falha` : `✅ ${l.total} conferidos, nenhum com falha`);
    l.quebrados.slice(0, 20).forEach((x) => s.push(`- ❌ ${x.status || '?'} ${x.url}${x.pagina ? ` (em ${x.pagina})` : ''}`));
    l.recusados.forEach((x) => s.push(`- ℹ️ recusou o robô (${x.status}), conferir à mão: ${x.url}`));
  }
  return s.join('\n') + '\n';
}

const gerar = (r, { detalhado = false } = {}) => (detalhado ? markdown(r) : markdownCompacto(r));

export { gerar as markdown };
