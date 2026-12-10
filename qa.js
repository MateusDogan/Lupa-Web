#!/usr/bin/env node
// Auditoria de um site: Lighthouse (celular e desktop), HTML e links. Grava um resumo curto.
const fs = require('node:fs');
const path = require('node:path');
const { lerConfig, sair } = require('./lib/config');
const lighthouse = require('./lib/lighthouse');
const html = require('./lib/html');
const links = require('./lib/links');
const relatorio = require('./lib/relatorio');

async function main() {
  const cfg = lerConfig(process.argv.slice(2));

  const temChrome = lighthouse.temChrome();
  if (!temChrome) console.warn('Aviso: Chrome não encontrado. Instale o Google Chrome ou indique o caminho em CHROME_PATH. O Lighthouse será pulado.');

  const pasta = path.join(cfg.saida, new URL(cfg.paginas[0]).host.replace(/[^\w.-]/g, '_'));
  fs.mkdirSync(pasta, { recursive: true });

  const resultado = { data: new Date(), paginas: [], links: null };
  for (const [i, url] of cfg.paginas.entries()) {
    console.log(`Auditando ${url}`);
    const pagina = { url, lighthouse: [] };
    resultado.paginas.push(pagina);

    const { html: conteudo, erro } = await html.baixar(url);
    if (erro) { pagina.erro = erro; continue; }

    if (temChrome) {
      for (const modo of cfg.aparelhos) {
        pagina.lighthouse.push(lighthouse.rodarVarias(url, modo, path.join(pasta, `p${i + 1}-${modo}`),
          cfg.execucoes, cfg.calculo, (k) => console.log(`  Lighthouse ${modo} ${k}/${cfg.execucoes}...`)));
      }
    } else pagina.semChrome = true;

    pagina.html = await html.validar(conteudo);
  }

  console.log('Conferindo links...');
  resultado.links = await links.conferir(cfg.paginas, cfg.recusamRobos);

  const texto = relatorio.markdown(resultado);
  fs.writeFileSync(path.join(pasta, 'resumo.md'), texto);
  console.log('\n' + texto);
  console.log(`Resumo e relatórios completos em: ${pasta}`);
}

main().catch((e) => sair(e.message));
