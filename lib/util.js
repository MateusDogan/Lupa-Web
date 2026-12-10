// Pequenas funções usadas por vários módulos.

// Lista de itens do relatório: { id, nivel: 'ok' | 'aviso' | 'erro' | 'info', texto, marca? }.
// id: qual conferência gerou o item (define a categoria e entra nas notas; veja lib/visao.js).
// marca: 'site' (vale para o site todo, aparece uma vez) ou 'hospedagem' (o site não consegue corrigir).
// tema(id) e escopo(marca) valem para os próximos itens.
function novosItens() {
  const itens = [];
  let padrao;
  let atual;
  const add = (nivel, texto, marca = padrao) => itens.push({ id: atual, nivel, texto, ...(marca ? { marca } : {}) });
  return { itens, add, escopo: (m) => { padrao = m; }, tema: (id) => { atual = id; } };
}

// "a, b, c e mais 2"
const lista = (xs, n = 3) => `${xs.slice(0, n).join(', ')}${xs.length > n ? ` e mais ${xs.length - n}` : ''}`;

const kb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.round(b / 1024)} KB`);

// Executa fn em cada item, no máximo `limite` de cada vez, mantendo a ordem.
async function emLotes(itens, limite, fn) {
  const saida = new Array(itens.length);
  let i = 0;
  const trabalhador = async () => { while (i < itens.length) { const k = i++; saida[k] = await fn(itens[k], k); } };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return saida;
}

// Guarda o resultado de uma função assíncrona por chave (ex.: robots.txt de cada site).
function memoizar(fn) {
  const cache = new Map();
  return (chave) => { if (!cache.has(chave)) cache.set(chave, fn(chave)); return cache.get(chave); };
}

// Servidor do GitHub Pages, que não deixa configurar cabeçalhos nem cache.
const ehGithub = (headers) => /github\.com/i.test(headers.get('server') || '');

// tamanho em bytes de um texto (UTF-8), igual no Node e no navegador
const bytesDe = (s) => new TextEncoder().encode(s).length;

// Junta valores de várias execuções: mediana (padrão) ou média.
function combinar(valores, calculo = 'mediana') {
  if (calculo === 'media') return valores.reduce((a, b) => a + b, 0) / valores.length;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export { combinar, bytesDe, novosItens, lista, kb, emLotes, memoizar, ehGithub };
