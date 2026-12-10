// Service worker da extensão: faz a auditoria da página pedida pelo painel.
// Usa o mesmo núcleo (lib/) do terminal. Sem Lighthouse: o desempenho vem da medição na aba.
import { baixar } from '../lib/rede.js';
import { conferirPagina } from '../lib/auditoria.js';
import * as links from '../lib/links.js';
import { markdown } from '../lib/relatorio.js';

const RECUSAM_ROBOS = ['linkedin.com', 'instagram.com'];

// O html-validate não roda aqui (o Chrome proíbe gerar código no service worker):
// a validação vai para uma página isolada, hospedada num documento invisível.
let criando;
async function documentoInvisivel() {
  const existe = (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0;
  if (existe) return;
  criando ??= chrome.offscreen.createDocument({
    url: 'fora.html',
    reasons: ['IFRAME_SCRIPTING'],
    justification: 'Validar o HTML com o html-validate numa página isolada.',
  }).finally(() => { criando = null; });
  await criando;
}

async function validarHtml(html) {
  try {
    await documentoInvisivel();
    return (await chrome.runtime.sendMessage({ tipo: 'validar-html', html })) ?? { erro: 'o validador não respondeu' };
  } catch (e) {
    return { erro: e.message };
  }
}

// Pede a medição de desempenho ao content script da aba (e o injeta, se a aba é anterior à extensão).
async function medirNaAba(tabId) {
  const pedir = () => chrome.tabs.sendMessage(tabId, { tipo: 'medir' });
  try {
    return await pedir();
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['pagina.js'] });
      return await pedir();
    } catch (e) {
      return { modo: 'navegador', erro: `não foi possível medir nesta aba (${e.message})` };
    }
  }
}

async function auditar(tabId, url) {
  const versao = navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || null;
  const resultado = { data: new Date().toISOString(), origem: 'extensao', chrome: { versao }, paginas: [], links: null };
  const p = { url, lighthouse: [] };
  resultado.paginas.push(p);

  const b = await baixar(url);
  if (b.erro) {
    p.erro = b.erro;
    resultado.links = { erro: 'a página não abriu' };
    return resultado;
  }
  const [conferencias, lk, desempenho] = await Promise.all([
    conferirPagina(url, b, { validarHtml }),
    links.conferir([{ url: b.url || url, html: b.html }], RECUSAM_ROBOS),
    medirNaAba(tabId),
  ]);
  Object.assign(p, conferencias);
  p.lighthouse.push(desempenho);
  resultado.links = lk;
  return resultado;
}

// O Chrome encerra o service worker parado há 30 s; durante a auditoria, uma chamada
// leve a cada 20 s o mantém vivo.
async function comFolego(fn) {
  const t = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
  try { return await fn(); } finally { clearInterval(t); }
}

// O último resultado de cada aba fica guardado na sessão, para o painel mostrar ao ser reaberto.
const chave = (tabId) => `aba-${tabId}`;

chrome.runtime.onMessage.addListener((msg, _de, responder) => {
  if (msg?.tipo !== 'auditar') return false;
  const { tabId, url } = msg;
  (async () => {
    await chrome.storage.session.set({ [chave(tabId)]: { estado: 'auditando', url, inicio: Date.now() } });
    try {
      const resultado = await comFolego(() => auditar(tabId, url));
      const texto = markdown(resultado);
      const salvo = { estado: 'pronto', url, resultado, texto };
      await chrome.storage.session.set({ [chave(tabId)]: salvo });
      responder(salvo);
    } catch (e) {
      const salvo = { estado: 'erro', url, erro: e.message };
      await chrome.storage.session.set({ [chave(tabId)]: salvo });
      responder(salvo);
    }
  })();
  return true;
});

// a aba fechada leva junto o resultado guardado
chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(chave(tabId)));

// para depuração e para o teste automático
globalThis.qaSite = { auditar };
