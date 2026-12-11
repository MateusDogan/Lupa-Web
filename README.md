<p align="center"><img src="extensao/icones/icone-128.png" width="96" alt="Ícone do lupa-web: lupa azul"></p>

# lupa-web

Auditoria de qualidade de um site, com um resumo curto em português. Para cada página:

- **notas como as do Lighthouse** (Desempenho, Acessibilidade, Melhores práticas e SEO), com o mesmo código da extensão: o desempenho é medido no Chrome simulando um celular lento e um computador, a acessibilidade vem do axe-core. Roda 3 vezes e usa a mediana. Com `--lighthouse`, usa o próprio Lighthouse;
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

  Sem Chrome, a ferramenta avisa, pula as medições no Chrome e faz o resto. No lugar das notas, o resumo traz uma estimativa de desempenho calculada a partir dos arquivos.

## Instalação

```powershell
git clone https://github.com/MateusDogan/Lupa-Web.git lupa-web
cd lupa-web
npm install
node qa.js https://seusite.com
```

A auditoria leva de 1 a 3 minutos. O resultado fica em `relatorios\seusite.com\resumo.md`. Para ter o comando `lupa-web` em qualquer pasta, rode `npm link`.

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
node qa.js https://seusite.com --lighthouse
node qa.js --help
```

- `--site` encontra as outras páginas do site, pelo sitemap ou seguindo os links internos, e audita todas (até 20; veja `limitePaginas`).
- O resultado vai para `relatorios/<site>/`:
  - `resumo.md`, o resumo para ler;
  - `resultado.json`, com tudo o que foi medido, para outras ferramentas;
  - com `--lighthouse`, também `pN-mobile.report.html` e `pN-desktop.report.html`, os relatórios completos do Lighthouse.

## Celular lento: medição própria ou Lighthouse

Por padrão, o terminal abre o Chrome e carrega a página com a mesma lentidão que o Lighthouse usa:

| | Tela | Processador | Internet |
|---|---|---|---|
| 📱 Celular | 412 px (Moto G Power) | 4x mais lento | 4G lenta: 150 ms, 1,6 Mbit/s |
| 🖥️ Computador | 1350 px | normal | banda larga: 40 ms, 10 Mbit/s |

A lentidão é aplicada de verdade, como no modo `devtools` do Lighthouse.

Para as notas serem estáveis e justas:
- antes de medir, a página é carregada uma vez sem contar (aquecimento), para a busca do endereço e as conexões não pesarem só na primeira medição;
- a velocidade do processador é medida como o Lighthouse faz. Num computador fraco, a lentidão de 4x diminui na mesma proporção, para não punir a página pelo computador.

Use `--lighthouse` quando quiser a nota oficial do Lighthouse e os relatórios HTML completos dele.

## Configuração (opcional)

Se houver um `qa.config.json` na pasta onde você roda o comando, ele é lido. Outro arquivo pode ser indicado com `--config`. Copie o modelo:

```powershell
Copy-Item qa.config.exemplo.json qa.config.json
```

| Campo | O que faz | Padrão |
|---|---|---|
| `paginas` | páginas auditadas quando nenhuma é passada no comando | — |
| `aparelhos` | `mobile`, `desktop` ou os dois | os dois |
| `execucoes` | quantas vezes a medição roda em cada aparelho (1 a 10) | `3` |
| `lighthouse` | o mesmo que `--lighthouse` | `false` |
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
- **Melhores práticas**: HTTPS, redirecionamento de http para https, certificado, `<!doctype>`, codificação, erros de HTML, arquivos que não abrem, cabeçalhos de segurança e, com a página aberta no Chrome, erros no console, recursos descontinuados, problemas apontados pelo Chrome e imagens distorcidas ou em baixa resolução;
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

Uma versão da auditoria que roda direto no Chrome, na página aberta, com o mesmo código do terminal.

**Instalar pelo .zip** (sem Node e sem baixar o código):

1. Baixe `lupa-web-extensao-2.0.0.zip` na página de [versões do lupa-web](https://github.com/MateusDogan/Lupa-Web/releases) e descompacte numa pasta que vai ficar no lugar (por exemplo, `Documentos\lupa-web`).
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**, no canto superior direito.
3. Clique em **Carregar sem compactação** e escolha a pasta descompactada.

Para atualizar, baixe o .zip novo, descompacte por cima da mesma pasta e clique em ↻ na extensão.

**Instalar a partir do código** (para quem vai mexer nele):

1. Na pasta do lupa-web, monte a extensão:
   ```powershell
   npm.cmd run extensao
   ```
   (`npm.cmd` funciona mesmo quando o PowerShell bloqueia scripts; com scripts liberados, `npm run extensao` também serve.)
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**, no canto superior direito.
3. Clique em **Carregar sem compactação** e escolha a pasta `extensao/pronta`.

**Usar:** abra a página, clique no ícone do lupa-web, escolha se quer **Simular mobile** e clique em **Auditar esta página**. Pode fechar o painel no meio: o resultado fica guardado até você fechar a aba.

O painel mostra as quatro notas e, embaixo, só o que pede ação: erros (ponto vermelho) e avisos (ponto laranja), cada um com uma explicação curta. Informações ficam em cinza ou recolhidas. Se nada pedir ação, aparece só "Nada para corrigir".

- **Mobile** (interruptor no cabeçalho): liga ou desliga a simulação de mobile para a próxima auditoria;
- **Baixar resumo** e **Baixar JSON**, no rodapé: os mesmos `resumo.md` e `resultado.json` que o terminal grava;
- **Abrir em uma aba**: o relatório numa aba própria, mais fácil de ler quando é longo;
- **⚙ (opções)**: simular mobile, resumo detalhado e os sites que recusam robôs, como no `qa.config.json`. Valem na hora, inclusive para o relatório já aberto.

**Atualizar:** depois de `git pull` ou de mudar o código, rode `npm.cmd run extensao` de novo e clique em ↻ na extensão, em `chrome://extensions`. A pasta `extensao/pronta` precisa continuar no lugar.

`npm.cmd run pacote` monta a extensão e gera `dist/lupa-web-extensao-<versão>.zip`, o arquivo que vai na página de versões.

**As notas na extensão:**
- **Desempenho**: medido na própria aba (FCP, LCP, TBT, CLS), com as curvas e os pesos do Lighthouse. Com **Simular mobile** ligado (o padrão), a extensão recarrega a aba com tela de celular, processador 4x mais lento e internet 4G lenta, os mesmos números do terminal. Enquanto mede, o Chrome mostra a faixa "lupa-web começou a depurar este navegador"; ela é obrigatória e some sozinha. Desligado, mede na velocidade da sua máquina;
- **Acessibilidade**: pelo axe-core, o mesmo motor que o Lighthouse usa, com os mesmos pesos;
- **Melhores práticas** e **SEO**: pelas conferências próprias, com os pesos do Lighthouse para o que dá para conferir sem ele (HTTPS, redirecionamento, doctype, codificação, arquivos que abrem, erros no console, recursos descontinuados, problemas apontados pelo Chrome, proporção e resolução das imagens; indexação, título, descrição, texto dos links, links rastreáveis, robots.txt, `alt` e canonical).

**Diferenças para o terminal:**
- Melhores práticas e SEO com menos critérios que o Lighthouse (erros no console, recursos descontinuados e problemas do Chrome só com **Simular mobile** ligado);
- sem o vencimento do certificado;
- só a página aberta (sem `--site`).

**Privacidade:** a permissão de depuração só é usada na aba auditada, durante a medição. Para medir o carregamento desde o começo, a extensão liga a medição de desempenho em toda página http/https que você abre. Essa medição fica na própria aba e só é lida quando você pede a auditoria. Nada é enviado para fora: a extensão só acessa a página auditada e os endereços citados nela.

## Organização do código

```
lib/        núcleo: HTML, SEO, segurança, conteúdo, arquivos, links, desempenho na aba, relatório (Node e navegador)
terminal/   só no terminal: configuração, Chrome com celular lento simulado, Lighthouse, certificado
qa.js       terminal: junta tudo e grava os arquivos
extensao/   extensão do Chrome; extensao/pronta/ é a versão montada (fora do Git)
```

## Quando algo dá errado

- **"Chrome não encontrado"**: instale o Chrome ou defina `CHROME_PATH`.
- **"site fora do ar ou inacessível"**: confira o endereço. Para um site local, veja se o servidor está rodando.
- **"não foi possível medir"** ou **"Lighthouse não gerou relatório"**: o motivo aparece na mesma linha.
- **Notas que mudam a cada auditoria**: as notas de desempenho variam entre execuções, por isso a medição roda 3 vezes e usa a mediana. Quando variam mais de 5 pontos, o resumo mostra cada uma, como `Desempenho 99 (variou: 69, 99, 100)`.

## Limitações

- A leitura do HTML nas conferências sem Chrome é simples. Conteúdo criado por JavaScript não é visto, e por isso títulos vazios preenchidos depois aparecem só como informação.
- Usa o Chrome instalado no computador. Quando ele se atualiza, as notas podem mudar um pouco; o resumo mostra a versão usada.

## Licença

MIT
