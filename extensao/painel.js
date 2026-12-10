// Painel da extensão (popup): pede a auditoria da aba aberta e mostra o resumo.
// O passo 7 do roadmap troca o texto puro por um relatório formatado.
const $ = (id) => document.getElementById(id);

function mostrar(salvo) {
  $('auditar').disabled = salvo?.estado === 'auditando';
  if (!salvo) { $('estado').textContent = ''; $('resumo').textContent = ''; return; }
  if (salvo.estado === 'auditando') {
    $('estado').textContent = 'Auditando... (pode fechar o painel; o resultado fica guardado)';
    $('resumo').textContent = '';
  } else if (salvo.estado === 'erro') {
    $('estado').textContent = `Erro: ${salvo.erro}`;
  } else {
    $('estado').textContent = '';
    $('resumo').textContent = salvo.texto;
  }
}

async function iniciar() {
  const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
  $('endereco').textContent = aba?.url || '';
  if (!aba || !/^https?:\/\//.test(aba.url || '')) {
    $('auditar').disabled = true;
    $('estado').textContent = 'Só dá para auditar páginas http:// ou https://.';
    return;
  }
  const chave = `aba-${aba.id}`;
  mostrar((await chrome.storage.session.get(chave))[chave]);
  // acompanha a auditoria mesmo se ela foi pedida antes de o painel abrir
  chrome.storage.session.onChanged.addListener((mudou) => { if (mudou[chave]) mostrar(mudou[chave].newValue); });

  $('auditar').addEventListener('click', () => {
    mostrar({ estado: 'auditando' });
    chrome.runtime.sendMessage({ tipo: 'auditar', tabId: aba.id, url: aba.url });
  });
}

iniciar();
