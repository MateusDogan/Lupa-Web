// Página isolada (sandbox): roda o html-validate, que gera código em tempo de execução.
// Não tem acesso às APIs da extensão; só recebe o HTML e devolve o resultado.
import { validar } from '../lib/html.js';

addEventListener('message', async (e) => {
  if (e.data?.tipo !== 'validar-html') return;
  const resultado = await validar(e.data.html);
  e.source.postMessage({ tipo: 'html-validado', id: e.data.id, resultado }, '*');
});
parent.postMessage({ tipo: 'validador-pronto' }, '*');
