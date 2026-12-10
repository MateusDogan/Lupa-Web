// Arquivos da página (CSS, JS, imagens): compressão, cache, tempo de resposta e peso.
// Também calcula uma estimativa de desempenho para quando não há Chrome.
const { buscar, emLotes, kb } = require('./rede');

const TEXTO = /text\/|javascript|json|xml|svg/i;
const UMA_SEMANA = 7 * 24 * 3600;
const nome = (u) => { const p = new URL(u); return p.pathname.split('/').pop() || p.hostname; };
const lista = (xs, n = 3) => `${xs.slice(0, n).join(', ')}${xs.length > n ? ` e mais ${xs.length - n}` : ''}`;

function enderecos(url, doc) {
  const brutos = [
    ...doc.tags('link').filter((t) => /stylesheet|preload|modulepreload|icon/i.test(t.attr.rel || '')).map((t) => t.attr.href),
    ...doc.tags('script').map((t) => t.attr.src),
    ...doc.tags('img').map((t) => t.attr.src),
    ...doc.tags('source').map((t) => (t.attr.srcset || '').split(',')[0].trim().split(/\s+/)[0]),
  ].filter((s) => s && !/^(data|blob|javascript):/i.test(s));
  const vistos = new Set();
  for (const s of brutos) { try { vistos.add(new URL(s, url).href.split('#')[0]); } catch { /* endereço inválido */ } }
  return [...vistos].slice(0, 80);
}

function maxAge(cc) {
  if (!cc) return null;
  if (/no-store|no-cache/i.test(cc)) return 0;
  const m = cc.match(/max-age=(\d+)/i);
  return m ? +m[1] : null;
}

// pagina: { url, headers, ms, html }
async function conferir(pagina, doc) {
  const itens = [];
  // marca: 'site' (vale para o site todo, aparece uma vez) ou 'hospedagem' (o site não consegue corrigir)
  let escopo;
  const add = (nivel, texto, marca = escopo) => itens.push(marca ? { nivel, texto, marca } : { nivel, texto });
  const urls = enderecos(pagina.url, doc);
  const resp = await emLotes(urls, 6, async (u) => ({ url: u, ...(await buscar(u)) }));
  const origem = new URL(pagina.url).origin;

  // tempo de resposta da página
  add(pagina.ms < 600 ? 'ok' : pagina.ms < 1500 ? 'aviso' : 'erro', `Página respondeu em ${pagina.ms} ms`);

  const quebrados = resp.filter((r) => r.erro || !r.ok);
  if (quebrados.length) add('erro', `${quebrados.length} arquivo(s) não abrem: ${lista(quebrados.map((r) => `${r.erro || r.status} ${nome(r.url)}`))}`);
  const bons = resp.filter((r) => !r.erro && r.ok);

  // compressão de arquivos de texto (inclui a própria página)
  const deTexto = [{ url: pagina.url, headers: pagina.headers }, ...bons].filter((r) => TEXTO.test(r.headers.get('content-type') || ''));
  const semCompressao = deTexto.filter((r) => !r.headers.get('content-encoding'));
  if (semCompressao.length) add('aviso', `${semCompressao.length} arquivo(s) de texto sem compressão (gzip/brotli): ${lista(semCompressao.map((r) => nome(r.url)))}`);
  else if (deTexto.length) add('ok', `Compressão em todos os ${deTexto.length} arquivos de texto (${[...new Set(deTexto.map((r) => r.headers.get('content-encoding')))].join(', ')})`);

  // cache
  const cacheCurto = bons.filter((r) => { const m = maxAge(r.headers.get('cache-control')); return m === null || m < UMA_SEMANA; });
  if (cacheCurto.length) {
    const exemplo = cacheCurto[0].headers.get('cache-control') || 'sem cache-control';
    const github = /github\.com/i.test(pagina.headers.get('server') || '');
    add('aviso', `${cacheCurto.length} de ${bons.length} arquivo(s) com cache menor que uma semana (ex.: ${exemplo})`, github ? 'hospedagem' : undefined);
  } else if (bons.length) add('ok', 'Cache de uma semana ou mais em todos os arquivos');

  // peso e lentidão
  const total = bons.reduce((s, r) => s + (r.bytes || 0), 0) + Buffer.byteLength(pagina.html);
  const terceiros = bons.filter((r) => new URL(r.url).origin !== origem).length;
  add('info', `${bons.length + 1} arquivos, ${kb(total)} (descompactado)${terceiros ? `, ${terceiros} de outros sites` : ''}`);
  const lentos = [...bons].sort((a, b) => b.ms - a.ms).filter((r) => r.ms >= 500).slice(0, 3);
  if (lentos.length) add('info', `Arquivos mais lentos: ${lentos.map((r) => `${nome(r.url)} (${r.ms} ms)`).join(', ')}`);

  // endereços dentro do CSS: url(...) e @import
  const css = bons.filter((r) => /text\/css/i.test(r.headers.get('content-type') || ''));
  const doCss = new Map();
  for (const c of css) {
    const t = await buscar(c.url, { texto: true });
    if (!t.texto) continue;
    // tira comentários e imagens embutidas (data:), que podem ter url(#id) dentro do SVG
    const semComentarios = t.texto.replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/url\(\s*(['"])data:[\s\S]*?\1\s*\)/gi, '').replace(/url\(\s*data:[^)]*\)/gi, '');
    for (const m of semComentarios.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s+(['"])([^'"]+)\3/gi)) {
      const bruto = (m[2] || m[4] || '').trim();
      if (!bruto || /^(data:|#|%23|about:)/i.test(bruto)) continue;
      try { const abs = new URL(bruto, c.url).href.split('#')[0]; if (!doCss.has(abs)) doCss.set(abs, nome(c.url)); } catch { /* inválido */ }
    }
  }
  if (doCss.size) {
    const verif = await emLotes([...doCss.keys()], 6, async (u) => ({ url: u, ...(await buscar(u, { corpo: false })) }));
    const falhos = verif.filter((r) => r.erro || !r.ok);
    if (falhos.length) add('erro', `${falhos.length} endereço(s) dentro do CSS não abrem: ${lista(falhos.map((r) => `${r.erro || r.status} ${nome(r.url)} (em ${doCss.get(r.url)})`))}`);
    else add('ok', `Os ${doCss.size} endereços dentro do CSS (imagens, fontes) abrem`);
  }

  // bloqueio de renderização: CSS e JS síncronos no <head>
  const noHead = (t) => t.indice < doc.fimDoHead;
  const bloqueantes = [
    ...doc.tags('script').filter((t) => noHead(t) && t.attr.src && !('async' in t.attr) && !('defer' in t.attr) && t.attr.type !== 'module'),
    ...doc.tags('link').filter((t) => noHead(t) && /stylesheet/i.test(t.attr.rel || '') && !/print/i.test(t.attr.media || '')),
  ].map((t) => nome(new URL(t.attr.src || t.attr.href, pagina.url).href));
  if (bloqueantes.length) add('info', `${bloqueantes.length} arquivo(s) no <head> que seguram a primeira exibição: ${lista(bloqueantes)}`);

  const numeros = {
    respostaMs: pagina.ms, arquivos: bons.length + 1, bytes: total, quebrados: quebrados.length,
    semCompressao: semCompressao.length, bloqueantes: bloqueantes.length,
  };
  return { itens, numeros, estimativa: estimar(numeros) };
}

// Estimativa grosseira, só para quando o Lighthouse não roda. Não é a nota do Lighthouse.
function estimar(n) {
  let nota = 100;
  const motivos = [];
  const tira = (p, m) => { nota -= p; motivos.push(m); };
  if (n.respostaMs > 1500) tira(25, 'resposta lenta'); else if (n.respostaMs > 600) tira(10, 'resposta um pouco lenta');
  if (n.bytes > 3 * 1048576) tira(25, 'página pesada'); else if (n.bytes > 1048576) tira(10, 'página acima de 1 MB');
  if (n.arquivos > 80) tira(15, 'muitos arquivos'); else if (n.arquivos > 40) tira(5, 'vários arquivos');
  if (n.semCompressao) tira(10, 'arquivos sem compressão');
  if (n.bloqueantes > 3) tira(10, 'muitos arquivos bloqueando a exibição'); else if (n.bloqueantes > 0) tira(3, 'arquivos bloqueando a exibição');
  if (n.quebrados) tira(5, 'arquivos quebrados');
  return { nota: Math.max(0, nota), motivos };
}

module.exports = { conferir, estimar };
