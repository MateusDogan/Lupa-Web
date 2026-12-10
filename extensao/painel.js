// Painel da extensão: pede a auditoria da aba e mostra o resultado como o Lighthouse:
// as quatro notas em círculos e, embaixo, só as categorias que têm algo a corrigir.
// Abre como popup (aba ativa) ou numa aba própria (painel.html?aba=<id>), para relatórios longos.
import { markdown } from '../lib/relatorio.js';
import { visao, CATEGORIAS } from '../lib/visao.js';
import { lerConfiguracoes, salvarConfiguracoes } from './configuracoes.js';

const $ = (id) => document.getElementById(id);
const idDaUrl = Number(new URLSearchParams(location.search).get('aba')) || null;
if (idDaUrl) document.body.classList.add('aba');

// ---------- montagem segura de elementos (texto nunca vira HTML) ----------
function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : String(f));
  return e;
}
// texto com os endereços clicáveis
function comLinks(texto) {
  const frag = document.createDocumentFragment();
  let ultimo = 0;
  for (const m of texto.matchAll(/https?:\/\/[^\s<]+[^\s<.,;:)]/g)) {
    frag.append(texto.slice(ultimo, m.index), el('a', { href: m[0], target: '_blank', rel: 'noopener' }, m[0]));
    ultimo = m.index + m[0].length;
  }
  frag.append(texto.slice(ultimo));
  return frag;
}

const faixa = (n) => (n === null || n === undefined ? 'vazio' : n >= 90 ? 'bom' : n >= 50 ? 'medio' : 'ruim');
const CORES = { bom: ['#0a9d58', '#0a7a45', '#e8f5ee'], medio: ['#e37400', '#b25e00', '#fdf1e2'], ruim: ['#d93025', '#b3261e', '#fce8e6'], vazio: ['#c4c9cf', '#6a737d', '#f1f3f5'] };

// círculo de nota, como no Lighthouse
function medidor(nota, titulo, tamanho) {
  const [traco, texto, fundo] = CORES[faixa(nota)];
  const r = 44;
  const volta = 2 * Math.PI * r;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ width: tamanho, height: tamanho, viewBox: '0 0 100 100', role: 'img', 'aria-label': `${titulo}: ${nota ?? 'sem nota'}` })) svg.setAttribute(k, v);
  const circ = (attrs) => { const c = document.createElementNS(ns, 'circle'); for (const [k, v] of Object.entries({ cx: 50, cy: 50, r, fill: 'none', ...attrs })) c.setAttribute(k, v); svg.append(c); };
  circ({ stroke: fundo, 'stroke-width': 7 });
  if (nota !== null && nota !== undefined) {
    circ({ stroke: traco, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-dasharray': `${(nota / 100) * volta} ${volta}`, transform: 'rotate(-90 50 50)' });
  }
  const t = document.createElementNS(ns, 'text');
  for (const [k, v] of Object.entries({ x: 50, y: 52, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: texto, 'font-size': 30, 'font-weight': 600, 'font-family': 'system-ui, sans-serif' })) t.setAttribute(k, v);
  t.textContent = nota ?? '–';
  svg.append(t);
  return el('div', { class: 'nota' }, svg, titulo);
}

// Notas e, em uma linha curta, as condições da medição. Os outros avisos só aparecem se não forem dessas condições.
function blocoDeNotas(p) {
  const tamanho = document.body.classList.contains('aba') ? 80 : 60;
  const frag = document.createDocumentFragment();
  for (const n of p.notas) {
    if (p.notas.length > 1) frag.append(el('div', { class: 'aparelho' }, n.rotulo));
    frag.append(el('div', { class: 'notas' }, CATEGORIAS.map((cat) => medidor(n.notas[cat.id], cat.titulo, tamanho))));
  }
  const condicoes = p.avisos.filter((a) => /^Desempenho \(.*\) medido/.test(a));
  const outros = p.avisos.filter((a) => !condicoes.includes(a));
  if (condicoes.length) frag.append(el('p', { class: 'condicao' }, /celular lento/.test(condicoes[0]) ? 'Celular lento simulado, como o Lighthouse' : 'Medido na velocidade desta máquina'));
  if (outros.length) frag.append(grupo('Avisos', null, outros.map((texto) => ({ nivel: 'info', texto }))));
  return frag;
}

// "Título (explicação): lista" → título em destaque e o resto embaixo, só para o que pede ação
function item(x) {
  const m = x.texto.match(/^(.*?)(?: \(([^()]*)\))?(?:: (.+))?$/s);
  const titulo = m?.[1] || x.texto;
  const detalhe = [m?.[2], m?.[3]].filter(Boolean).join(': ');
  if (x.nivel === 'info' || !detalhe) return el('li', { class: `item ${x.nivel}` }, el('span', { class: 'titulo' }, comLinks(titulo)), detalhe ? [' ', comLinks(detalhe)] : null);
  return el('li', { class: `item ${x.nivel}` }, el('span', { class: 'titulo' }, comLinks(titulo)), el('span', { class: 'detalhe' }, comLinks(detalhe)));
}

// Uma categoria: o que pede ação aparece; as informações ficam recolhidas.
function grupo(titulo, nota, problemas) {
  const peso = { erro: 0, aviso: 1, info: 2 };
  const acao = problemas.filter((x) => x.nivel !== 'info').sort((a, b) => peso[a.nivel] - peso[b.nivel]);
  const infos = problemas.filter((x) => x.nivel === 'info');
  return el('section', { class: `grupo ${faixa(nota)}` },
    el('h2', {}, titulo, nota === null || nota === undefined ? null : el('span', { class: 'valor' }, nota)),
    acao.length ? el('ul', {}, acao.map(item)) : null,
    infos.length ? (acao.length ? el('details', {}, el('summary', {}, `${infos.length} informação(ões)`), el('ul', {}, infos.map(item))) : el('ul', {}, infos.map(item))) : null);
}

function desenharVisao(v, detalhado, resultado) {
  const frag = document.createDocumentFragment();
  let algo = false;
  for (const p of v.paginas) {
    if (p.erro) { frag.append(grupo('Erro', null, [{ nivel: 'erro', texto: `A página não abriu: ${p.erro}` }])); continue; }
    frag.append(blocoDeNotas(p));
    if (detalhado) continue;
    for (const c of p.categorias) { frag.append(grupo(c.titulo, c.nota, c.problemas)); algo ||= c.problemas.some((x) => x.nivel !== 'info'); }
  }
  if (detalhado) {
    const d = el('section', { id: 'detalhado' });
    d.innerHTML = paraHtml(markdown(resultado, { detalhado: true }));
    frag.append(d);
    return frag;
  }

  const doSite = v.site.categorias.flatMap((c) => c.problemas.map((x) => ({ ...x, texto: `${x.texto} (${c.titulo})` })));
  const hospedagem = v.site.hospedagem.map((t) => ({ nivel: 'info', texto: `${t} (limitação da hospedagem)` }));
  if (doSite.length || hospedagem.length) { frag.append(grupo('Todo o site', null, [...doSite, ...hospedagem])); algo ||= doSite.some((x) => x.nivel !== 'info'); }

  const l = v.links;
  if (l?.erro) frag.append(grupo('Links', null, [{ nivel: 'info', texto: `Não foi possível conferir: ${l.erro}` }]));
  else if (l && (l.quebrados.length || l.recusados.length)) {
    frag.append(grupo(`Links · ${l.total}`, null, [
      ...l.quebrados.slice(0, 20).map((x) => ({ nivel: 'erro', texto: `Link quebrado (${x.status || 'sem resposta'}): ${x.url}` })),
      ...l.recusados.map((x) => ({ nivel: 'info', texto: `Recusou o robô, conferir à mão: ${x.url}` })),
    ]));
    algo ||= l.quebrados.length > 0;
  }
  if (!algo) frag.append(el('div', { class: 'tudo-certo' }, `Nada para corrigir${l && !l.erro ? ` · ${l.total} links ok` : ''}`));
  return frag;
}

// ---------- resumo detalhado: o Markdown do terminal → HTML ----------
const escapar = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const linksHtml = (s) => escapar(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
function paraHtml(md) {
  const saida = [];
  let nivel = 0;
  const fechar = (ate) => { while (nivel > ate) { saida.push('</ul>'); nivel--; } };
  for (const linha of md.split('\n')) {
    const item = linha.match(/^(\s*)- (.*)$/);
    if (item) {
      const prof = item[1].length >= 2 ? 2 : 1;
      while (nivel < prof) { saida.push('<ul>'); nivel++; }
      fechar(prof);
      saida.push(`<li>${linksHtml(item[2])}</li>`);
      continue;
    }
    fechar(0);
    const t = linha.match(/^(#{1,3}) (.*)$/);
    if (t) saida.push(`<h${t[1].length}>${linksHtml(t[2])}</h${t[1].length}>`);
    else if (linha.trim()) saida.push(`<p${/\|/.test(linha) || /^Desempenho \d/.test(linha) ? ' class="destaque"' : ''}>${linksHtml(linha)}</p>`);
  }
  fechar(0);
  return saida.join('\n');
}

// ---------- arquivos ----------
function baixar(nome, conteudo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const nomeBase = (url) => new URL(url).host.replace(/[^\w.-]/g, '_');

// ---------- tela ----------
let atual = null;
let aba = null;

function rodape() {
  const botao = (texto, fn) => { const b = el('button', {}, texto); b.addEventListener('click', fn); return b; };
  return el('footer', {},
    botao('Baixar resumo', async () => {
      const { detalhado } = await lerConfiguracoes();
      baixar(`${nomeBase(atual.url)}-resumo.md`, markdown(atual.resultado, { detalhado }), 'text/markdown');
    }),
    botao('Baixar JSON', () => baixar(`${nomeBase(atual.url)}-resultado.json`, JSON.stringify(atual.resultado, null, 2), 'application/json')),
    idDaUrl ? null : botao('Abrir em uma aba', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL(`painel.html?aba=${aba.id}`) });
      window.close();
    }));
}

// Interruptores "Simular celular" (cabeçalho e tela inicial), ligados à opção da extensão.
async function sincronizarChaves() {
  const { simularCelular } = await lerConfiguracoes();
  for (const c of document.querySelectorAll('input.simular')) c.checked = simularCelular;
}
document.addEventListener('change', (e) => {
  if (e.target.matches?.('input.simular')) salvarConfiguracoes({ simularCelular: e.target.checked });
});

function telaInicial() {
  const botao = el('button', { class: 'principal' }, 'Auditar esta página');
  botao.addEventListener('click', () => $('auditar').click());
  return el('div', { class: 'inicio' },
    el('img', { src: 'icones/icone-128.png', width: 56, height: 56, alt: '' }),
    el('p', {}, 'Desempenho, acessibilidade, melhores práticas, SEO e links desta página.'),
    el('label', { class: 'chave' }, el('input', { type: 'checkbox', class: 'simular' }), 'Simular celular lento'),
    botao);
}

async function mostrar(salvo) {
  atual = salvo || null;
  $('auditar').disabled = salvo?.estado === 'auditando';
  $('conteudo').replaceChildren();
  $('estado').textContent = '';
  document.body.classList.toggle('vazio', !salvo);
  if (!salvo) { $('conteudo').append(telaInicial()); await sincronizarChaves(); return; }
  if (salvo.estado === 'auditando') {
    $('conteudo').append(el('div', { class: 'carregando' }, el('div', { class: 'roda' }), 'Auditando…'));
    return;
  }
  if (salvo.estado === 'erro') { $('estado').textContent = `Erro: ${salvo.erro}`; return; }
  const { detalhado } = await lerConfiguracoes();
  $('conteudo').append(desenharVisao(visao(salvo.resultado), detalhado, salvo.resultado), rodape());
}

async function iniciar() {
  if (idDaUrl) aba = await chrome.tabs.get(idDaUrl).catch(() => null);
  else [aba] = await chrome.tabs.query({ active: true, currentWindow: true });

  $('opcoes').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('endereco').textContent = (aba?.url || '').replace(/^https?:\/\/(www\.)?/, '');
  $('endereco').title = aba?.url || '';
  if (!aba || !/^https?:\/\//.test(aba.url || '')) {
    $('auditar').disabled = true;
    $('estado').textContent = idDaUrl && !aba ? 'A aba auditada foi fechada.' : 'Só dá para auditar páginas http:// ou https://.';
    return;
  }

  const chave = `aba-${aba.id}`;
  await mostrar((await chrome.storage.session.get(chave))[chave]);
  chrome.storage.session.onChanged.addListener((mudou) => { if (mudou[chave]) mostrar(mudou[chave].newValue); });
  chrome.storage.sync.onChanged.addListener((mudou) => (Object.keys(mudou).every((k) => k === 'simularCelular') ? sincronizarChaves() : mostrar(atual)));
  await sincronizarChaves();

  $('auditar').addEventListener('click', () => {
    mostrar({ estado: 'auditando' });
    chrome.runtime.sendMessage({ tipo: 'auditar', tabId: aba.id, url: aba.url });
  });
}

iniciar();
