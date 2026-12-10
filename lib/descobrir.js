// Descobre as páginas do site: pelo sitemap ou, se não houver, seguindo os links internos.
// Só considera páginas dentro da pasta da primeira página (ex.: https://usuario.github.io/projeto/).
const { buscar } = require('./rede');
const { ler } = require('./dom');
const { sitemapDoSite } = require('./seo');

const ARQUIVO = /\.(pdf|jpe?g|png|gif|webp|avif|svg|ico|css|js|json|xml|txt|zip|mp4|mp3|woff2?)$/i;

function normalizar(u) {
  const x = new URL(u);
  x.hash = ''; x.search = '';
  return x.href.replace(/\/index\.html?$/i, '/');
}

async function descobrir(inicio, limite) {
  const base = normalizar(inicio).replace(/[^/]*$/, ''); // pasta da primeira página
  const dentro = (u) => u.startsWith(base) && !ARQUIVO.test(new URL(u).pathname);

  const sm = await sitemapDoSite(inicio);
  if (sm.existe && !sm.indice) {
    const doSitemap = [...new Set(sm.locs.map(normalizar).filter(dentro))];
    if (doSitemap.length) return { origem: 'sitemap', paginas: doSitemap.slice(0, limite), total: doSitemap.length };
  }

  // sem sitemap: segue links internos (busca em largura)
  const vistas = new Set([normalizar(inicio)]);
  const fila = [normalizar(inicio)];
  const paginas = [];
  while (fila.length && paginas.length < limite) {
    const u = fila.shift();
    const r = await buscar(u, { texto: true, timeout: 15000 });
    if (r.erro || !r.ok || !/text\/html/i.test(r.headers.get('content-type') || '')) continue;
    paginas.push(u);
    for (const a of ler(r.texto).tags('a')) {
      if (!a.attr.href) continue;
      let alvo;
      try { alvo = normalizar(new URL(a.attr.href, u).href); } catch { continue; }
      if (dentro(alvo) && !vistas.has(alvo)) { vistas.add(alvo); fila.push(alvo); }
    }
  }
  return { origem: 'links', paginas, total: paginas.length + fila.length };
}

module.exports = { descobrir };
