// Documento invisível (offscreen) da extensão: hospeda a página isolada do validador
// e passa os pedidos do service worker para ela.
const quadro = document.getElementById('validador');
const pronto = new Promise((r) => addEventListener('message', function ouvir(e) {
  if (e.data?.tipo === 'validador-pronto') { removeEventListener('message', ouvir); r(); }
}));
const pendentes = new Map();
let proximo = 0;

addEventListener('message', (e) => {
  if (e.data?.tipo !== 'html-validado') return;
  pendentes.get(e.data.id)?.(e.data.resultado);
  pendentes.delete(e.data.id);
});

chrome.runtime.onMessage.addListener((msg, _de, responder) => {
  if (msg?.tipo !== 'validar-html') return false;
  const id = ++proximo;
  pendentes.set(id, responder);
  pronto.then(() => quadro.contentWindow.postMessage({ tipo: 'validar-html', id, html: msg.html }, '*'));
  return true;
});
