// Painel da extensão: pede a auditoria da aba, mostra o resumo formatado e oferece os arquivos.
// Abre como popup (aba ativa) ou numa aba própria (painel.html?aba=<id>), para relatórios longos.
import { markdown } from '../lib/relatorio.js';
import { lerConfiguracoes } from './configuracoes.js';

const $ = (id) => document.getElementById(id);
const idDaUrl = Number(new URLSearchParams(location.search).get('aba')) || null;
if (idDaUrl) document.body.classList.add('aba');

// ---------- Markdown do resumo → HTML ----------
// O resumo só usa títulos (#), itens (- e "  - ") e linhas soltas; o texto vem escapado.
const escapar = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const comLinks = (s) => escapar(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

function paraHtml(md) {
  const saida = [];
  let nivel = 0; // listas abertas
  const fecharListas = (ate) => { while (nivel > ate) { saida.push('</ul>'); nivel--; } };
  for (const linha of md.split('\n')) {
    const item = linha.match(/^(\s*)- (.*)$/);
    if (item) {
      const profundidade = item[1].length >= 2 ? 2 : 1;
      while (nivel < profundidade) { saida.push('<ul>'); nivel++; }
      fecharListas(profundidade);
      saida.push(`<li>${comLinks(item[2])}</li>`);
      continue;
    }
    fecharListas(0);
    const titulo = linha.match(/^(#{1,3}) (.*)$/);
    if (titulo) saida.push(`<h${titulo[1].length}>${comLinks(titulo[2])}</h${titulo[1].length}>`);
    else if (linha.trim()) {
      const classe = /\|/.test(linha) || /^Desempenho \d/.test(linha) ? ' class="notas"' : linha.startsWith('✅') ? ' class="ok"' : '';
      saida.push(`<p${classe}>${comLinks(linha)}</p>`);
    }
  }
  fecharListas(0);
  return saida.join('\n');
}

// ---------- arquivos ----------
function baixar(nome, conteudo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const nomeBase = (url) => new URL(url).host.replace(/[^\w.-]/g, '_');

// ---------- tela ----------
let atual = null; // último estado guardado desta aba

async function mostrar(salvo) {
  atual = salvo || null;
  $('auditar').disabled = salvo?.estado === 'auditando';
  $('acoes').hidden = salvo?.estado !== 'pronto';
  $('relatorio').innerHTML = '';
  if (!salvo) { $('estado').textContent = 'Clique em "Auditar esta página". Leva alguns segundos.'; return; }
  if (salvo.estado === 'auditando') { $('estado').textContent = 'Auditando... Pode fechar o painel: o resultado fica guardado.'; return; }
  if (salvo.estado === 'erro') { $('estado').textContent = `Erro: ${salvo.erro}`; return; }
  const { detalhado } = await lerConfiguracoes();
  $('estado').textContent = detalhado ? 'Resumo detalhado (mude em ⚙).' : '';
  $('relatorio').innerHTML = paraHtml(markdown(salvo.resultado, { detalhado }));
}

async function iniciar() {
  let aba = null;
  if (idDaUrl) aba = await chrome.tabs.get(idDaUrl).catch(() => null);
  else [aba] = await chrome.tabs.query({ active: true, currentWindow: true });

  $('opcoes').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('endereco').textContent = aba?.url || '';
  if (!aba || !/^https?:\/\//.test(aba.url || '')) {
    $('auditar').disabled = true;
    $('estado').textContent = idDaUrl && !aba ? 'A aba auditada foi fechada.' : 'Só dá para auditar páginas http:// ou https://.';
    return;
  }

  const chave = `aba-${aba.id}`;
  await mostrar((await chrome.storage.session.get(chave))[chave]);
  // acompanha a auditoria (mesmo se pedida antes de o painel abrir) e as mudanças de opção
  chrome.storage.session.onChanged.addListener((mudou) => { if (mudou[chave]) mostrar(mudou[chave].newValue); });
  chrome.storage.sync.onChanged.addListener(() => mostrar(atual));

  $('auditar').addEventListener('click', () => {
    mostrar({ estado: 'auditando' });
    chrome.runtime.sendMessage({ tipo: 'auditar', tabId: aba.id, url: aba.url });
  });
  $('baixarMd').addEventListener('click', async () => {
    const { detalhado } = await lerConfiguracoes();
    baixar(`${nomeBase(atual.url)}-resumo.md`, markdown(atual.resultado, { detalhado }), 'text/markdown');
  });
  $('baixarJson').addEventListener('click', () => {
    baixar(`${nomeBase(atual.url)}-resultado.json`, JSON.stringify(atual.resultado, null, 2), 'application/json');
  });
  $('emAba').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL(`painel.html?aba=${aba.id}`) });
    if (!idDaUrl) window.close();
  });
}

iniciar();

export { paraHtml };
