// Transforma o resultado da auditoria no resumo em Markdown.

function lighthouse(l) {
  const s = [`\n### ${l.modo}`];
  if (l.erro) return [...s, `- Lighthouse não gerou relatório: ${l.erro}`];
  const ex = l.execucoes;
  const varias = ex && ex.ok > 1;
  if (varias) s.push(`${ex.calculo === 'media' ? 'Média' : 'Mediana'} de ${ex.ok} execuções${ex.ok < ex.total ? ` (${ex.total - ex.ok} falharam)` : ''}`);
  if (l.aviso) s.push(`- aviso do Lighthouse: ${l.aviso}`);
  // as notas de cada execução aparecem entre parênteses quando variam
  const valor = (n) => {
    if (n.nota === null) return '-';
    const distintos = new Set(n.valores || []);
    return varias && distintos.size > 1 ? `${n.nota} (${n.valores.join(', ')})` : `${n.nota}`;
  };
  s.push(l.notas.map((n) => `${n.titulo} ${valor(n)}`).join(' | '));
  for (const p of l.problemas) {
    s.push(`- [${p.categoria}] ${p.titulo}${p.valor ? ` (${p.valor})` : ''}${p.alvos.length ? `: ${p.alvos.join(' ; ')}` : ''}`);
  }
  return s;
}

function html(h) {
  const s = ['\n### HTML'];
  if (h.erro) return [...s, `- não foi possível validar: ${h.erro}`];
  if (!h.regras.length) return [...s, 'sem erros'];
  return [...s, ...h.regras.map((r) => `- ${r.regra} x${r.quantidade}: ${r.mensagem} (linha ${r.linha})`)];
}

function links(l) {
  const s = ['\n## Links'];
  if (l.erro) return [...s, `- não foi possível conferir: ${l.erro}`];
  s.push(`${l.total} conferidos, ${l.quebrados.length} com falha`);
  l.recusados.forEach((x) => s.push(`- recusou o robô (${x.status}), conferir à mão: ${x.url}`));
  l.quebrados.slice(0, 20).forEach((x) => s.push(`- ${x.status || '?'} ${x.url}`));
  return s;
}

function markdown(r) {
  const s = [`# Auditoria ${r.data.toLocaleString('pt-BR')}`];
  for (const p of r.paginas) {
    s.push(`\n## ${p.url}`);
    if (p.erro) { s.push(`- ${p.erro}; auditoria pulada`); continue; }
    if (p.semChrome) s.push('\n- Lighthouse pulado: Chrome não encontrado');
    for (const l of p.lighthouse) s.push(...lighthouse(l));
    s.push(...html(p.html));
  }
  s.push(...links(r.links));
  s.push('\n## Conferir à mão\n- teclado (Tab, Enter, Esc)\n- leitor de tela\n- aparência no celular de verdade');
  return s.join('\n') + '\n';
}

module.exports = { markdown };
