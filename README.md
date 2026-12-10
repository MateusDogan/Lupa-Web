<p align="center"><img src="extensao/icones/icone-128.png" width="96" alt="Ícone do lupa-web: lupa azul dentro de um anel em 4 partes"></p>

# lupa-web

Auditoria de qualidade de um site, com um resumo curto em português. Para cada página:

- **Lighthouse** no celular e no desktop: notas de desempenho, acessibilidade, práticas recomendadas e SEO, métricas principais (FCP, LCP, TBT, CLS, SI) e a lista do que melhorar. Roda 3 vezes e usa a mediana;
- **HTML**: validação com o html-validate;
- **SEO e redes sociais**: título, descrição, canonical, Open Graph, favicon, robots.txt, sitemap e schema.org;
- **segurança**: HTTPS, vencimento do certificado, cabeçalhos de segurança e conteúdo misto;
- **conteúdo**: imagens sem `alt` ou sem tamanho, h1 e ordem dos títulos;
- **arquivos**: tempo de resposta, compressão, cache, peso e endereços dentro do CSS.

No fim, confere os **links**, arquivos e âncoras (`#secao`) com código próprio, separando os quebrados das redes sociais que só recusam robôs.

A ferramenta só mede, não altera o site.

## Requisitos

- Node.js 20 ou mais novo
- Google Chrome ou Chromium. Se estiver num lugar fora do comum, indique o caminho:

  ```powershell
  $env:CHROME_PATH = "C:\caminho\para\chrome.exe"
  ```

  Sem Chrome, a ferramenta avisa, pula o Lighthouse e faz o resto. No lugar das notas, o resumo traz uma estimativa de desempenho calculada a partir dos arquivos.

## Instalação

```powershell
git clone https://github.com/MateusDogan/lupa-web.git lupa-web
cd lupa-web
npm install
```

Para ter o comando `lupa-web` em qualquer pasta, rode `npm link` dentro da pasta.

## Passo a passo (primeira vez)

1. Instale o [Node.js](https://nodejs.org) (versão LTS) e o Google Chrome.
2. Abra o PowerShell (ou o Terminal) e baixe a ferramenta:

   ```powershell
   git clone https://github.com/MateusDogan/lupa-web.git lupa-web
   cd lupa-web
   npm install
   ```

3. Rode a auditoria do seu site:

   ```powershell
   node qa.js https://seusite.com
   ```

   Ela leva de 1 a 3 minutos e mostra o andamento na tela.
4. Abra o resultado: `relatorios\seusite.com\resumo.md`. Os detalhes de desempenho estão nos arquivos `.report.html`, que abrem no navegador:

   ```powershell
   start relatorios\seusite.com\p1-mobile.report.html
   ```

## No dia a dia

Dentro da pasta `lupa-web`:

```powershell
git pull                          # pega a versão mais nova (de vez em quando)
node qa.js https://seusite.com    # roda a auditoria
```

Para não digitar o endereço toda vez, crie um `qa.config.json` com as suas páginas e preferências (veja [Configuração](#configuração-opcional)) e rode só `node qa.js`.

Para testar um site antes de publicar, rode a auditoria no endereço local (por exemplo `node qa.js http://localhost:8080/`), com o servidor de desenvolvimento ligado.

## Uso

```powershell
node qa.js https://seusite.com
node qa.js https://seusite.com/ https://seusite.com/contato.html
node qa.js https://seusite.com/ --site
node qa.js http://localhost:8080/ --saida C:\auditorias
node qa.js --help
```

- `--site` encontra as outras páginas do site, pelo sitemap ou seguindo os links internos, e audita todas (até 20; veja `limitePaginas`).
- O resultado vai para `relatorios/<site>/`:
  - `resumo.md`, o resumo para ler;
  - `resultado.json`, com tudo o que foi medido, para outras ferramentas;
  - `pN-mobile.report.html` e `pN-desktop.report.html`, os relatórios completos do Lighthouse.

## Configuração (opcional)

Se houver um `qa.config.json` na pasta onde você roda o comando, ele é lido. Outro arquivo pode ser indicado com `--config`. Copie o modelo:

```powershell
Copy-Item qa.config.exemplo.json qa.config.json
```

| Campo | O que faz | Padrão |
|---|---|---|
| `paginas` | páginas auditadas quando nenhuma é passada no comando | — |
| `aparelhos` | `mobile`, `desktop` ou os dois | os dois |
| `execucoes` | quantas vezes o Lighthouse roda em cada aparelho (1 a 10) | `3` |
| `calculo` | como combinar as notas: `mediana` ou `media` | `mediana` |
| `detalhado` | `true` mostra tudo no resumo, inclusive o que está ok e as métricas | `false` |
| `descobrir` | o mesmo que `--site` | `false` |
| `limitePaginas` | máximo de páginas com `--site` | `20` |
| `recusamRobos` | domínios cujos 403/429/999 não contam como link quebrado | `linkedin.com`, `instagram.com` |
| `saida` | pasta dos relatórios | `relatorios` |

Páginas passadas no comando têm prioridade sobre as do arquivo.

## Exemplo de resumo

O resumo segue o Lighthouse: as quatro notas (Desempenho, Acessibilidade, Melhores práticas e SEO) e, embaixo, só as categorias que têm algo a corrigir. Categoria sem problema aparece só na nota.

```markdown
# Auditoria 10/12/2026, 17:37:32

## https://seusite.com/

| | Desempenho | Acessibilidade | Melhores práticas | SEO |
|---|:-:|:-:|:-:|:-:|
| 📱 Celular | 🟢 100 | 🟢 100 | 🟢 100 | 🟢 100 |
| 🖥️ Computador | 🟢 100 | 🟢 100 | 🟢 100 | 🟢 100 |

### 🟢 Desempenho
- ⚠️ Melhorar a entrega de imagens (Economia estimada de 19 KiB): article#design-grafico > img.service-photo
- ⚠️ 16 imagem(ns) sem width e height (o layout pode pular enquanto carregam): fachada-1440.webp e mais 15

✅ Sem problemas: Acessibilidade, Melhores práticas, SEO

## Todo o site

### Limitações da hospedagem
O site não consegue corrigir:
- ℹ️ 49 de 49 arquivo(s) com cache menor que uma semana

## Links
✅ 70 conferidos, nenhum com falha
```

🟢 90–100 · 🟡 50–89 · 🔴 0–49 · ✅ ok · ⚠️ vale corrigir · ❌ problema · ℹ️ informação

Cada problema vai para a sua categoria, venha do Lighthouse ou das conferências próprias:
- **Desempenho**: métricas abaixo do verde, sugestões do Lighthouse com economia estimada, compressão, cache, imagens sem tamanho;
- **Acessibilidade**: o que o Lighthouse reprova (contraste, rótulos, nomes de botões...), imagens sem `alt`, h1 e ordem dos títulos;
- **Melhores práticas**: HTTPS, redirecionamento de http para https, certificado, `<!doctype>`, codificação, erros de HTML, arquivos que não abrem, cabeçalhos de segurança;
- **SEO**: título, descrição, canonical, Open Graph, robots.txt, sitemap, schema.org, texto dos links.

Quando o Lighthouse e uma conferência própria apontam a mesma coisa, fica só a própria, que diz qual arquivo ou texto corrigir. Itens que valem para o site todo aparecem uma vez só, em "Todo o site". Para ver tudo, inclusive o que está certo, use `"detalhado": true`. O `resultado.json` sempre traz tudo.

Sem Chrome, a linha de notas vira "🧮 Sem Chrome": desempenho estimado a partir dos arquivos, Melhores práticas e SEO calculadas pelas conferências próprias (veja abaixo) e acessibilidade em branco.

Quando uma métrica não está verde, ela aparece explicada:

| Sigla | O que mede | Bom |
|---|---|---|
| FCP | tempo até aparecer qualquer coisa na tela | até 1,8 s |
| LCP | tempo até aparecer o conteúdo principal | até 2,5 s |
| TBT | tempo em que a página fica travada, sem responder ao toque | até 200 ms |
| CLS | quanto o conteúdo pula de lugar enquanto carrega | até 0,1 |
| SI | tempo até a tela ficar completa | até 3,4 s |

## Extensão do Chrome

<img src="extensao/icones/icone-48.png" width="48" align="right" alt="Ícone da extensão">

Uma versão da auditoria que roda direto no Chrome, na página aberta. Ela usa o mesmo núcleo do terminal, mas sem Lighthouse: o desempenho é medido na própria aba.

**Instalar** (sem publicar na loja):

1. Na pasta do lupa-web, monte a extensão:
   ```powershell
   npm.cmd run extensao
   ```
   (`npm.cmd` funciona mesmo quando o PowerShell bloqueia scripts; com scripts liberados, `npm run extensao` também serve.)
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**, no canto superior direito.
3. Clique em **Carregar sem compactação** e escolha a pasta `extensao/pronta`.

**Usar:** abra a página, clique no ícone do lupa-web e em **Auditar esta página**. Pode fechar o painel no meio: o resultado fica guardado até você fechar a aba.

No painel:
- **Baixar resumo.md** e **Baixar resultado.json**: os mesmos arquivos que o terminal grava;
- **Abrir em uma aba**: o relatório numa aba própria, mais fácil de ler quando é longo;
- **⚙ (opções)**: resumo detalhado e os sites que recusam robôs, como no `qa.config.json`. Valem na hora, inclusive para o relatório já aberto.

**Atualizar:** depois de `git pull` ou de mudar o código, rode `npm.cmd run extensao` de novo e clique em ↻ na extensão, em `chrome://extensions`. A pasta `extensao/pronta` precisa continuar no lugar.

**As notas na extensão** (não há Lighthouse lá):
- **Desempenho**: medido na própria aba (FCP, LCP, TBT, CLS), com as curvas e os pesos do Lighthouse;
- **Acessibilidade**: pelo axe-core, o mesmo motor que o Lighthouse usa, com os mesmos pesos;
- **Melhores práticas** e **SEO**: pelas conferências próprias, com os pesos do Lighthouse para o que dá para conferir sem ele (HTTPS, redirecionamento, doctype, codificação e arquivos que abrem; indexação, título, descrição, texto dos links, links rastreáveis, robots.txt, `alt` e canonical).

Numa página de teste, deram Acessibilidade 63 e SEO 73, contra 59 e 73 do Lighthouse.

**Diferenças para o terminal:**
- desempenho medido na sua máquina e na sua internet, sem simular um celular lento;
- Melhores práticas e SEO com menos critérios que o Lighthouse;
- sem o vencimento do certificado;
- só a página aberta (sem `--site`).

**Privacidade:** para medir o carregamento desde o começo, a extensão liga a medição de desempenho em toda página http/https que você abre. Essa medição fica na própria aba e só é lida quando você pede a auditoria. Nada é enviado para fora: a extensão só acessa a página auditada e os endereços citados nela.

## Roadmap: versão como extensão do navegador

A ferramenta hoje roda no terminal. Estes são os passos para ela também virar uma extensão do Chrome, aproveitando o mesmo código.

| # | Passo | O que muda | Tamanho |
|---|---|---|---|
| 1 | ~~Verificador de links próprio~~ | Feito na 1.5.0: o linkinator, que só roda no Node, saiu. | — |
| 2 | ~~Separar o núcleo~~ | Feito na 1.6.0: `lib/` só usa o que existe no Node e no navegador; o que é só do terminal (Lighthouse, Chrome, certificado, configuração) está em `terminal/`. | — |
| 3 | ~~Módulos padrão~~ | Feito na 1.6.0: o projeto usa `import`/`export` (ESM). | — |
| 4 | ~~Desempenho sem Lighthouse~~ | Feito na 1.7.0: `lib/desempenho.js` mede FCP, LCP, CLS e TBT na própria aba e calcula a nota com as mesmas curvas e pesos do Lighthouse (sem o Speed Index). A medição é a carga real, no seu computador e na sua internet, então costuma sair melhor que o Lighthouse no celular. | — |
| 5 | ~~Validação de HTML~~ | Feito na 1.6.2 e ajustado na 1.8.0: o html-validate gera código em tempo de execução, o que o Chrome proíbe dentro de extensões; por isso, na extensão ele roda numa página isolada (sandbox). Dá as mesmas regras que no terminal. | — |
| 6 | ~~Esqueleto da extensão~~ | Feito na 1.8.0: pasta `extensao/`, montada com `npm run extensao`, com o painel e o botão "Auditar esta página". | — |
| 7 | ~~Relatório na tela~~ | Feito na 1.9.0: resumo formatado no painel, downloads do `resumo.md` e do `resultado.json`, "Abrir em uma aba" e página de opções (detalhado e sites que recusam robôs). | — |
| 8 | Instalar no Chrome | Sem publicar: em `chrome://extensions`, ligar o **Modo do desenvolvedor** e usar **Carregar sem compactação** com a pasta da extensão. A pasta precisa continuar no lugar; depois de mudar o código, clicar em ↻ na extensão. Publicar na Chrome Web Store fica opcional. | minutos |

Como o código está organizado:

```
lib/        núcleo: HTML, SEO, segurança, conteúdo, arquivos, links, desempenho na aba, relatório (Node e navegador)
terminal/   só no terminal: configuração, Chrome, Lighthouse, certificado
qa.js       terminal: junta tudo e grava os arquivos
extensao/   extensão do Chrome; extensao/pronta/ é a versão montada (fora do Git)
```

O que fica só no terminal:
- **A nota oficial do Lighthouse e as outras categorias** (acessibilidade, práticas recomendadas): o Lighthouse precisa controlar o Chrome de fora. A extensão tem só a nota de desempenho medida na aba.
- **O vencimento do certificado:** o navegador não mostra o certificado para extensões.
- **Os relatórios HTML completos do Lighthouse e as auditorias de várias execuções.**

Os dois modos podem conviver: o mesmo núcleo, com o terminal para a auditoria completa e a extensão para uma conferida rápida na página aberta.

## Quando algo dá errado

- **"Chrome não encontrado"**: instale o Chrome ou defina `CHROME_PATH`.
- **"site fora do ar ou inacessível"**: confira o endereço. Para um site local, veja se o servidor está rodando.
- **"Lighthouse não gerou relatório"**: o motivo aparece na mesma linha.
- **Notas que mudam a cada auditoria**: as notas do Lighthouse variam entre execuções, por isso ele roda 3 vezes e usa a mediana. Quando variam mais de 5 pontos, o resumo mostra cada uma, como `Desempenho 99 (variou: 69, 99, 100)`.

## Limitações

- A leitura do HTML nas conferências sem Chrome é simples. Conteúdo criado por JavaScript não é visto, e por isso títulos vazios preenchidos depois aparecem só como informação.
- Os itens do site, como robots.txt, sitemap e certificado, se repetem em cada página.
- Usa o Chrome instalado no computador. Quando ele se atualiza, as notas podem mudar um pouco; o resumo mostra a versão usada.

## Licença

MIT
