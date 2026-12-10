// Auditoria no Chrome sem Lighthouse, com o mesmo código da extensão: desempenho medido na página
// (lib/desempenho.js) e acessibilidade pelo axe-core (lib/acessibilidade.js).
//
// Para o resultado ser parecido com o do Lighthouse, o Chrome simula as mesmas condições:
// - celular: tela de 412 px, processador 4x mais lento e internet 4G lenta (150 ms, 1,6 Mbit/s);
// - computador: tela de 1350 px, processador normal e banda larga (40 ms, 10 Mbit/s).
// O Lighthouse calcula a lentidão; aqui ela é aplicada de verdade, como no modo "devtools" dele,
// que usa os mesmos números ajustados (latência x3,75 e velocidade x0,9).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import * as esbuild from 'esbuild';
import { REGRAS, resumirAxe, rodarAxe } from '../lib/acessibilidade.js';
import { combinar } from '../lib/util.js';

const require = createRequire(import.meta.url);

const kbps = (k) => (k * 1024) / 8; // em bytes por segundo, como o Chrome pede
const APARELHOS = {
  mobile: {
    tela: { width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true },
    agente: 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36',
    rede: { offline: false, latency: 150 * 3.75, downloadThroughput: kbps(1638.4 * 0.9), uploadThroughput: kbps(750 * 0.9) },
    processador: 4,
    observacao: 'medido simulando um celular lento, como o Lighthouse (processador 4x mais lento e internet 4G lenta)',
  },
  desktop: {
    tela: { width: 1350, height: 940, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
    agente: null,
    rede: { offline: false, latency: 40 * 3.75, downloadThroughput: kbps(10240 * 0.9), uploadThroughput: kbps(10240 * 0.9) },
    processador: 1,
    observacao: 'medido simulando um computador com banda larga, como o Lighthouse',
  },
};

// O código que roda na página, montado uma vez: medição de desempenho e axe em português.
let scripts;
async function montarScripts() {
  const medidor = await esbuild.build({
    stdin: {
      contents: "import { iniciar, medir } from './lib/desempenho.js'; globalThis.__lupaDados = iniciar(); globalThis.__lupaMedir = medir;",
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
    },
    bundle: true, format: 'iife', write: false,
  });
  const ptBR = require('axe-core/locales/pt_BR.json');
  return {
    medidor: medidor.outputFiles[0].text,
    axe: `${require('axe-core').source}\naxe.configure({ locale: ${JSON.stringify(ptBR)} }); globalThis.__qaAxe = axe;`,
  };
}

async function abrir(caminho) {
  scripts ??= await montarScripts();
  return puppeteer.launch({ executablePath: caminho, headless: true, args: ['--no-first-run', '--no-default-browser-check'] });
}

// Uma carga da página: perfil limpo (sem cache), com a lentidão do aparelho.
async function medirUmaVez(navegador, url, modo, { comAxe }) {
  const ap = APARELHOS[modo];
  const contexto = await navegador.createBrowserContext();
  try {
    const pagina = await contexto.newPage();
    await pagina.setViewport(ap.tela);
    if (ap.agente) await pagina.setUserAgent(ap.agente);
    const cdp = await pagina.createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', ap.rede);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: ap.processador });
    await pagina.evaluateOnNewDocument(scripts.medidor);

    const resposta = await pagina.goto(url, { waitUntil: 'load', timeout: 120000 });
    if (resposta && !resposta.ok()) return { erro: `a página respondeu ${resposta.status()}` };
    const r = await pagina.evaluate((aparelho) => globalThis.__lupaMedir(globalThis.__lupaDados, { aparelho }), modo);

    let acessibilidade = null;
    if (comAxe) {
      // sem a lentidão, para não demorar à toa (o resultado do axe não depende dela)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      try {
        await pagina.evaluate(scripts.axe);
        acessibilidade = resumirAxe(await pagina.evaluate(rodarAxe, REGRAS));
      } catch (e) {
        acessibilidade = { erro: `não foi possível conferir (${e.message})` };
      }
    }
    return { ...r, acessibilidade };
  } catch (e) {
    return { erro: e.message.split('\n')[0] };
  } finally {
    await contexto.close().catch(() => {});
  }
}

// Mede n vezes e combina (mediana ou média), como o terminal faz com o Lighthouse.
// O axe roda só na primeira carga: devolve { desempenho, acessibilidade }.
async function auditar(navegador, url, modo, { execucoes: n, calculo, comAxe }, aoRodar = () => {}) {
  const execs = [];
  for (let k = 1; k <= n; k++) {
    aoRodar(k);
    execs.push(await medirUmaVez(navegador, url, modo, { comAxe: comAxe && k === 1 }));
  }
  const acessibilidade = execs[0].acessibilidade ?? null;
  const ok = execs.filter((e) => !e.erro);
  if (!ok.length) return { desempenho: { modo, proprio: true, erro: execs[execs.length - 1].erro }, acessibilidade };

  const valores = ok.map((e) => e.notas[0].nota).filter((x) => x !== null);
  const metricas = ok[0].metricas.map((m) => {
    const daMetrica = ok.map((e) => e.metricas.find((x) => x.id === m.id)).filter(Boolean);
    return { ...m, valor: combinar(daMetrica.map((x) => x.valor), calculo), pontuacao: combinar(daMetrica.map((x) => x.pontuacao), calculo) };
  });
  return {
    desempenho: {
      modo, proprio: true,
      observacao: APARELHOS[modo].observacao,
      execucoes: { total: n, ok: ok.length, calculo },
      notas: [{ id: 'performance', titulo: 'Desempenho', nota: valores.length ? Math.round(combinar(valores, calculo)) : null, valores }],
      metricas, problemas: [],
    },
    acessibilidade,
  };
}

export { abrir, auditar };
