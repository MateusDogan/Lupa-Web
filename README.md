# qa-site

Auditoria de qualidade de um site, com um resumo curto em português:

- **Lighthouse** no celular e no desktop: notas de desempenho, acessibilidade, práticas recomendadas e SEO, e a lista do que melhorar;
- **validação do HTML** (html-validate);
- **conferência de links** (linkinator), separando links quebrados de redes sociais que só recusam robôs.

A ferramenta só mede, não altera o site.

## Requisitos

- Node.js 20 ou mais novo
- Google Chrome ou Chromium. Se estiver num lugar fora do comum, indique o caminho:

  ```powershell
  $env:CHROME_PATH = "C:\caminho\para\chrome.exe"
  ```

  Sem Chrome, a ferramenta avisa, pula o Lighthouse e faz o resto.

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
node qa.js http://localhost:8080/ --saida C:\auditorias
node qa.js --help
```

O resultado vai para `relatorios/<site>/resumo.md`, com os relatórios completos do Lighthouse (HTML e JSON) ao lado.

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
| `recusamRobos` | domínios cujos 403/429/999 não contam como link quebrado | `linkedin.com`, `instagram.com` |
| `saida` | pasta dos relatórios | `relatorios` |

Páginas passadas no comando têm prioridade sobre as do arquivo.

## Exemplo de resumo

```markdown
# Auditoria 06/12/2026, 18:32:51

## https://seusite.com/

### mobile
Mediana de 3 execuções
Desempenho 100 | Acessibilidade 100 | Práticas recomendadas 100 | SEO 100
- [performance] Use ciclos de vida eficientes de cache (Economia estimada de 641 KiB)
- [performance] Melhorar a entrega de imagens (Economia estimada de 70 KiB): figure.portfolio-item > img

### HTML
sem erros

## Links
58 conferidos, 0 com falha

## Conferir à mão
- teclado (Tab, Enter, Esc)
- leitor de tela
- aparência no celular de verdade
```

## Quando algo dá errado

- **"Chrome não encontrado"**: instale o Chrome ou defina `CHROME_PATH`.
- **"site fora do ar ou inacessível"**: confira o endereço. Para um site local, veja se o servidor está rodando.
- **"Lighthouse não gerou relatório"**: o motivo aparece na mesma linha.
- **Notas que mudam a cada auditoria**: as notas do Lighthouse variam entre execuções, por isso ele roda 3 vezes e usa a mediana. Quando as notas variam, o resumo mostra cada uma entre parênteses, como `Desempenho 99 (69, 99, 100)`.

## Licença

MIT
