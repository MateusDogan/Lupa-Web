// O resultado organizado como o Lighthouse: notas de Desempenho, Acessibilidade, Melhores práticas e SEO,
// com os problemas de cada categoria embaixo. O resumo do terminal e o painel da extensão desenham a partir daqui.
//
// De onde vêm as notas:
// - terminal com Chrome: as quatro do Lighthouse (celular e computador);
// - extensão: desempenho medido na aba, acessibilidade pelo axe-core e as outras duas calculadas
//   com as conferências próprias e os pesos do Lighthouse (veja CRITERIOS);
// - terminal sem Chrome: desempenho estimado pelos arquivos, sem acessibilidade.

export const CATEGORIAS = [
  { id: 'desempenho', lh: 'performance', titulo: 'Desempenho' },
  { id: 'acessibilidade', lh: 'accessibility', titulo: 'Acessibilidade' },
  { id: 'praticas', lh: 'best-practices', titulo: 'Melhores práticas' },
  { id: 'seo', lh: 'seo', titulo: 'SEO' },
];
const DA_LH = Object.fromEntries(CATEGORIAS.map((c) => [c.lh, c.id]));

// Categoria de cada conferência própria (o id vem de tema() em cada módulo).
const CATEGORIA_DO_ITEM = {
  resposta: 'desempenho', 'tamanho-imagens': 'desempenho', compressao: 'desempenho', cache: 'desempenho',
  peso: 'desempenho', lentos: 'desempenho', bloqueantes: 'desempenho',
  lang: 'acessibilidade', alt: 'acessibilidade', h1: 'acessibilidade', 'ordem-titulos': 'acessibilidade', 'titulos-vazios': 'acessibilidade',
  https: 'praticas', certificado: 'praticas', 'http-para-https': 'praticas', cabecalhos: 'praticas', 'cabecalhos-github': 'praticas',
  misto: 'praticas', console: 'praticas', descontinuados: 'praticas', 'problemas-chrome': 'praticas',
  'proporcao-imagens': 'praticas', 'resolucao-imagens': 'praticas', doctype: 'praticas', charset: 'praticas', noopener: 'praticas', 'arquivos-quebrados': 'praticas', 'css-enderecos': 'praticas',
  titulo: 'seo', descricao: 'seo', viewport: 'seo', indexavel: 'seo', canonical: 'seo', opengraph: 'seo', 'og-imagem': 'seo',
  twitter: 'seo', favicon: 'seo', robots: 'seo', sitemap: 'seo', schema: 'seo', 'texto-links': 'seo', 'links-rastreaveis': 'seo',
};

// Auditorias do Lighthouse (e regras do axe) que repetem uma conferência própria: fica só a própria,
// que vem em português e diz qual arquivo ou texto corrigir.
const REPETE_PROPRIA = {
  'image-alt': 'alt', 'heading-order': 'ordem-titulos', 'html-has-lang': 'lang', 'document-title': 'titulo',
  'meta-description': 'descricao', canonical: 'canonical', 'robots-txt': 'robots', 'is-crawlable': 'indexavel',
  'is-on-https': 'https', doctype: 'doctype', charset: 'charset', 'link-text': 'texto-links',
  'crawlable-anchors': 'links-rastreaveis', 'redirects-http': 'http-para-https',
  'errors-in-console': 'console', deprecations: 'descontinuados', 'inspector-issues': 'problemas-chrome',
  'image-aspect-ratio': 'proporcao-imagens', 'image-size-responsive': 'resolucao-imagens',
};

// Notas próprias de Melhores práticas e SEO, com os pesos do Lighthouse 13 para o que dá para conferir sem ele.
// Um critério conta se a página tem algum item dele, e falha se algum desses itens tem um nível de `falha`.
const CRITERIOS = {
  praticas: [
    { ids: ['https', 'misto'], peso: 5 },
    { ids: ['http-para-https'], peso: 1 },
    { ids: ['doctype'], peso: 1 },
    { ids: ['charset'], peso: 1 },
    { ids: ['console', 'arquivos-quebrados', 'css-enderecos'], peso: 1 }, // erros no console (arquivo que não abre também aparece lá)
    { ids: ['descontinuados'], peso: 5 },
    { ids: ['problemas-chrome'], peso: 1 },
    { ids: ['proporcao-imagens'], peso: 1 },
    { ids: ['resolucao-imagens'], peso: 1 },
  ],
  seo: [
    { ids: ['indexavel', 'robots'], peso: 4.043478260869565 },
    { ids: ['titulo'], peso: 1 },
    { ids: ['descricao'], peso: 1 },
    { ids: ['texto-links'], peso: 1, falha: ['erro', 'aviso'] },
    { ids: ['links-rastreaveis'], peso: 1, falha: ['erro', 'aviso'] },
    { ids: ['robots'], peso: 1 },
    { ids: ['alt'], peso: 1 },
    { ids: ['canonical'], peso: 1 },
  ],
};

function notaPropria(categoria, itens) {
  let soma = 0;
  let total = 0;
  for (const c of CRITERIOS[categoria]) {
    const doCriterio = itens.filter((i) => c.ids.includes(i.id));
    if (!doCriterio.length) continue;
    const falhou = doCriterio.some((i) => (c.falha || ['erro']).includes(i.nivel));
    total += c.peso;
    if (!falhou) soma += c.peso;
  }
  return total ? Math.round((soma / total) * 100) : null;
}

// ---------- apresentação ----------
export const cor = (nota) => (nota === null || nota === undefined ? '⚪' : nota >= 90 ? '🟢' : nota >= 50 ? '🟡' : '🔴');
export const ICONE = { ok: '✅', aviso: '⚠️', erro: '❌', info: 'ℹ️' };

const EXPLICACAO = {
  'first-contentful-paint': 'demora para aparecer qualquer coisa na tela',
  'largest-contentful-paint': 'demora para aparecer o conteúdo principal',
  'total-blocking-time': 'a página fica travada, sem responder ao toque, enquanto carrega',
  'cumulative-layout-shift': 'o conteúdo pula de lugar enquanto carrega',
  'speed-index': 'a tela demora para ficar completa',
};
const num = (x, casas) => x.toFixed(casas).replace('.', ',');
export function formatarMetrica(m) {
  if (m.id === 'cumulative-layout-shift') return num(m.valor, 3);
  return m.valor >= 1000 ? `${num(m.valor / 1000, 1)} s` : `${Math.round(m.valor)} ms`;
}

const ROTULO = { mobile: '📱 Celular', desktop: '🖥️ Computador', navegador: '🌐 Nesta máquina', estimativa: '🧮 Sem Chrome' };
const problema = (nivel, texto) => ({ icone: ICONE[nivel], nivel, texto });
const ruim = (i) => i.nivel === 'aviso' || i.nivel === 'erro';
const itensDa = (p) => [...(p.praticas || []), ...(p.seo || []), ...(p.seguranca || []), ...(p.conteudo || []), ...(p.arquivos?.itens || [])];

// ---------- a visão ----------
export function visao(r) {
  const v = { data: r.data, infos: [], paginas: [], site: { categorias: [], hospedagem: [] }, links: r.links };
  if (r.descoberta) v.infos.push(`${r.paginas.length} página(s) encontradas pelo ${r.descoberta.origem === 'sitemap' ? 'sitemap' : 'caminho dos links internos'}${r.descoberta.total > r.paginas.length ? ` (de ${r.descoberta.total}; aumente "limitePaginas" para ver mais)` : ''}`);
  if (r.chrome?.erro) v.infos.push(`Medições no Chrome puladas: ${r.chrome.erro}`);

  const doSite = new Map(); // texto → item (aparece uma vez, mesmo com várias páginas)
  const hospedagem = new Set();

  for (const p of r.paginas) {
    const pg = { url: p.url, notas: [], avisos: [], categorias: [], semProblemas: [] };
    v.paginas.push(pg);
    if (p.erro) { pg.erro = p.erro; continue; }

    const itens = itensDa(p);
    const daPagina = [];
    for (const i of itens) {
      if (i.marca === 'hospedagem') hospedagem.add(i.texto.replace(/ \(ex\.:.*\)$/, ''));
      else if (i.marca === 'site') doSite.set(i.texto, i);
      else daPagina.push(i);
    }
    const cacheDaHospedagem = itens.some((i) => i.id === 'cache' && i.marca === 'hospedagem');

    // notas de cada aparelho
    const lhOk = (p.lighthouse || []).filter((l) => !l.erro);
    for (const l of p.lighthouse || []) {
      if (l.erro) { pg.avisos.push(`${ROTULO[l.modo] || l.modo}: ${l.modo === 'navegador' || l.proprio ? 'desempenho' : 'Lighthouse'} não mediu (${l.erro})`); continue; }
      const notas = {};
      if (l.modo === 'navegador' || l.proprio) {
        notas.desempenho = l.notas.find((n) => n.id === 'performance')?.nota ?? null;
        notas.acessibilidade = p.acessibilidade?.erro ? null : p.acessibilidade?.nota ?? null;
        notas.praticas = notaPropria('praticas', itens);
        notas.seo = notaPropria('seo', itens);
        if (l.observacao && !pg.avisos.some((a) => a.endsWith(`${l.observacao}.`))) pg.avisos.push(`Desempenho (${ROTULO[l.modo]}) ${l.observacao}.`);
        const vs = l.notas[0]?.valores || [];
        if (vs.length > 1 && Math.max(...vs) - Math.min(...vs) > 5) pg.avisos.push(`Desempenho (${ROTULO[l.modo]}) variou entre as execuções: ${vs.join(', ')}`);
        if (p.acessibilidade?.erro && !pg.avisos.some((a) => a.startsWith('Acessibilidade:'))) pg.avisos.push(`Acessibilidade: ${p.acessibilidade.erro}`);
      } else {
        for (const n of l.notas) if (DA_LH[n.id]) notas[DA_LH[n.id]] = n.nota;
        if (l.aviso) pg.avisos.push(`Aviso do Lighthouse (${ROTULO[l.modo]}): ${l.aviso}`);
        // as notas de cada execução, quando variam muito (vale desconfiar)
        for (const n of l.notas) {
          const vs = n.valores || [];
          if (DA_LH[n.id] && vs.length > 1 && Math.max(...vs) - Math.min(...vs) > 5) {
            pg.avisos.push(`${n.titulo} (${ROTULO[l.modo]}) variou entre as execuções: ${vs.join(', ')}`);
          }
        }
      }
      pg.notas.push({ modo: l.modo, rotulo: ROTULO[l.modo] || l.modo, notas });
    }
    if (!lhOk.length && p.arquivos?.estimativa) {
      const e = p.arquivos.estimativa;
      pg.notas.push({ modo: 'estimativa', rotulo: ROTULO.estimativa, notas: { desempenho: e.nota, acessibilidade: null, praticas: notaPropria('praticas', itens), seo: notaPropria('seo', itens) } });
      pg.avisos.push(`Sem Chrome: o desempenho é uma estimativa a partir dos arquivos${e.motivos.length ? ` (${e.motivos.join(', ')})` : ''}, não a nota do Lighthouse; acessibilidade não foi medida.`);
    }

    // problemas de cada categoria
    const principal = lhOk[0];
    const temProprio = new Set(itens.map((i) => i.id));
    const doLighthouse = new Map(); // id → problema, juntando celular e computador
    for (const l of lhOk) for (const x of l.problemas || []) if (!doLighthouse.has(x.id)) doLighthouse.set(x.id, x);

    for (const c of CATEGORIAS) {
      const lista = [];
      if (c.id === 'desempenho' && principal) {
        for (const m of (principal.metricas || []).filter((x) => x.pontuacao !== null && x.pontuacao < 0.9)) {
          lista.push({ icone: cor(m.pontuacao * 100), nivel: m.pontuacao < 0.5 ? 'erro' : 'aviso', texto: `${m.sigla} ${formatarMetrica(m)}: ${EXPLICACAO[m.id] || m.descricao}` });
        }
      }
      for (const x of doLighthouse.values()) {
        if (DA_LH[x.categoria] !== c.id) continue;
        if (REPETE_PROPRIA[x.id] && temProprio.has(REPETE_PROPRIA[x.id])) continue;
        if (c.id === 'desempenho') {
          // só o que tem economia estimada; as métricas já aparecem acima; o cache imposto pela hospedagem vai em "Todo o site"
          if (!x.valor || EXPLICACAO[x.id] || (cacheDaHospedagem && x.id === 'cache-insight')) continue;
        }
        lista.push(problema('aviso', `${x.titulo.replace(/\.$/, '')}${x.valor ? ` (${x.valor})` : ''}${x.alvos?.length ? `: ${x.alvos.join(' ; ')}` : ''}`));
      }
      if (c.id === 'acessibilidade') {
        for (const x of p.acessibilidade?.problemas || []) {
          if (REPETE_PROPRIA[x.id] && temProprio.has(REPETE_PROPRIA[x.id])) continue;
          lista.push(problema(x.nivel, x.texto));
        }
      }
      if (c.id === 'praticas' && p.html?.regras?.length) {
        const rs = p.html.regras;
        lista.push(problema('aviso', `HTML com erros: ${rs.slice(0, 4).map((x) => `${x.mensagem} (${x.regra}, linha ${x.linha}${x.quantidade > 1 ? `, ${x.quantidade} vezes` : ''})`).join('; ')}${rs.length > 4 ? `; e mais ${rs.length - 4} tipo(s)` : ''}`));
      }
      if (c.id === 'praticas' && p.html?.erro) lista.push(problema('info', `Não foi possível validar o HTML: ${p.html.erro}`));
      for (const i of daPagina) if (CATEGORIA_DO_ITEM[i.id] === c.id && ruim(i)) lista.push(problema(i.nivel, i.texto));

      const nota = pg.notas[0]?.notas[c.id] ?? null;
      if (!lista.length && nota !== null && nota < 90) {
        lista.push(problema('info', 'Nota abaixo de 90 sem um item específico para corrigir aqui; veja o relatório completo do Lighthouse (`--lighthouse`).'));
      }
      if (lista.length) pg.categorias.push({ ...c, nota, problemas: lista });
      else pg.semProblemas.push(c.titulo);
    }
  }

  for (const c of CATEGORIAS) {
    const lista = [...doSite.values()].filter((i) => CATEGORIA_DO_ITEM[i.id] === c.id && ruim(i)).map((i) => problema(i.nivel, i.texto));
    if (lista.length) v.site.categorias.push({ ...c, problemas: lista });
  }
  v.site.hospedagem = [...hospedagem];
  return v;
}

export { notaPropria, CRITERIOS };
