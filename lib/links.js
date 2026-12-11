// Confere os links e arquivos citados nas páginas, sem dependências.
// Os endereços dentro do CSS são conferidos em recursos.js.
import { buscar, obter } from './rede.js';
import { ler } from './dom.js';
import { emLotes } from './util.js';

// Redes sociais costumam recusar robôs (999, 403, 429): não é link quebrado, mas vale conferir no navegador.
const STATUS_DE_RECUSA = [999, 403, 429];
// Servidores que não aceitam HEAD respondem com um destes; aí tenta GET.
const SEM_HEAD = [403, 404, 405, 429, 501];
const IGNORAR = /^(mailto|tel|javascript|data|blob|about|sms):/i;

// Endereços citados na página: links, imagens, scripts, estilos, iframes e vídeos.
function enderecos(doc) {
  const paginas = doc.tags('a|area').map((t) => [t.attr.href, false]);
  const arquivos = [
    ...doc.tags('link').filter((t) => !/preconnect|dns-prefetch|canonical|alternate/i.test(t.attr.rel || '')).map((t) => t.attr.href),
    ...doc.tags('img|script|iframe|source|video|audio|embed|track').map((t) => t.attr.src),
    ...doc.tags('img|source').flatMap((t) => (t.attr.srcset || '').split(',').map((x) => x.trim().split(/\s+/)[0])),
  ].map((h) => [h, true]);
  return [...paginas, ...arquivos].filter(([h]) => h && !IGNORAR.test(h.trim()));
}

// ids e names da página, para conferir âncoras (#secao); calculados uma vez por página
const jaVistas = new WeakMap();
const ancoras = (doc) => jaVistas.get(doc) || jaVistas.set(doc, calcularAncoras(doc)).get(doc);
const calcularAncoras = (doc) => new Set(doc.tags('[a-z][a-z0-9-]*').flatMap((t) => [t.attr.id, t.tag === 'a' ? t.attr.name : null]).filter(Boolean));

// Arquivos (imagens, scripts, estilos) usam o mesmo pedido da conferência de arquivos; páginas, HEAD.
async function testar(url, arquivos) {
  if (arquivos.has(url)) return obter(url);
  let r = await buscar(url, { metodo: 'HEAD', timeout: 15000 });
  if (r.erro || SEM_HEAD.includes(r.status)) r = await buscar(url, { corpo: false, timeout: 15000 });
  return r;
}

// paginas: [{ url, html }]
// Devolve { total, quebrados: [{ status, url, pagina }], recusados: [...] } ou { erro }.
async function conferir(paginas, recusamRobos) {
  try {
    const alvos = new Map(); // endereço sem # → página onde apareceu primeiro
    const arquivos = new Set();
    const quebrados = [];
    const docs = new Map(paginas.map((p) => [p.url.split('#')[0], ler(p.html)]));

    for (const p of paginas) {
      const doc = docs.get(p.url.split('#')[0]);
      for (const [bruto, ehArquivo] of enderecos(doc)) {
        let u;
        try { u = new URL(bruto.trim(), p.url); } catch { quebrados.push({ status: 'endereço inválido', url: bruto, pagina: p.url }); continue; }
        if (!/^https?:$/.test(u.protocol)) continue;
        const semAncora = u.href.split('#')[0];
        if (!alvos.has(semAncora)) alvos.set(semAncora, p.url);
        if (ehArquivo) arquivos.add(semAncora);
        // âncora numa página já baixada: confere se o id existe
        const id = decodeURIComponent(u.hash.slice(1));
        const destino = docs.get(semAncora);
        if (id && id !== 'top' && destino && !ancoras(destino).has(id)) {
          quebrados.push({ status: 'âncora inexistente', url: u.href, pagina: p.url });
        }
      }
    }

    const lista = [...alvos.keys()];
    const respostas = await emLotes(lista, 8, (u) => testar(u, arquivos));
    const recusados = [];
    lista.forEach((url, i) => {
      const r = respostas[i];
      if (!r.erro && r.ok) return;
      const falha = { status: r.status || r.erro || null, url, pagina: alvos.get(url) };
      const recusou = recusamRobos.some((d) => url.includes(d)) && STATUS_DE_RECUSA.includes(r.status);
      (recusou ? recusados : quebrados).push(falha);
    });
    return { total: lista.length, quebrados, recusados };
  } catch (e) {
    return { erro: e.message };
  }
}

export { conferir };
