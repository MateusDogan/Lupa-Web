#!/usr/bin/env node
// Auditoria de um site: Lighthouse, HTML, SEO, segurança, conteúdo, arquivos e links. Grava um resumo curto.
import fs from 'node:fs';
import path from 'node:path';
import { lerConfig, sair } from './terminal/config.js';
import * as chrome from './terminal/chrome.js';
import * as lighthouse from './terminal/lighthouse.js';
import * as html from './lib/html.js';
import { ler } from './lib/dom.js';
import * as seo from './lib/seo.js';
import * as seguranca from './lib/seguranca.js';
import * as conteudo from './lib/conteudo.js';
import * as recursos from './lib/recursos.js';
import * as links from './lib/links.js';
import { descobrir } from './lib/descobrir.js';
import * as relatorio from './lib/relatorio.js';
import { certificado } from './terminal/certificado.js';

async function main() {
  const cfg = lerConfig(process.argv.slice(2));
  const ch = chrome.encontrar();
  if (ch.erro) console.warn(`Aviso: ${ch.erro}. O Lighthouse será pulado.`);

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
  const baixadas = await Promise.all(urls.map((u) => html.baixar(u)));
  resultado.paginas = urls.map((url, i) => (baixadas[i].erro ? { url, erro: baixadas[i].erro, lighthouse: [] } : { url, lighthouse: [] }));

  // Três frentes ao mesmo tempo: links, conferências sem Chrome e Lighthouse.
  // O Lighthouse roda uma execução por vez, para uma medição não atrapalhar a outra.
  const frenteLinks = links.conferir(
    resultado.paginas.flatMap((p, i) => (p.erro ? [] : [{ url: baixadas[i].url || p.url, html: baixadas[i].html }])), cfg.recusamRobos).then((r) => { resultado.links = r; console.log('Links conferidos.'); });

  const frenteConferencias = (async () => {
    for (const [i, p] of resultado.paginas.entries()) {
      if (p.erro) continue;
      const b = baixadas[i];
      const doc = ler(b.html);
      const pagina = { url: b.url || p.url, headers: b.headers, ms: b.ms, html: b.html };
      [p.html, p.seo, p.seguranca, p.conteudo, p.arquivos] = await Promise.all([
        html.validar(b.html), seo.conferir(p.url, doc), seguranca.conferir(pagina, doc, { certificado }),
        conteudo.conferir(doc), recursos.conferir(pagina, doc),
      ]);
    }
    console.log('Conferências de HTML, SEO, segurança, conteúdo e arquivos concluídas.');
  })();

  const frenteLighthouse = (async () => {
    if (ch.erro) return;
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
  })();

  await Promise.all([frenteLinks, frenteConferencias, frenteLighthouse]);

  const texto = relatorio.markdown(resultado, { detalhado: cfg.detalhado });
  fs.writeFileSync(path.join(pasta, 'resumo.md'), texto);
  fs.writeFileSync(path.join(pasta, 'resultado.json'), JSON.stringify(resultado, null, 2));
  console.log('\n' + texto);
  console.log(`Resumo, resultado.json e relatórios completos em: ${pasta}`);
}

main().catch((e) => sair(e.stack || e.message));
