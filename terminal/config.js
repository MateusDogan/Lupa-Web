// Lê os argumentos da linha de comando e o qa.config.json. Em caso de erro, encerra com uma mensagem clara.
import fs from 'node:fs';
import path from 'node:path';

const AJUDA = `lupa-web: auditoria de qualidade de um site

Uso:
  lupa-web <endereço> [outras páginas...] [opções]
  lupa-web                      (lê as páginas do qa.config.json)

Opções:
  --lighthouse         usa o Lighthouse no lugar da medição própria (mais lento,
                       com os relatórios HTML completos)
  --site               descobre e audita as outras páginas do site (sitemap ou links internos)
  --config <arquivo>   arquivo de configuração (padrão: qa.config.json, se existir)
  --saida <pasta>      onde gravar os relatórios (padrão: ./relatorios)
  -h, --help           mostra esta ajuda
  -v, --version        mostra a versão

Para cada página: desempenho no celular e no computador, medido no Chrome
simulando um celular lento como o Lighthouse; acessibilidade pelo axe-core;
validação do HTML, SEO e redes sociais, segurança, conteúdo e arquivos
(compressão, cache, tempo).
No fim, a conferência dos links. Grava <saida>/<site>/resumo.md e resultado.json.

O resumo mostra só o que pede ação; use "detalhado": true no qa.config.json
para ver tudo. O resultado.json sempre traz tudo.

A medição roda 3 vezes e usa a mediana. Para mudar, use "execucoes" (1 a 10)
e "calculo" ("mediana" ou "media") no qa.config.json.

Precisa do Google Chrome (ou Chromium). Se ele estiver num lugar fora do comum,
indique o caminho na variável CHROME_PATH. Sem Chrome, o resto da auditoria roda
e o resumo traz uma estimativa de desempenho.`;

function sair(msg) { console.error(`Erro: ${msg}`); process.exit(1); }

const OPCOES_COM_VALOR = ['--config', '--saida'];
const OPCOES_SEM_VALOR = ['--site', '--lighthouse'];

function lerConfig(args) {
  if (args.includes('-h') || args.includes('--help')) { console.log(AJUDA); process.exit(0); }
  if (args.includes('-v') || args.includes('--version')) { console.log(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version); process.exit(0); }

  const opcoes = {};
  const urls = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (OPCOES_COM_VALOR.includes(a)) {
      if (!args[i + 1]) sair(`${a} precisa de um valor`);
      opcoes[a.slice(2)] = args[++i];
    } else if (OPCOES_SEM_VALOR.includes(a)) opcoes[a.slice(2)] = true;
    else if (a.startsWith('-')) sair(`opção desconhecida: ${a} (veja lupa-web --help)`);
    else urls.push(a);
  }

  const arquivo = opcoes.config || (fs.existsSync('qa.config.json') ? 'qa.config.json' : null);
  let config = {};
  if (arquivo) {
    if (!fs.existsSync(arquivo)) sair(`arquivo de configuração não encontrado: ${arquivo}`);
    try { config = JSON.parse(fs.readFileSync(arquivo, 'utf8')); }
    catch (e) { sair(`${arquivo} não é um JSON válido: ${e.message}`); }
  }

  const paginas = urls.length ? urls : (config.paginas || []);
  if (!paginas.length) { console.log(AJUDA); process.exit(1); }
  for (const u of paginas) {
    if (!/^https?:\/\//.test(u)) sair(`endereço inválido: ${u} (comece com http:// ou https://)`);
    try { new URL(u); } catch { sair(`endereço inválido: ${u}`); }
  }

  const aparelhos = config.aparelhos || ['mobile', 'desktop'];
  if (!Array.isArray(aparelhos) || !aparelhos.length) sair('"aparelhos" deve ser uma lista, como ["mobile", "desktop"]');
  for (const a of aparelhos) if (!['mobile', 'desktop'].includes(a)) sair(`aparelho inválido em "aparelhos": ${a} (use mobile ou desktop)`);

  const execucoes = config.execucoes ?? 3;
  if (!Number.isInteger(execucoes) || execucoes < 1 || execucoes > 10) sair(`"execucoes" deve ser um número inteiro de 1 a 10 (veio ${JSON.stringify(execucoes)})`);
  const calculo = config.calculo ?? 'mediana';
  if (!['mediana', 'media'].includes(calculo)) sair(`"calculo" deve ser "mediana" ou "media" (veio ${JSON.stringify(calculo)})`);
  const descobrir = opcoes.site || config.descobrir === true;
  const limitePaginas = config.limitePaginas ?? 20;
  if (!Number.isInteger(limitePaginas) || limitePaginas < 1) sair(`"limitePaginas" deve ser um número inteiro a partir de 1 (veio ${JSON.stringify(limitePaginas)})`);

  return {
    paginas,
    aparelhos,
    execucoes,
    calculo,
    descobrir,
    limitePaginas,
    lighthouse: opcoes.lighthouse || config.lighthouse === true,
    detalhado: config.detalhado === true,
    recusamRobos: config.recusamRobos || ['linkedin.com', 'instagram.com'],
    saida: path.resolve(opcoes.saida || config.saida || 'relatorios'),
  };
}

export { lerConfig, sair };
