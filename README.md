<p align="center"><img src="extensao/icones/icone-128.png" width="96" alt="Ícone do lupa-web: lupa azul"></p>

# lupa-web

Auditoria de qualidade de sites, em português. Dá as notas de **Desempenho**, **Acessibilidade**, **Melhores práticas** e **SEO**, calculadas como o Lighthouse, e lista só o que precisa ser corrigido. Também confere HTML, segurança, imagens, arquivos e links quebrados.

Funciona como **extensão do Chrome**, na página aberta, ou no **terminal**, para uma ou várias páginas. Só mede: não altera o site.

## Extensão do Chrome

**Instalar**

1. Baixe `lupa-web-extensao-2.0.0.zip` em [versões](https://github.com/MateusDogan/Lupa-Web/releases) e descompacte numa pasta que vai ficar no lugar.
2. No Chrome, abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta.

Para atualizar, descompacte o .zip novo por cima da mesma pasta e clique em ↻ na extensão.

**Usar:** na página que quer auditar, clique no ícone do lupa-web e em **Auditar esta página**. O interruptor **Simular mobile** carrega a página como num celular lento. Enquanto mede, o Chrome mostra a faixa "lupa-web começou a depurar este navegador", que some sozinha.

No rodapé do painel dá para baixar o resumo (`.md`) e o resultado completo (`.json`). A ⚙ guarda as preferências.

**Privacidade:** nada é enviado para fora. A extensão só acessa a página auditada e os endereços citados nela.

## Terminal

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo e do Google Chrome.

```powershell
git clone https://github.com/MateusDogan/Lupa-Web.git lupa-web
cd lupa-web
npm install
node qa.js https://seusite.com
```

O resumo fica em `relatorios\seusite.com\resumo.md`, e tudo o que foi medido em `resultado.json`.

```powershell
node qa.js https://seusite.com/ https://seusite.com/contato.html   # várias páginas
node qa.js https://seusite.com/ --site                             # o site todo (até 20 páginas)
node qa.js http://localhost:8080/                                  # antes de publicar
node qa.js https://seusite.com --lighthouse                        # usa o próprio Lighthouse
```

Preferências ficam num `qa.config.json` na pasta onde você roda o comando (modelo em `qa.config.exemplo.json`):

| Campo | O que faz | Padrão |
|---|---|---|
| `paginas` | páginas auditadas quando nenhuma é passada no comando | — |
| `aparelhos` | `mobile`, `desktop` ou os dois | os dois |
| `execucoes` | quantas vezes medir cada aparelho (usa a mediana) | `3` |
| `detalhado` | mostra tudo no resumo, inclusive o que está ok | `false` |
| `descobrir` | o mesmo que `--site` | `false` |
| `limitePaginas` | máximo de páginas com `--site` | `20` |
| `recusamRobos` | sites cujos links bloqueiam robôs e não contam como quebrados | `linkedin.com`, `instagram.com` |
| `lighthouse` | o mesmo que `--lighthouse` | `false` |
| `saida` | pasta dos relatórios | `relatorios` |

## Como as notas são calculadas

- **Desempenho:** a página é carregada no Chrome com as condições do Lighthouse e recebe nota com as curvas e os pesos dele.
  - **Mobile:** tela de 412 px, processador 4x mais lento e internet 4G lenta.
  - **Computador:** banda larga.
- **Acessibilidade:** pelo axe-core, o motor que o Lighthouse usa, com os mesmos pesos.
- **Melhores práticas e SEO:** pelas conferências próprias, com os pesos do Lighthouse.

| Métrica | O que mede | Bom (mobile) |
|---|---|---|
| FCP | tempo até aparecer qualquer coisa na tela | até 1,8 s |
| LCP | tempo até aparecer o conteúdo principal | até 2,5 s |
| TBT | tempo em que a página fica travada | até 200 ms |
| CLS | quanto o conteúdo pula enquanto carrega | até 0,1 |
| SI | tempo até a tela ficar completa | até 3,4 s |

🟢 90–100 · 🟡 50–89 · 🔴 0–49

As notas de desempenho variam um pouco com a internet. Por isso o terminal mede 3 vezes e usa a mediana, e o resumo avisa quando elas diferem mais de 5 pontos.

## Desenvolvimento

```
lib/        núcleo, usado pelo terminal e pela extensão
terminal/   só no terminal: configuração, Chrome, Lighthouse, certificado
qa.js       comando do terminal
extensao/   extensão do Chrome
```

`npm.cmd run extensao` monta a extensão em `extensao/pronta`. `npm.cmd run pacote` também gera o `.zip` em `dist/`.

## Licença

MIT
