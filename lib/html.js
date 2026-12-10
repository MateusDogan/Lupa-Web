// Valida o HTML com o html-validate (versão para navegador, que também roda no Node).
// Na extensão roda numa página isolada (sandbox): o html-validate gera código em tempo de execução,
// o que o Chrome proíbe no resto da extensão.
import { HtmlValidate } from 'html-validate/browser';

let validador;

// Devolve { regras: [{ regra, quantidade, mensagem, linha }] } ou { erro }.
async function validar(html) {
  try {
    validador ??= new HtmlValidate({ extends: ['html-validate:standard'] });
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

export { validar };
