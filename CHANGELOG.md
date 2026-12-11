# Changelog

Versões seguem o [versionamento semântico](https://semver.org/lang/pt-BR/).


## 2.5.0

- Notas mais estáveis: uma carga de aquecimento antes de medir (no IGA, o mobile foi de 58–68 para 95, igual nas três execuções).
- A lentidão do processador se ajusta ao computador, medido como o Lighthouse (BenchmarkIndex).
- Melhores práticas com os critérios do Lighthouse que precisam do Chrome: erros no console, recursos descontinuados, problemas apontados pelo Chrome, proporção e resolução das imagens.
- Arquivos baixados uma vez só, compartilhados entre a conferência de arquivos e a de links; âncoras calculadas uma vez por página.

## 2.4.0

- Extensão: interruptor "Simular mobile" na tela inicial e no cabeçalho, sem precisar abrir as opções.
- Tela inicial redesenhada: ícone, uma linha sobre o que é conferido e o botão de auditar.

## 2.3.0

- Painel da extensão redesenhado: sem cartões, emojis e legenda; notas menores, endereço no cabeçalho e downloads no rodapé.
- Mais texto só no que pede ação: erros e avisos têm título e explicação; informações ficam discretas ou recolhidas.
- Categoria sem problema aparece só na nota; quando nada pede ação, uma linha só.

## 2.2.0

- Extensão: simula um celular lento como o terminal (tela de celular, processador 4x mais lento e internet 4G lenta), pelo depurador do Chrome. Pode ser desligado nas opções.
- As condições de cada aparelho ficam em `lib/aparelhos.js`, usadas pelo terminal e pela extensão.

## 2.1.1

- Extensão: se a página já estava aberta antes da extensão, ela recarrega a aba e mede desde o começo, em vez de pedir para recarregar.
- Aviso de desempenho da extensão mais curto.

## 2.1.0

- O terminal usa o mesmo código da extensão: desempenho medido no Chrome e acessibilidade pelo axe-core, sem Lighthouse.
- Celular lento simulado como o Lighthouse: tela de 412 px, processador 4x mais lento e internet 4G lenta; computador com banda larga.
- `--lighthouse` (ou `"lighthouse": true`) volta a usar o Lighthouse, com os relatórios HTML completos.
- A medição própria espera os links e as conferências terminarem, para não disputar a internet.

## 2.0.5

- Ícone igual em todo lugar: só a lupa azul, também na lista de extensões e no README. Um desenho só, em `extensao/icones/icone.svg`.

## 2.0.4

- Ícone mais visível na barra do Chrome: em 16 e 32 px, só a lupa, grande e com traço grosso (`extensao/icones/icone-pequeno.svg`); o desenho com o anel continua em 48 e 128 px.
- README com o ícone.

## 2.0.3

- Ícone novo: lupa azul dentro de um anel azul em 4 partes (as 4 notas), com fundo transparente.

## 2.0.2

- Ícone redesenhado: fundo transparente, lupa no centro e círculo de nota maior e mais fino.

## 2.0.1

- Ícone próprio da extensão (barra do Chrome, `chrome://extensions` e topo do painel), desenhado em `extensao/icones/icone.svg`. Para gerar os PNGs de novo depois de mudar o desenho: `npm.cmd run icones`.

## 2.0.0

- **Resumo no formato do Lighthouse**: tabela com as notas de Desempenho, Acessibilidade, Melhores práticas e SEO (celular e computador) e, embaixo, só as categorias com algo a corrigir. Os problemas do Lighthouse e das conferências próprias ficam juntos na categoria certa, sem repetição. A seção "Site" virou "Todo o site".
- **Extensão com design novo**: notas em círculos como no Lighthouse, um cartão por categoria com problemas e "Sem problemas" para o resto.
- **Extensão com as quatro notas**: acessibilidade pelo axe-core (o motor do Lighthouse, com os mesmos pesos); Melhores práticas e SEO pelas conferências próprias, com os pesos do Lighthouse.
- Sem Chrome, o terminal também mostra as notas próprias de Melhores práticas e SEO.
- Conferências novas: `<!doctype html>`, codificação de caracteres, redirecionamento de http para https, links com texto genérico ("clique aqui") e links que os buscadores não conseguem seguir.
- Cada item das conferências tem um `id` no `resultado.json`.
- O TBT medido na aba só conta o carregamento (até 5 s depois da carga).
- axe-core como dependência de desenvolvimento (vai só dentro da extensão). A extensão é montada compactada (minificada).

## 1.9.0

- Extensão: resumo formatado no painel (títulos, ícones, notas em destaque, links clicáveis).
- Extensão: botões **Baixar resumo.md**, **Baixar resultado.json** e **Abrir em uma aba**.
- Extensão: página de opções (⚙) com o resumo detalhado e os sites que recusam robôs; as mudanças valem na hora.
- README: instalação com `npm.cmd`, para quando o PowerShell bloqueia scripts.

## 1.8.0

- **Extensão do Chrome (em construção)**: pasta `extensao/`, montada com `npm run extensao` em `extensao/pronta/` e instalada pela pasta (Modo do desenvolvedor). Audita a página aberta com o mesmo núcleo do terminal; o desempenho vem da medição na aba.
- Na extensão, o html-validate roda numa página isolada (sandbox), porque gera código em tempo de execução e o Chrome proíbe isso no resto da extensão.
- `lib/auditoria.js`: conferências de uma página, usadas pelo terminal e pela extensão.
- `baixar` foi de `lib/html.js` para `lib/rede.js`; `lib/html.js` só valida.

## 1.7.1

- A seção fixa "Conferir à mão" (teclado, leitor de tela, celular) saiu dos resumos. No detalhado, os itens que o Lighthouse pede para conferir à mão continuam, com título próprio.

## 1.7.0

- Novo `lib/desempenho.js`, para a extensão: mede FCP, LCP, CLS e TBT na própria aba e calcula a nota de desempenho com as curvas e os pesos do Lighthouse 13 (conferido contra a fórmula do próprio Lighthouse, sem diferenças). O Speed Index não é medido e seu peso é redistribuído.
- O resumo mostra observações de medições que não são do Lighthouse.
- Roadmap: o passo 8 passa a ser instalar a extensão pela pasta, sem publicar.

## 1.6.2

- esbuild como dependência de desenvolvimento, para empacotar o núcleo para o navegador (não é instalado por quem usa o `qa-site`).
- Núcleo testado num navegador: validação de HTML e conteúdo com os mesmos resultados do terminal.

## 1.6.1

- A validação de HTML usa a versão para navegador do html-validate, que também roda no Node; os resultados não mudam.

## 1.6.0

- Núcleo separado do terminal: `lib/` não usa nada exclusivo do Node e pode ser aproveitado numa extensão; configuração, Chrome, Lighthouse e certificado foram para `terminal/`.
- Módulos padrão (ESM, `import`/`export`) no lugar de `require`.
- O uso no terminal não muda.

## 1.5.0

- Verificador de links próprio no lugar do linkinator: confere links, imagens, scripts, estilos e iframes com HEAD (e GET quando o servidor não aceita HEAD), oito por vez.
- Novo: âncoras quebradas (`#secao` que não existe na página).
- Uma dependência a menos (de 143 para 110 pacotes instalados).
- Funções comuns em `lib/util.js`; relatório sem trechos repetidos.

## 1.4.1 — 10/12/2026

- Corrigido: no resumo compacto, uma métrica fora do verde aparecia duas vezes.

## 1.4.0 — 10/12/2026

### Mudou
- O resumo padrão mostra só o que pede ação:
  - os itens ok viram uma linha "Sem problemas";
  - as métricas só aparecem quando não estão verdes, explicadas em palavras simples;
  - saíram a nota de "Navegação agêntica", os diagnósticos do Lighthouse sem economia estimada e as linhas informativas;
  - o desktop mostra só as notas quando não é pior que o celular;
  - as notas de cada execução só aparecem quando variam mais de 5 pontos.
- Itens do site todo (robots.txt, sitemap, certificado, cabeçalhos) aparecem uma vez só, na seção "Site". O que a hospedagem impede de corrigir (como o cache curto do GitHub Pages) vira um bloco "Limitações da hospedagem".
- "Arquivos mais lentos" passou a ser só informação.

### Novo
- `"detalhado": true` no `qa.config.json` mostra o resumo completo, como antes.

## 1.3.0 — 10/12/2026

### Removido
- Modo de Chrome em versão fixa (`"chrome": "fixo"` e `--instalar-chrome`) e a dependência `@puppeteer/browsers`. A ferramenta usa o Chrome instalado ou o indicado em `CHROME_PATH`.

## 1.2.0 — 10/12/2026

### Novo
- Conferências sem Chrome, em cada página:
  - **SEO e redes sociais**: título, descrição, idioma, viewport, canonical, Open Graph (e se a imagem abre), twitter:card, favicon, robots.txt, sitemap.xml e schema.org (JSON-LD).
  - **Segurança**: HTTPS, vencimento do certificado, cabeçalhos de segurança e conteúdo misto.
  - **Conteúdo**: imagens sem `alt` ou sem `width`/`height`, h1, ordem dos títulos, títulos vazios e `target="_blank"` sem `noopener`.
  - **Arquivos**: tempo de resposta, arquivos que não abrem, compressão, cache, peso, arquivos que seguram a primeira exibição e endereços dentro do CSS (`url(...)`, `@import`).
- **Métricas principais** do Lighthouse com cor (FCP, LCP, TBT, CLS, SI).
- **Itens de acessibilidade para conferir à mão**, traduzidos, na seção "Conferir à mão".
- **Estimativa de desempenho sem Chrome**: quando o Lighthouse não roda, o resumo traz uma nota aproximada calculada a partir dos arquivos.
- **Site inteiro**: `--site` (ou `"descobrir": true`) encontra as páginas pelo sitemap ou seguindo os links internos, até `limitePaginas`.
- **`resultado.json`** ao lado do `resumo.md`, com tudo o que foi medido.
- **Chrome em versão fixa**: `"chrome": "fixo"` usa o Chrome for Testing baixado com `qa-site --instalar-chrome`.

### Mudou
- Links, conferências e Lighthouse rodam ao mesmo tempo. O Lighthouse continua rodando uma execução por vez, para não atrapalhar a medição.
- `CHROME_PATH` apontando para um arquivo inexistente agora gera aviso claro.

## 1.1.0 — 10/12/2026

### Novo
- O Lighthouse roda várias vezes e combina as notas: `"execucoes"` (1 a 10, padrão 3) e `"calculo"` (`"mediana"` ou `"media"`).
- O resumo mostra as notas de cada execução quando elas variam.

### Mudou
- Código separado em módulos na pasta `lib/`.

## 1.0.0 — 10/12/2026

- Primeira versão pública: Lighthouse (celular e desktop), validação de HTML e conferência de links, com resumo em português.
- Configuração opcional em `qa.config.json`, `--help`, `--version`, `--config`, `--saida` e mensagens de erro claras.
