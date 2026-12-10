// Confere os links das páginas com o linkinator. Os endereços dentro do CSS são conferidos em recursos.js.

// Redes sociais costumam recusar robôs (999, 403, 429): não é link quebrado, mas vale conferir no navegador.
const STATUS_DE_RECUSA = [999, 403, 429];

// Devolve { total, quebrados: [{ status, url, pagina }], recusados: [...] } ou { erro }.
async function conferir(paginas, recusamRobos) {
  try {
    const { LinkChecker } = await import('linkinator');
    const r = await new LinkChecker().check({ path: paginas, timeout: 15000 });
    const recusado = (l) => recusamRobos.some((d) => l.url.includes(d)) && STATUS_DE_RECUSA.includes(l.status);
    const falhas = r.links.filter((l) => l.state === 'BROKEN')
      .map((l) => ({ status: l.status || null, url: l.url, pagina: l.parent || null }));
    return {
      total: r.links.length,
      quebrados: falhas.filter((l) => !recusado(l)),
      recusados: falhas.filter(recusado),
    };
  } catch (e) {
    return { erro: e.message };
  }
}

module.exports = { conferir };
