// Baixa a página e valida o HTML com o html-validate.
const { HtmlValidate } = require('html-validate');

const validador = new HtmlValidate({ extends: ['html-validate:standard'] });

// Devolve { html } ou { erro } com uma frase pronta para o relatório.
async function baixar(url) {
  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!resp.ok) return { erro: `a página respondeu ${resp.status}` };
    return { html: await resp.text() };
  } catch (e) {
    return { erro: `site fora do ar ou inacessível (${e.cause?.code || e.message})` };
  }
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

module.exports = { baixar, validar };
