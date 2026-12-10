// SEO e redes sociais: título, descrição, Open Graph, favicon, robots.txt, sitemap, canonical e schema.org.
import { buscar } from './rede.js';
import { novosItens, memoizar } from './util.js';

const curto = (s, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// robots.txt e sitemap são do site, não da página: busca uma vez por origem
const robotsDe = memoizar(async (origem) => {
  const r = await buscar(`${origem}/robots.txt`, { texto: true });
  if (r.erro || !r.ok) return { existe: false, status: r.status, erro: r.erro };
  // considera só arquivos de texto (alguns servidores devolvem a página 404 com status 200)
  if (/<html/i.test(r.texto)) return { existe: false, status: r.status };
  const linhas = r.texto.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim());
  const sitemaps = linhas.filter((l) => /^sitemap:/i.test(l)).map((l) => l.replace(/^sitemap:\s*/i, ''));
  // bloqueio total para todos os robôs: "User-agent: *" seguido de "Disallow: /"
  let grupoTodos = false; let bloqueiaTudo = false;
  for (const l of linhas) {
    if (/^user-agent:/i.test(l)) grupoTodos = /^user-agent:\s*\*$/i.test(l);
    else if (grupoTodos && /^disallow:\s*\/$/i.test(l)) bloqueiaTudo = true;
  }
  return { existe: true, sitemaps, bloqueiaTudo };
});

const sitemapDe = memoizar(async (url) => {
  const r = await buscar(url, { texto: true });
  if (r.erro || !r.ok || !/<(urlset|sitemapindex)\b/i.test(r.texto || '')) return { existe: false, status: r.status, erro: r.erro };
  const locs = [...r.texto.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
  return { existe: true, url, locs, indice: /<sitemapindex\b/i.test(r.texto) };
});

// Sitemap do site: o indicado no robots.txt, /sitemap.xml ou sitemap.xml na pasta da página
// (sites de projeto, como usuario.github.io/projeto/, guardam o sitemap na própria pasta)
async function sitemapDoSite(url) {
  const origem = new URL(url).origin;
  const robots = await robotsDe(origem);
  const pasta = new URL('sitemap.xml', url).href;
  const candidatos = [...new Set([robots.sitemaps?.[0], `${origem}/sitemap.xml`, pasta].filter(Boolean))];
  for (const c of candidatos) {
    const sm = await sitemapDe(c);
    if (sm.existe) return sm;
  }
  return { existe: false };
}

const statusDe = memoizar(async (url) => { const r = await buscar(url, { corpo: false }); return r.erro || (r.ok ? null : `${r.status}`); });

async function conferir(url, doc) {
  const { itens, add, escopo, tema } = novosItens();
  const origem = new URL(url).origin;

  // título e descrição
  const titulo = doc.textos('title')[0]?.texto;
  tema('titulo');
  if (!titulo) add('erro', 'Sem <title>');
  else if (titulo.length < 10 || titulo.length > 60) add('aviso', `Título com ${titulo.length} caracteres (ideal de 10 a 60): "${curto(titulo)}"`);
  else add('ok', `Título (${titulo.length} caracteres): "${titulo}"`);

  const desc = doc.meta('description');
  tema('descricao');
  if (!desc) add('erro', 'Sem meta description (o texto que aparece no Google)');
  else if (desc.length < 50 || desc.length > 160) add('aviso', `Descrição com ${desc.length} caracteres (ideal de 50 a 160)`);
  else add('ok', `Descrição (${desc.length} caracteres)`);

  // básicos
  const html = doc.tags('html')[0];
  tema('lang');
  if (!html?.attr.lang) add('erro', 'Sem idioma no <html lang>');
  tema('viewport');
  if (!doc.meta('viewport')) add('erro', 'Sem meta viewport (a página não se ajusta ao celular)');
  const robotsMeta = (doc.meta('robots') || '').toLowerCase();
  tema('indexavel');
  if (robotsMeta.includes('noindex')) add('erro', 'A página pede para não aparecer no Google (meta robots noindex)');
  else add('ok', 'A página pode aparecer no Google (sem noindex)');

  // canonical
  const canonical = doc.tags('link').find((t) => (t.attr.rel || '').toLowerCase() === 'canonical')?.attr.href;
  tema('canonical');
  if (!canonical) add('aviso', 'Sem link canonical');
  else {
    const abs = new URL(canonical, url).href;
    if (abs.replace(/\/$/, '') !== url.replace(/[?#].*$/, '').replace(/\/$/, '')) add('info', `Canonical aponta para outro endereço: ${abs}`);
    else add('ok', 'Canonical correto');
  }

  // Open Graph (prévia ao compartilhar)
  const og = Object.fromEntries(['og:title', 'og:description', 'og:image', 'og:url'].map((k) => [k, doc.meta(k)]));
  const faltam = Object.keys(og).filter((k) => !og[k]);
  tema('opengraph');
  if (faltam.length === 4) add('aviso', 'Sem Open Graph (a prévia no WhatsApp, LinkedIn e Facebook fica sem imagem e texto)');
  else if (faltam.length) add('aviso', `Open Graph incompleto, faltam: ${faltam.join(', ')}`);
  else add('ok', 'Open Graph completo');
  tema('og-imagem');
  if (og['og:image']) {
    const imgUrl = new URL(og['og:image'], url).href;
    if (!/^https?:\/\//.test(og['og:image'])) add('aviso', 'og:image com endereço relativo; algumas redes exigem o endereço completo');
    const falha = await statusDe(imgUrl);
    if (falha) add('erro', `Imagem do Open Graph não abre (${falha}): ${imgUrl}`);
  }
  tema('twitter');
  if (!doc.meta('twitter:card')) add('info', 'Sem twitter:card (o X usa o Open Graph, mas com prévia menor)');

  // favicon
  const icone = doc.tags('link').find((t) => /(^|\s)(icon|shortcut icon|apple-touch-icon)(\s|$)/i.test(t.attr.rel || ''));
  const iconeUrl = icone?.attr.href ? new URL(icone.attr.href, url).href : `${origem}/favicon.ico`;
  const falhaIcone = await statusDe(iconeUrl);
  tema('favicon');
  if (falhaIcone) add(icone ? 'erro' : 'aviso', icone ? `Favicon não abre (${falhaIcone}): ${iconeUrl}` : 'Sem favicon');
  else add('ok', 'Favicon');

  // robots.txt e sitemap
  escopo('site');
  const robots = await robotsDe(origem);
  const subpasta = new URL(url).pathname.split('/').filter(Boolean).length > 0 && !robots.existe;
  tema('robots');
  if (!robots.existe && subpasta && (await statusDe(new URL('robots.txt', url).href)) === null) {
    add('info', `O robots.txt está na pasta do site, mas os buscadores só leem o da raiz (${origem}/robots.txt); num site de projeto do GitHub Pages isso não depende de você`);
  } else if (!robots.existe) add('aviso', `Sem robots.txt em ${origem}/robots.txt`);
  else if (robots.bloqueiaTudo) add('erro', 'O robots.txt bloqueia todos os robôs de busca (Disallow: /)');
  else add('ok', `robots.txt${robots.sitemaps.length ? ' (indica o sitemap)' : ' (sem a linha Sitemap:)'}`);

  const sm = await sitemapDoSite(url);
  tema('sitemap');
  if (!sm.existe) add('aviso', `Sem sitemap.xml${robots.sitemaps?.[0] ? ` (o robots.txt indica ${robots.sitemaps[0]}, que não abre)` : ''}`);
  else if (!robots.sitemaps?.length) add('info', `Sitemap encontrado em ${sm.url}; avise o Google pelo Search Console, já que o robots.txt não o indica`);
  else {
    const semBarra = (u) => u.replace(/[?#].*$/, '').replace(/\/$/, '').replace(/\/index\.html$/, '');
    const naLista = sm.locs.some((l) => semBarra(l) === semBarra(url));
    add(naLista || sm.indice ? 'ok' : 'aviso', `Sitemap com ${sm.locs.length} endereço(s)${sm.indice ? ' (índice de sitemaps)' : naLista ? '' : '; esta página não está nele'}`);
  }

  escopo(undefined);

  // links: texto que diz para onde vai e endereço que os buscadores conseguem seguir
  tema('texto-links');
  const GENERICOS = /^(clique aqui|clique|aqui|saiba mais|leia mais|veja mais|ver mais|mais|link|este link|click here|here|more|read more|learn more)$/i;
  const comHref = doc.textos('a').filter((a) => a.attr.href && !a.attr.href.startsWith('#'));
  const genericos = comHref.filter((a) => GENERICOS.test(a.texto.replace(/[.…:!»›→]+$/, '').trim()));
  if (genericos.length) add('aviso', `${genericos.length} link(s) com texto genérico, que não diz para onde vai: ${[...new Set(genericos.map((a) => `"${a.texto}"`))].slice(0, 3).join(', ')}`);
  else if (comHref.length) add('ok', 'Textos dos links dizem para onde vão');
  tema('links-rastreaveis');
  const naoRastreaveis = doc.tags('a').filter((a) => (!('href' in a.attr) && 'onclick' in a.attr) || /^\s*javascript:/i.test(a.attr.href || ''));
  if (naoRastreaveis.length) add('aviso', `${naoRastreaveis.length} link(s) sem endereço que o Google consiga seguir (href vazio ou javascript:)`);
  else if (comHref.length) add('ok', 'Links com endereços que o Google consegue seguir');

  // dados estruturados
  const ld = doc.scripts('application/ld+json');
  tema('schema');
  if (!ld.length) add('aviso', 'Sem dados estruturados (schema.org em JSON-LD), que ajudam o Google a mostrar endereço, horário e contato');
  for (const bloco of ld) {
    try {
      const dados = JSON.parse(bloco);
      const tipos = [dados].flat().flatMap((d) => (d['@graph'] ? d['@graph'] : [d])).map((d) => [d['@type']].flat().join('/')).filter(Boolean);
      add('ok', `schema.org: ${tipos.join(', ') || 'sem @type'}`);
    } catch (e) {
      add('erro', `JSON-LD inválido: ${e.message}`);
    }
  }

  return itens;
}

export { conferir, sitemapDoSite };
