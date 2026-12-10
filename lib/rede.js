import { bytesDe } from './util.js';

// Pedidos HTTP com tempo limite e medição de tempo, usados pelas conferências sem Chrome.

const AGENTE = 'Mozilla/5.0 (lupa-web; +https://github.com/MateusDogan/lupa-web)';

// Devolve { status, ok, headers, url, ms, bytes, texto? } ou { erro }.
// ms = tempo até chegar a resposta (cabeçalhos); bytes = tamanho do corpo já descompactado.
async function buscar(url, { texto = false, corpo = true, timeout = 20000, metodo = 'GET' } = {}) {
  const inicio = performance.now();
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': AGENTE, 'accept-encoding': 'br, gzip, deflate' },
      method: metodo,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
    });
    const ms = Math.round(performance.now() - inicio);
    const res = { status: r.status, ok: r.ok, headers: r.headers, url: r.url, ms, bytes: null };
    if (texto) { res.texto = await r.text(); res.bytes = bytesDe(res.texto); }
    else if (corpo && metodo !== 'HEAD') res.bytes = (await r.arrayBuffer()).byteLength;
    else await r.body?.cancel();
    return res;
  } catch (e) {
    const codigo = e.name === 'TimeoutError' ? 'tempo esgotado' : (e.cause?.code || e.message);
    return { erro: codigo };
  }
}

// Baixa a página. Devolve { html, status, headers, ms, url } ou { erro } com uma frase pronta para o relatório.
async function baixar(url) {
  const r = await buscar(url, { texto: true });
  if (r.erro) return { erro: `site fora do ar ou inacessível (${r.erro})` };
  if (!r.ok) return { erro: `a página respondeu ${r.status}` };
  return { html: r.texto, status: r.status, headers: r.headers, ms: r.ms, url: r.url };
}

export { buscar, baixar };
