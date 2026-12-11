// Service worker da extensão: faz a auditoria da página pedida pelo painel.
// Usa o mesmo núcleo (lib/) do terminal. Sem Lighthouse: o desempenho vem da medição na aba.
import { baixar } from '../lib/rede.js';
import { conferirPagina } from '../lib/auditoria.js';
import * as links from '../lib/links.js';
import { lerConfiguracoes } from './configuracoes.js';
import { REGRAS, resumirAxe, rodarAxe } from '../lib/acessibilidade.js';
import { APARELHOS } from '../lib/aparelhos.js';
import { ATIVAR, EVENTOS, anotar, novaColeta, imagensNaPagina, resumir } from '../lib/praticas.js';
import { histogramas, speedIndex } from '../lib/speedindex.js';
import { comSpeedIndex } from '../lib/desempenho.js';
import { indiceDeVelocidade, lentidaoDoCelular } from '../lib/velocidade.js';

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

const recarregar = (tabId) => new Promise((pronto) => {
  const ouvir = (id, info) => { if (id === tabId && info.status === 'complete') { chrome.tabs.onUpdated.removeListener(ouvir); pronto(); } };
  chrome.tabs.onUpdated.addListener(ouvir);
  chrome.tabs.reload(tabId, { bypassCache: true });
});

// Celular lento como o Lighthouse: pelo depurador do Chrome, aplica tela, processador e internet do
// aparelho, recarrega a aba sem cache e mede desde o começo. Enquanto isso, o Chrome mostra a faixa
// "lupa-web começou a depurar este navegador".
let indice; // medido uma vez por sessão do service worker
async function medirComoCelular(tabId) {
  const ap = APARELHOS.mobile;
  const alvo = { tabId };
  const enviar = (metodo, params = {}) => chrome.debugger.sendCommand(alvo, metodo, params);
  let processador = ap.processador;
  // velocidade do processador medida aqui, no service worker: a aba auditada pode estar ocupada com a própria página
  indice ??= indiceDeVelocidade();
  processador = lentidaoDoCelular(indice);
  try {
    await chrome.debugger.attach(alvo, '1.3');
  } catch (e) {
    return { modo: 'mobile', proprio: true, erro: `não foi possível simular o celular (${e.message})` };
  }
  const coleta = novaColeta();
  const capturas = []; // capturas da tela durante a carga, para o Speed Index
  const ouvir = (fonte, metodo, params) => {
    if (fonte.tabId !== tabId) return;
    if (EVENTOS.includes(metodo)) anotar(metodo, params, coleta);
    else if (metodo === 'Page.screencastFrame') {
      capturas.push({ t: params.metadata.timestamp * 1000, jpeg: params.data });
      enviar('Page.screencastFrameAck', { sessionId: params.sessionId }).catch(() => {});
    }
  };
  chrome.debugger.onEvent.addListener(ouvir);
  try {
    for (const m of ATIVAR) await enviar(m);
    await enviar('Network.enable');
    await enviar('Network.setCacheDisabled', { cacheDisabled: true });
    await enviar('Network.emulateNetworkConditions', ap.rede);
    await enviar('Network.setUserAgentOverride', { userAgent: ap.agente });
    await enviar('Emulation.setCPUThrottlingRate', { rate: processador });
    const { width, height, deviceScaleFactor, isMobile } = ap.tela;
    await enviar('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: isMobile });
    await enviar('Emulation.setTouchEmulationEnabled', { enabled: true });
    await enviar('Page.enable');
    await enviar('Page.startScreencast', { format: 'jpeg', quality: 40, maxWidth: 240, maxHeight: 480 });
    await recarregar(tabId);
    let r = await medirUmaVez(tabId, 'mobile');
    await enviar('Page.stopScreencast').catch(() => {});
    if (!r.erro) {
      try {
        const [{ result: inicio }] = await chrome.scripting.executeScript({ target: { tabId }, func: () => performance.timeOrigin });
        r = comSpeedIndex(r, speedIndex(await histogramas(capturas), inicio, r.metricas?.find((m) => m.id === 'first-contentful-paint')?.valor), 'mobile');
      } catch { /* sem Speed Index: a nota usa as outras métricas */ }
    }
    r.praticas = resumir(coleta, await imagensDaAba(tabId));
    return r.erro ? { ...r, modo: 'mobile', proprio: true } : { ...r, modo: 'mobile', proprio: true, observacao: ap.observacao.replace('4x', `${processador}x`.replace('.', ',')), processador };
  } finally {
    chrome.debugger.onEvent.removeListener(ouvir);
    await chrome.debugger.detach(alvo).catch(() => {});
  }
}

// Pede a medição de desempenho ao content script da aba (e o injeta, se a aba é anterior à extensão).
// Se a medição começou tarde (a página já estava aberta), recarrega a aba e mede de novo, desde o começo.
async function medirNaAba(tabId, simularCelular) {
  if (simularCelular) return medirComoCelular(tabId);
  let r = await medirUmaVez(tabId);
  if (r?.tarde) {
    await recarregar(tabId);
    r = await medirUmaVez(tabId);
    if (r?.tarde) r.observacao += '; os travamentos do carregamento (TBT) não foram medidos desde o começo';
  }
  // sem o depurador não há acesso ao console: só as imagens
  if (!r.erro) r.praticas = resumir(null, await imagensDaAba(tabId));
  return r;
}

async function imagensDaAba(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: imagensNaPagina });
    return result;
  } catch { return null; }
}

async function medirUmaVez(tabId, aparelho = 'desktop') {
  const pedir = () => chrome.tabs.sendMessage(tabId, { tipo: 'medir', aparelho });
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

// Acessibilidade pelo axe-core, injetado na aba (precisa da página de verdade, depois do JavaScript).
async function acessibilidadeNaAba(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['axe.js'] });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      args: [REGRAS],
      func: rodarAxe,
    });
    return resumirAxe(result);
  } catch (e) {
    return { erro: `não foi possível conferir nesta aba (${e.message})` };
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
  const { recusamRobos, simularCelular } = await lerConfiguracoes();
  const [conferencias, lk, [desempenho, acessibilidade]] = await Promise.all([
    conferirPagina(url, b, { validarHtml }),
    links.conferir([{ url: b.url || url, html: b.html }], recusamRobos),
    // o axe ocupa a página: roda depois da medição de desempenho, para não contar como travamento
    medirNaAba(tabId, simularCelular).then(async (d) => [d, await acessibilidadeNaAba(tabId)]),
  ]);
  Object.assign(p, conferencias);
  p.lighthouse.push(desempenho);
  p.acessibilidade = acessibilidade;
  p.praticas = desempenho.praticas || null;
  delete desempenho.praticas;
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
      const salvo = { estado: 'pronto', url, resultado };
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
