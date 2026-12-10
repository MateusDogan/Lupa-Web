// Acessibilidade pelo axe-core (o mesmo motor que o Lighthouse usa), para a extensão.
// A nota segue a conta do Lighthouse: média ponderada das regras que se aplicam à página,
// cada uma aprovada ou reprovada, com os pesos abaixo (Lighthouse 13, categoria accessibility).
const PESOS = {
  'accesskeys': 7,
  'aria-allowed-attr': 10,
  'aria-command-name': 7,
  'aria-conditional-attr': 7,
  'aria-deprecated-role': 1,
  'aria-dialog-name': 7,
  'aria-hidden-body': 10,
  'aria-hidden-focus': 7,
  'aria-input-field-name': 7,
  'aria-meter-name': 7,
  'aria-progressbar-name': 7,
  'aria-prohibited-attr': 7,
  'aria-required-attr': 10,
  'aria-required-children': 10,
  'aria-required-parent': 10,
  'aria-roles': 10,
  'aria-text': 7,
  'aria-toggle-field-name': 7,
  'aria-tooltip-name': 7,
  'aria-treeitem-name': 7,
  'aria-valid-attr-value': 10,
  'aria-valid-attr': 10,
  'button-name': 10,
  'bypass': 7,
  'color-contrast': 7,
  'definition-list': 7,
  'dlitem': 7,
  'document-title': 7,
  'duplicate-id-aria': 10,
  'form-field-multiple-labels': 3,
  'frame-title': 7,
  'heading-order': 3,
  'html-has-lang': 7,
  'html-lang-valid': 7,
  'html-xml-lang-mismatch': 3,
  'image-alt': 10,
  'input-button-name': 10,
  'input-image-alt': 10,
  'label': 10,
  'link-in-text-block': 7,
  'link-name': 7,
  'list': 7,
  'listitem': 7,
  'meta-refresh': 10,
  'meta-viewport': 10,
  'object-alt': 7,
  'select-name': 10,
  'skip-link': 3,
  'tabindex': 7,
  'target-size': 7,
  'td-headers-attr': 7,
  'th-has-data-cells': 7,
  'valid-lang': 7,
  'video-caption': 10,
  'landmark-one-main': 3,
  'autocomplete-valid': 1,
  'presentation-role-conflict': 1,
  'svg-img-alt': 1,
};

// Regras do axe que entram na nota (e que o painel pede para rodar).
const REGRAS = Object.keys(PESOS);

// axe: { violations: [{ id, impact, help, nodes: [{ target }] }], passes: [{ id }] }
// Devolve { nota, problemas: [{ id, nivel, texto }], aprovadas, reprovadas }.
function resumirAxe(axe) {
  const reprovadas = new Set(axe.violations.map((v) => v.id).filter((id) => PESOS[id]));
  const aprovadas = new Set(axe.passes.map((p) => p.id).filter((id) => PESOS[id] && !reprovadas.has(id)));
  let soma = 0;
  let total = 0;
  for (const id of aprovadas) { soma += PESOS[id]; total += PESOS[id]; }
  for (const id of reprovadas) total += PESOS[id];
  const problemas = axe.violations.filter((v) => PESOS[v.id]).map((v) => {
    const alvos = v.nodes.map((n) => [n.target].flat().join(' ')).slice(0, 3);
    const mais = v.nodes.length > 3 ? ` e mais ${v.nodes.length - 3}` : '';
    return {
      id: v.id,
      nivel: v.impact === 'critical' || v.impact === 'serious' ? 'erro' : 'aviso',
      texto: `${v.help} (${v.nodes.length} elemento(s)): ${alvos.join(' ; ')}${mais}`,
    };
  });
  return { nota: total ? Math.round((soma / total) * 100) : null, problemas, aprovadas: aprovadas.size, reprovadas: reprovadas.size };
}

// Roda dentro da página, com o axe já carregado em globalThis.__qaAxe (extensão e terminal).
async function rodarAxe(regras) {
  const axe = globalThis.__qaAxe;
  const existem = new Set(axe.getRules().map((r) => r.ruleId));
  const r = await axe.run(document, { runOnly: { type: 'rule', values: regras.filter((x) => existem.has(x)) }, resultTypes: ['violations'] });
  return {
    violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target })) })),
    passes: r.passes.map((p) => ({ id: p.id })),
  };
}

export { PESOS, REGRAS, resumirAxe, rodarAxe };
