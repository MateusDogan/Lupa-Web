// Leitura simples de HTML, sem dependências. Não é um parser completo, mas basta para páginas comuns.

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodificar(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

function atributos(s) {
  const a = {};
  for (const m of s.matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    a[m[1].toLowerCase()] = decodificar(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return a;
}

// HTML sem comentários e sem o conteúdo de <script> e <style>, para não achar tags falsas lá dentro
function limpo(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, '$1$2')
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, '$1$2');
}

// Lê o documento uma vez e devolve funções de consulta.
// A mesma página é lida por várias conferências (arquivos, links...): guarda as últimas leituras.
const lidas = new Map();
function ler(html) {
  if (lidas.has(html)) return lidas.get(html);
  const doc = lerDeVerdade(html);
  lidas.set(html, doc);
  if (lidas.size > 25) lidas.delete(lidas.keys().next().value);
  return doc;
}

function lerDeVerdade(html) {
  const semRuido = limpo(html);
  const semTags = (s) => decodificar(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  return {
    // tags('meta') ou tags('h[1-6]') → [{ tag, attr, indice }]
    tags(nome) {
      return [...semRuido.matchAll(new RegExp(`<(${nome})\\b([^>]*)>`, 'gi'))]
        .map((m) => ({ tag: m[1].toLowerCase(), attr: atributos(m[2]), indice: m.index }));
    },
    // textos('h[1-6]') → [{ tag, attr, texto }] na ordem do documento
    textos(nome) {
      return [...semRuido.matchAll(new RegExp(`<(${nome})\\b([^>]*)>([\\s\\S]*?)</\\1>`, 'gi'))]
        .map((m) => ({ tag: m[1].toLowerCase(), attr: atributos(m[2]), texto: semTags(m[3]) }));
    },
    // conteúdo bruto de scripts de um tipo, como application/ld+json
    scripts(tipo) {
      return [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
        .filter((m) => (atributos(m[1]).type || '').toLowerCase() === tipo)
        .map((m) => m[2]);
    },
    // <meta name|property="x" content> → content
    meta(chave) {
      const m = this.tags('meta').find((t) => (t.attr.name || t.attr.property || '').toLowerCase() === chave);
      return m ? m.attr.content ?? '' : null;
    },
    // começa com <!doctype html> (antes só pode haver espaços e comentários)
    doctype: /^\uFEFF?\s*(<!--[\s\S]*?-->\s*)*<!doctype\s+html\b/i.test(html),
    // <head> termina onde aparece </head> ou <body>
    fimDoHead: (() => { const i = semRuido.search(/<\/head>|<body\b/i); return i < 0 ? Infinity : i; })(),
  };
}

export { ler };
