// Baixa a página e valida o HTML com o html-validate.
// Usa a versão para navegador do html-validate, que também roda no Node (sem ler arquivos de configuração).
import { HtmlValidate } from 'html-validate/browser';
import { buscar } from './rede.js';

const validador = new HtmlValidate({ extends: ['html-validate:standard'] });

// Devolve { html, status, headers, ms, url } ou { erro } com uma frase pronta para o relatório.
async function baixar(url) {
  const r = await buscar(url, { texto: true });
  if (r.erro) return { erro: `site fora do ar ou inacessível (${r.erro})` };
  if (!r.ok) return { erro: `a página respondeu ${r.status}` };
  return { html: r.texto, status: r.status, headers: r.headers, ms: r.ms, url: r.url };
}

// Devolve { regras: [{ regra, quantidade, mensagem, linha }] } ou { erro }.
async function validar(html) {
  try {
    const msgs = (await validador.validateString(html)).results.flatMap((r) => r.messages);
    const porRegra = new Map();
    for (const m of msgs) {
      if (!porRegra.has(m.ruleId)) porRegra.set(m.ruleId, { regra: m.ruleId, quantidade: 0, mensagem: m.message, linha: m.line });
      porRegra.get(m.ruleId).quantidade++;
    }
    return { regras: [...porRegra.values()] };
  } catch (e) {
    return { erro: e.message };
  }
}

export { baixar, validar };
