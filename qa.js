#!/usr/bin/env node
// Auditoria de um site: desempenho e acessibilidade no Chrome (ou Lighthouse), HTML, SEO, segurança, conteúdo, arquivos e links. Grava um resumo curto.
import fs from 'node:fs';
import path from 'node:path';
import { lerConfig, sair } from './terminal/config.js';
import * as chrome from './terminal/chrome.js';
import * as lighthouse from './terminal/lighthouse.js';
import * as navegador from './terminal/navegador.js';
import * as html from './lib/html.js';
import { baixar } from './lib/rede.js';
import { conferirPagina } from './lib/auditoria.js';
import * as links from './lib/links.js';
import { descobrir } from './lib/descobrir.js';
import * as relatorio from './lib/relatorio.js';
import { certificado } from './terminal/certificado.js';

async function main() {
  const cfg = lerConfig(process.argv.slice(2));
  const ch = chrome.encontrar();
  if (ch.erro) console.warn(`Aviso: ${ch.erro}. As medições no Chrome serão puladas.`);

  const resultado = { data: new Date().toISOString(), chrome: { versao: null, erro: ch.erro || null }, paginas: [], links: null };

  let urls = cfg.paginas;
  if (cfg.descobrir) {
    console.log(`Procurando as páginas do site (até ${cfg.limitePaginas})...`);
    const d = await descobrir(urls[0], cfg.limitePaginas);
    urls = [...new Set([...urls, ...d.paginas])].slice(0, Math.max(cfg.limitePaginas, cfg.paginas.length));
    resultado.descoberta = { origem: d.origem, total: d.total };
    console.log(`  ${urls.length} página(s) pelo ${d.origem === 'sitemap' ? 'sitemap' : 'caminho dos links'}`);
  }

  const pasta = path.join(cfg.saida, new URL(urls[0]).host.replace(/[^\w.-]/g, '_'));
  fs.mkdirSync(pasta, { recursive: true });

  console.log(`Baixando ${urls.length} página(s)...`);
  const baixadas = await Promise.all(urls.map((u) => baixar(u)));
  resultado.paginas = urls.map((url, i) => (baixadas[i].erro ? { url, erro: baixadas[i].erro, lighthouse: [] } : { url, lighthouse: [] }));

  // Três frentes ao mesmo tempo: links, conferências sem Chrome e as medições no Chrome.
  // As medições rodam uma por vez, para uma não atrapalhar a outra.
  const frenteLinks = links.conferir(
    resultado.paginas.flatMap((p, i) => (p.erro ? [] : [{ url: baixadas[i].url || p.url, html: baixadas[i].html }])), cfg.recusamRobos).then((r) => { resultado.links = r; console.log('Links conferidos.'); });

  const frenteConferencias = (async () => {
    for (const [i, p] of resultado.paginas.entries()) {
      if (p.erro) continue;
      Object.assign(p, await conferirPagina(p.url, baixadas[i], { validarHtml: html.validar, certificado }));
    }
    console.log('Conferências de HTML, SEO, segurança, conteúdo e arquivos concluídas.');
  })();

  const frenteChrome = (async () => {
    if (ch.erro) return;
    if (cfg.lighthouse) {
      for (const [i, p] of resultado.paginas.entries()) {
        if (p.erro) continue;
        for (const modo of cfg.aparelhos) {
          const r = await lighthouse.rodarVarias(p.url, modo, path.join(pasta, `p${i + 1}-${modo}`),
            { execucoes: cfg.execucoes, calculo: cfg.calculo, chrome: ch.caminho },
            (k) => console.log(`Lighthouse ${modo} ${k}/${cfg.execucoes}: ${p.url}`));
          p.lighthouse.push(r);
          if (!resultado.chrome.versao && r.versaoChrome) resultado.chrome.versao = r.versaoChrome;
        }
      }
      return;
    }
    // a medição espera as outras frentes: em paralelo, os downloads delas deixaram as notas instáveis
    await Promise.all([frenteLinks, frenteConferencias]);
    let nav;
    try {
      nav = await navegador.abrir(ch.caminho);
    } catch (e) {
      resultado.chrome.erro = `o Chrome não abriu (${e.message.split('\n')[0]})`;
      return;
    }
    try {
      resultado.chrome.versao = (await nav.version()).match(/\/(\d+)/)?.[1] || null;
      for (const p of resultado.paginas) {
        if (p.erro) continue;
        for (const [j, modo] of cfg.aparelhos.entries()) {
          const r = await navegador.auditar(nav, p.url, modo, { execucoes: cfg.execucoes, calculo: cfg.calculo, comAxe: j === 0 },
            (k) => console.log(`Medindo ${modo === 'mobile' ? 'celular' : 'computador'} ${k}/${cfg.execucoes}: ${p.url}`));
          p.lighthouse.push(r.desempenho);
          if (j === 0) { p.acessibilidade = r.acessibilidade; p.praticas = r.praticas; }
        }
      }
    } finally {
      await nav.close();
    }
  })();

  await Promise.all([frenteLinks, frenteConferencias, frenteChrome]);

  const texto = relatorio.markdown(resultado, { detalhado: cfg.detalhado });
  fs.writeFileSync(path.join(pasta, 'resumo.md'), texto);
  fs.writeFileSync(path.join(pasta, 'resultado.json'), JSON.stringify(resultado, null, 2));
  console.log('\n' + texto);
  console.log(`Resumo${cfg.lighthouse ? ', resultado.json e relatórios do Lighthouse' : ' e resultado.json'} em: ${pasta}`);
}

main().catch((e) => sair(e.stack || e.message));
