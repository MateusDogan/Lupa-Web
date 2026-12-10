# qa-site

Auditoria de qualidade de um site, com um resumo curto em português. Para cada página:

- **Lighthouse** no celular e no desktop: notas de desempenho, acessibilidade, práticas recomendadas e SEO, métricas principais (FCP, LCP, TBT, CLS, SI) e a lista do que melhorar. Roda 3 vezes e usa a mediana;
- **HTML**: validação com o html-validate;
- **SEO e redes sociais**: título, descrição, canonical, Open Graph, favicon, robots.txt, sitemap e schema.org;
- **segurança**: HTTPS, vencimento do certificado, cabeçalhos de segurança e conteúdo misto;
- **conteúdo**: imagens sem `alt` ou sem tamanho, h1 e ordem dos títulos;
- **arquivos**: tempo de resposta, compressão, cache, peso e endereços dentro do CSS.

No fim, confere os **links** (linkinator), separando os quebrados das redes sociais que só recusam robôs.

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
git clone https://github.com/MateusDogan/QA-web.git qa-site
cd qa-site
npm install
```

Para ter o comando `qa-site` em qualquer pasta, rode `npm link` dentro da pasta.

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
| `descobrir` | o mesmo que `--site` | `false` |
| `limitePaginas` | máximo de páginas com `--site` | `20` |
| `chrome` | `sistema` (o Chrome instalado) ou `fixo` (veja abaixo) | `sistema` |
| `recusamRobos` | domínios cujos 403/429/999 não contam como link quebrado | `linkedin.com`, `instagram.com` |
| `saida` | pasta dos relatórios | `relatorios` |

Páginas passadas no comando têm prioridade sobre as do arquivo.

### Chrome em versão fixa

As notas do Lighthouse mudam um pouco quando o Chrome se atualiza. Para comparar auditorias ao longo do tempo, use sempre a mesma versão:

```powershell
node qa.js --instalar-chrome
```

Isso baixa o Chrome for Testing (cerca de 150 MB) para `~/.qa-site/chrome`. Depois, ponha `"chrome": "fixo"` no `qa.config.json`. A versão fica em `lib/chrome.js`.

## Exemplo de resumo

```markdown
# Auditoria 10/12/2026, 12:49:31

- Chrome 158

## https://seusite.com/

### mobile
Mediana de 3 execuções
Desempenho 99 (100, 99, 97) | Acessibilidade 100 | Práticas recomendadas 100 | SEO 100

🟢 FCP 1,1 s · 🟢 LCP 1,1 s · 🟢 TBT 53 ms · 🟢 CLS 0,000 · 🟢 SI 1,3 s

- [performance] Use ciclos de vida eficientes de cache (Economia estimada de 451 KiB)

### HTML
sem erros

### SEO e redes sociais
- ⚠️ Título com 70 caracteres (ideal de 10 a 60): "..."
- ✅ Open Graph completo
- ✅ schema.org: Organization

### Segurança
- ✅ Certificado vence em 26/02/2027 (78 dias)
- ⚠️ Cabeçalhos ausentes: Content-Security-Policy, X-Content-Type-Options

### Conteúdo
- ✅ Todas as 49 imagens têm alt
- ⚠️ 16 imagem(ns) sem width e height (o layout pode pular enquanto carregam)

### Arquivos
- ✅ Compressão em todos os 21 arquivos de texto (gzip)
- ⚠️ 49 de 49 arquivo(s) com cache menor que uma semana (ex.: max-age=600)
- ✅ Os 6 endereços dentro do CSS (imagens, fontes) abrem

## Links
73 conferidos, 0 com falha

## Conferir à mão
- teclado (Tab, Enter, Esc)
- leitor de tela
- aparência no celular de verdade
```

✅ ok · ⚠️ vale corrigir · ❌ problema · ℹ️ informação

## Quando algo dá errado

- **"Chrome não encontrado"**: instale o Chrome ou defina `CHROME_PATH`.
- **"Chrome ... não instalado"**: com `"chrome": "fixo"`, rode `node qa.js --instalar-chrome`.
- **"site fora do ar ou inacessível"**: confira o endereço. Para um site local, veja se o servidor está rodando.
- **"Lighthouse não gerou relatório"**: o motivo aparece na mesma linha.
- **Notas que mudam a cada auditoria**: as notas do Lighthouse variam entre execuções, por isso ele roda 3 vezes e usa a mediana. Quando as notas variam, o resumo mostra cada uma entre parênteses, como `Desempenho 99 (69, 99, 100)`.

## Limitações

- A leitura do HTML nas conferências sem Chrome é simples. Conteúdo criado por JavaScript não é visto, e por isso títulos vazios preenchidos depois aparecem só como informação.
- Os itens do site, como robots.txt, sitemap e certificado, se repetem em cada página.

## Licença

MIT
