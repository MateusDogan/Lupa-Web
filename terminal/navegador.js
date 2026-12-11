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
import { histogramas, speedIndex } from '../lib/speedindex.js';
import { comSpeedIndex } from '../lib/desempenho.js';
import { APARELHOS } from '../lib/aparelhos.js';
import { ATIVAR, EVENTOS, anotar, novaColeta, imagensNaPagina, resumir } from '../lib/praticas.js';
import { indiceDeVelocidade, lentidaoDoCelular } from '../lib/velocidade.js';

const require = createRequire(import.meta.url);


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
async function medirUmaVez(navegador, url, modo, { comAxe, processador, aquecimento = false }) {
  const ap = APARELHOS[modo];
  const contexto = await navegador.createBrowserContext();
  try {
    const pagina = await contexto.newPage();
    await pagina.setViewport(ap.tela);
    if (ap.agente) await pagina.setUserAgent(ap.agente);
    const cdp = await pagina.createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', ap.rede);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: processador });
    await pagina.evaluateOnNewDocument(scripts.medidor);
    // erros, recursos descontinuados e problemas que o Chrome aponta, só na carga que também roda o axe
    const coleta = comAxe ? novaColeta() : null;
    if (coleta) {
      for (const m of ATIVAR) await cdp.send(m);
      for (const ev of EVENTOS) cdp.on(ev, (p) => anotar(ev, p, coleta));
    }

    // capturas da tela durante a carga, para o Speed Index
    const capturas = [];
    cdp.on('Page.screencastFrame', (f) => {
      capturas.push({ t: f.metadata.timestamp * 1000, jpeg: f.data });
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send('Page.enable');
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 40, maxWidth: 240, maxHeight: 480 });

    const resposta = await pagina.goto(url, { waitUntil: 'load', timeout: 120000 });
    if (resposta && !resposta.ok()) return { erro: `a página respondeu ${resposta.status()}` };
    let r = await pagina.evaluate((aparelho) => globalThis.__lupaMedir(globalThis.__lupaDados, { aparelho }), modo);
    await cdp.send('Page.stopScreencast').catch(() => {});
    if (!aquecimento) {
      const inicio = await pagina.evaluate(() => performance.timeOrigin);
      r = comSpeedIndex(r, speedIndex(await calcular(navegador, capturas), inicio, r.metricas?.find((m) => m.id === 'first-contentful-paint')?.valor), modo);
    }

    let acessibilidade = null;
    let praticas = null;
    if (comAxe) {
      praticas = resumir(coleta, await pagina.evaluate(imagensNaPagina).catch(() => null));
      // sem a lentidão, para não demorar à toa (o resultado do axe não depende dela)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      try {
        await pagina.evaluate(scripts.axe);
        acessibilidade = resumirAxe(await pagina.evaluate(rodarAxe, REGRAS));
      } catch (e) {
        acessibilidade = { erro: `não foi possível conferir (${e.message})` };
      }
    }
    return { ...r, acessibilidade, praticas };
  } catch (e) {
    return { erro: e.message.split('\n')[0] };
  } finally {
    await contexto.close().catch(() => {});
  }
}

// Histogramas das capturas, calculados numa página em branco (o Node não decodifica JPEG sozinho)
async function calcular(navegador, capturas) {
  if (!capturas.length) return [];
  const pagina = await navegador.newPage();
  try { return await pagina.evaluate(histogramas, capturas); } catch { return []; } finally { await pagina.close(); }
}

// Índice de velocidade do processador desta máquina (medido uma vez, numa página em branco).
let indice;
async function velocidade(navegador) {
  if (indice !== undefined) return indice;
  const pagina = await navegador.newPage();
  try { indice = await pagina.evaluate(indiceDeVelocidade); } catch { indice = null; } finally { await pagina.close(); }
  return indice;
}

// Mede n vezes e combina (mediana ou média), como o terminal faz com o Lighthouse.
// O axe roda só na primeira carga: devolve { desempenho, acessibilidade }.
async function auditar(navegador, url, modo, { execucoes: n, calculo, comAxe }, aoRodar = () => {}) {
  const processador = modo === 'mobile' ? lentidaoDoCelular(await velocidade(navegador)) : APARELHOS[modo].processador;
  // aquecimento: a primeira carga paga a busca do endereço (DNS) e as conexões; não conta
  await medirUmaVez(navegador, url, modo, { comAxe: false, processador: 1, aquecimento: true });
  const execs = [];
  for (let k = 1; k <= n; k++) {
    aoRodar(k);
    execs.push(await medirUmaVez(navegador, url, modo, { comAxe: comAxe && k === 1, processador }));
  }
  const acessibilidade = execs[0].acessibilidade ?? null;
  const praticas = execs[0].praticas ?? null;
  const ok = execs.filter((e) => !e.erro);
  if (!ok.length) return { desempenho: { modo, proprio: true, erro: execs[execs.length - 1].erro }, acessibilidade, praticas };

  const valores = ok.map((e) => e.notas[0].nota).filter((x) => x !== null);
  const metricas = ok[0].metricas.map((m) => {
    const daMetrica = ok.map((e) => e.metricas.find((x) => x.id === m.id)).filter(Boolean);
    return { ...m, valor: combinar(daMetrica.map((x) => x.valor), calculo), pontuacao: combinar(daMetrica.map((x) => x.pontuacao), calculo) };
  });
  return {
    desempenho: {
      modo, proprio: true,
      observacao: APARELHOS[modo].observacao.replace('4x', `${processador}x`.replace('.', ',')),
      processador,
      execucoes: { total: n, ok: ok.length, calculo },
      notas: [{ id: 'performance', titulo: 'Desempenho', nota: valores.length ? Math.round(combinar(valores, calculo)) : null, valores }],
      metricas, problemas: [],
    },
    acessibilidade,
    praticas,
  };
}

export { abrir, auditar };
