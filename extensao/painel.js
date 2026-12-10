// Painel da extensão: pede a auditoria da aba e mostra o resultado como o Lighthouse:
// as quatro notas em círculos e, embaixo, só as categorias que têm algo a corrigir.
// Abre como popup (aba ativa) ou numa aba própria (painel.html?aba=<id>), para relatórios longos.
import { markdown } from '../lib/relatorio.js';
import { visao, CATEGORIAS } from '../lib/visao.js';
import { lerConfiguracoes } from './configuracoes.js';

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
const CORES = { bom: ['#0cce6b', '#008a3e', '#e6f8ee'], medio: ['#ffa400', '#b25e00', '#fff4e0'], ruim: ['#ff4e42', '#c5221f', '#fdecea'], vazio: ['#c4c9cf', '#59636e', '#f1f3f5'] };

// círculo de nota, como no Lighthouse
function medidor(nota, titulo, tamanho) {
  const [traco, texto, fundo] = CORES[faixa(nota)];
  const r = 42;
  const volta = 2 * Math.PI * r;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', tamanho);
  svg.setAttribute('height', tamanho);
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${titulo}: ${nota ?? 'sem nota'}`);
  const circ = (attrs) => { const c = document.createElementNS(ns, 'circle'); for (const [k, v] of Object.entries({ cx: 50, cy: 50, r, ...attrs })) c.setAttribute(k, v); svg.append(c); };
  circ({ fill: fundo, stroke: 'none' });
  if (nota !== null && nota !== undefined) {
    circ({ fill: 'none', stroke: traco, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': `${(nota / 100) * volta} ${volta}`, transform: 'rotate(-90 50 50)' });
  }
  const t = document.createElementNS(ns, 'text');
  for (const [k, v] of Object.entries({ x: 50, y: 50, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: texto, 'font-size': nota === null || nota === undefined ? 30 : 32, 'font-weight': 600, 'font-family': 'system-ui, sans-serif' })) t.setAttribute(k, v);
  t.textContent = nota ?? '–';
  svg.append(t);
  return el('div', { class: 'nota' }, svg, el('strong', {}, titulo));
}

function cartaoDeNotas(p) {
  const tamanho = document.body.classList.contains('aba') ? 96 : 76;
  const c = el('section', { class: 'cartao' });
  for (const n of p.notas) {
    if (p.notas.length > 1) c.append(el('div', { class: 'aparelho' }, n.rotulo));
    c.append(el('div', { class: 'notas' }, CATEGORIAS.map((cat) => medidor(n.notas[cat.id], cat.titulo, tamanho))));
  }
  c.append(el('div', { class: 'legenda' }, el('span', { class: 'l-ruim' }, '0–49'), el('span', { class: 'l-medio' }, '50–89'), el('span', { class: 'l-bom' }, '90–100')));
  if (p.avisos.length) c.append(el('ul', { class: 'avisos' }, p.avisos.map((a) => el('li', {}, 'ℹ️ ', comLinks(a)))));
  return c;
}

function cartaoDeCategoria(titulo, nota, problemas, extra = []) {
  return el('section', { class: `cartao categoria ${faixa(nota)}` },
    el('h2', {}, el('span', { class: 'bolinha' }), titulo, nota === null || nota === undefined ? null : el('span', { class: 'valor' }, nota)),
    el('ul', {}, problemas.map((x) => el('li', {}, el('span', { class: 'ic' }, x.icone), el('span', {}, comLinks(x.texto))))),
    extra);
}

function desenharVisao(v, detalhado, resultado) {
  const frag = document.createDocumentFragment();
  for (const p of v.paginas) {
    if (p.erro) { frag.append(el('section', { class: 'cartao' }, `❌ ${p.erro}; auditoria pulada`)); continue; }
    frag.append(cartaoDeNotas(p));
    if (detalhado) continue;
    for (const c of p.categorias) frag.append(cartaoDeCategoria(c.titulo, c.nota, c.problemas));
    if (p.semProblemas.length) {
      frag.append(el('div', { class: 'tudo-certo' }, '✅ Sem problemas:', p.semProblemas.map((t) => el('span', { class: 'chip' }, t))));
    }
  }
  if (detalhado) {
    const d = el('section', { class: 'cartao', id: 'detalhado' });
    d.innerHTML = paraHtml(markdown(resultado, { detalhado: true }));
    frag.append(d);
    return frag;
  }

  if (v.site.categorias.length || v.site.hospedagem.length) {
    const problemas = v.site.categorias.flatMap((c) => c.problemas.map((x) => ({ ...x, texto: `${c.titulo}: ${x.texto}` })));
    const extra = v.site.hospedagem.length
      ? [el('h3', {}, 'Limitações da hospedagem'), el('p', {}, 'O site não consegue corrigir:'), el('ul', {}, v.site.hospedagem.map((t) => el('li', {}, el('span', { class: 'ic' }, 'ℹ️'), el('span', {}, t))))]
      : [];
    frag.append(cartaoDeCategoria('Todo o site', null, problemas, extra));
  }

  const l = v.links;
  if (l?.erro) frag.append(cartaoDeCategoria('Links', null, [{ icone: 'ℹ️', texto: `Não foi possível conferir: ${l.erro}` }]));
  else if (l) {
    const problemas = [
      ...l.quebrados.slice(0, 20).map((x) => ({ icone: '❌', texto: `${x.status || '?'} ${x.url}` })),
      ...l.recusados.map((x) => ({ icone: 'ℹ️', texto: `Recusou o robô (${x.status}), conferir à mão: ${x.url}` })),
    ];
    const titulo = l.quebrados.length ? `Links: ${l.quebrados.length} de ${l.total} com falha` : `Links: ${l.total} conferidos, nenhum quebrado`;
    if (problemas.length) frag.append(cartaoDeCategoria(titulo, null, problemas));
    else frag.append(el('div', { class: 'tudo-certo' }, '✅ Links:', el('span', { class: 'chip' }, `${l.total} conferidos, nenhum com falha`)));
  }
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

function acoes() {
  const botao = (texto, fn) => { const b = el('button', {}, texto); b.addEventListener('click', fn); return b; };
  return el('div', { id: 'acoes' },
    botao('Baixar resumo.md', async () => {
      const { detalhado } = await lerConfiguracoes();
      baixar(`${nomeBase(atual.url)}-resumo.md`, markdown(atual.resultado, { detalhado }), 'text/markdown');
    }),
    botao('Baixar resultado.json', () => baixar(`${nomeBase(atual.url)}-resultado.json`, JSON.stringify(atual.resultado, null, 2), 'application/json')),
    idDaUrl ? null : botao('Abrir em uma aba', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL(`painel.html?aba=${aba.id}`) });
      window.close();
    }));
}

async function mostrar(salvo) {
  atual = salvo || null;
  $('auditar').disabled = salvo?.estado === 'auditando';
  $('conteudo').replaceChildren();
  $('estado').textContent = '';
  if (!salvo) { $('estado').textContent = 'Clique em "Auditar esta página". Leva alguns segundos.'; return; }
  if (salvo.estado === 'auditando') {
    $('conteudo').append(el('div', { class: 'carregando' }, el('div', { class: 'roda' }), 'Auditando... pode fechar o painel: o resultado fica guardado.'));
    return;
  }
  if (salvo.estado === 'erro') { $('estado').textContent = `Erro: ${salvo.erro}`; return; }
  const { detalhado } = await lerConfiguracoes();
  if (detalhado) $('estado').textContent = 'Resumo detalhado (mude em ⚙).';
  const c = $('conteudo');
  c.style.display = 'grid';
  c.style.gap = '12px';
  c.append(acoes(), desenharVisao(visao(salvo.resultado), detalhado, salvo.resultado));
}

async function iniciar() {
  if (idDaUrl) aba = await chrome.tabs.get(idDaUrl).catch(() => null);
  else [aba] = await chrome.tabs.query({ active: true, currentWindow: true });

  $('opcoes').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('endereco').textContent = aba?.url || '';
  if (!aba || !/^https?:\/\//.test(aba.url || '')) {
    $('auditar').disabled = true;
    $('estado').textContent = idDaUrl && !aba ? 'A aba auditada foi fechada.' : 'Só dá para auditar páginas http:// ou https://.';
    return;
  }

  const chave = `aba-${aba.id}`;
  await mostrar((await chrome.storage.session.get(chave))[chave]);
  chrome.storage.session.onChanged.addListener((mudou) => { if (mudou[chave]) mostrar(mudou[chave].newValue); });
  chrome.storage.sync.onChanged.addListener(() => mostrar(atual));

  $('auditar').addEventListener('click', () => {
    mostrar({ estado: 'auditando' });
    chrome.runtime.sendMessage({ tipo: 'auditar', tabId: aba.id, url: aba.url });
  });
}

iniciar();
