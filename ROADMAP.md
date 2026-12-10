# Roadmap

Ordem de execução. Os números são os da lista original de ideias.

## A fazer

- [x] **27** Separar o `qa.js` em módulos (config, lighthouse, html, links, relatório)
- [x] **1** Rodar o Lighthouse várias vezes e combinar as notas (`execucoes` e `calculo` no qa.config.json)
- [x] **3** Rodar as etapas em paralelo
- [x] **4** Métricas principais com números e cores (LCP, CLS, TBT, FCP)
- [x] **7** Avisos de acessibilidade que não tiram ponto
- [x] **8** SEO e redes sociais: title/description, Open Graph, favicon, robots.txt, sitemap.xml, canonical, schema.org
- [x] **9** Segurança: HTTPS, vencimento do certificado, cabeçalhos (CSP, HSTS...)
- [x] **10** Conteúdo: imagens sem `alt`, ordem dos títulos, mais de um h1, `target="_blank"` sem `noopener`
- [x] **11** Compressão (gzip/brotli) e tempo de resposta dos arquivos
- [x] **12** Plano B sem Chrome: estimativa usando os itens 8 a 11
- [x] **14** Conferir os endereços dentro do CSS (`url(...)` e `@import`)
- [x] **15** Auditar o site inteiro (sitemap ou links internos)
- [x] **19** Saída em JSON
- [x] **2** Chrome for Testing numa versão fixa (`"chrome": "fixo"` e `--instalar-chrome`)
- [x] **26** CHANGELOG e versões numeradas
- [ ] **28** Publicar no npm (quando o repositório ficar público)

## Fora do escopo, por enquanto

- 5, 6: peso da página e imagens mais pesadas
- 13: verificador de links próprio (o linkinator continua)
- 16, 17, 18, 20: "faça primeiro", comparação com a anterior, relatório HTML próprio, relatório em inglês
- 21, 22, 23: limite de nota, GitHub Action, auditoria agendada
- 24, 25: testes automáticos e CI
- 29, 30, 31: tarefas do site IGA, fora da ferramenta
