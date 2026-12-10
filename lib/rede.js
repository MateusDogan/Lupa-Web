// Pedidos HTTP com tempo limite e medição de tempo, usados pelas conferências sem Chrome.

const AGENTE = 'Mozilla/5.0 (qa-site; +https://github.com/MateusDogan/QA-web)';

// Devolve { status, ok, headers, url, ms, bytes, texto? } ou { erro }.
// ms = tempo até chegar a resposta (cabeçalhos); bytes = tamanho do corpo já descompactado.
async function buscar(url, { texto = false, corpo = true, timeout = 20000 } = {}) {
  const inicio = performance.now();
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': AGENTE, 'accept-encoding': 'br, gzip, deflate' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
    });
    const ms = Math.round(performance.now() - inicio);
    const res = { status: r.status, ok: r.ok, headers: r.headers, url: r.url, ms, bytes: null };
    if (texto) { res.texto = await r.text(); res.bytes = Buffer.byteLength(res.texto); }
    else if (corpo) res.bytes = (await r.arrayBuffer()).byteLength;
    else await r.body?.cancel();
    return res;
  } catch (e) {
    const codigo = e.name === 'TimeoutError' ? 'tempo esgotado' : (e.cause?.code || e.message);
    return { erro: codigo };
  }
}

// Executa fn em cada item, no máximo `limite` de cada vez, mantendo a ordem.
async function emLotes(itens, limite, fn) {
  const saida = new Array(itens.length);
  let i = 0;
  const trabalhador = async () => { while (i < itens.length) { const k = i++; saida[k] = await fn(itens[k], k); } };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return saida;
}

// Guarda o resultado de uma função assíncrona por chave (ex.: robots.txt de cada site).
function memoizar(fn) {
  const cache = new Map();
  return (chave) => { if (!cache.has(chave)) cache.set(chave, fn(chave)); return cache.get(chave); };
}

const kb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.round(b / 1024)} KB`);

module.exports = { buscar, emLotes, memoizar, kb };
