// Roda em cada página http/https desde o começo do carregamento (content script),
// só para começar a medir o desempenho. Não envia nada para lugar nenhum:
// os números só saem daqui quando o painel da extensão pede a auditoria.
import { iniciar, medir } from '../lib/desempenho.js';

if (!globalThis.__qaSite) {
  // se a extensão foi instalada com a página já aberta, a medição começa tarde
  const cedo = document.readyState === 'loading';
  const dados = iniciar();
  globalThis.__qaSite = true;

  chrome.runtime.onMessage.addListener((msg, _de, responder) => {
    if (msg?.tipo !== 'medir') return false;
    // espera 3 s depois da carga, descontando o tempo que a página já está aberta
    const nav = performance.getEntriesByType('navigation')[0];
    const aberta = nav?.loadEventEnd ? performance.now() - nav.loadEventEnd : 0;
    medir(dados, { folga: Math.max(0, 3000 - aberta) }).then((r) => {
      if (!cedo) r.observacao += '; os travamentos do carregamento (TBT) não foram medidos, porque a página já estava aberta: recarregue e audite de novo';
      responder(r);
    }, (e) => responder({ modo: 'navegador', erro: e.message }));
    return true; // a resposta vem depois
  });
}
