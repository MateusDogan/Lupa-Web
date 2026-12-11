// Desempenho medido na própria aba do navegador, sem Lighthouse (para a extensão).
// medir() roda dentro da página; nota() é só conta e roda em qualquer lugar.
//
// Diferença para o Lighthouse: aqui é a carga real, no seu computador e na sua internet.
// O Lighthouse no celular simula um aparelho e uma internet lentos, então costuma dar números piores.

// Curvas e pesos do Lighthouse 13 (de cada auditoria: p10 = nota 90, median = nota 50).
// O Speed Index precisa de capturas da tela (lib/speedindex.js); sem ele, os pesos são redistribuídos.
const CURVAS = {
  desktop: {
    'first-contentful-paint': { p10: 934, median: 1600 },
    'largest-contentful-paint': { p10: 1200, median: 2400 },
    'total-blocking-time': { p10: 150, median: 350 },
    'cumulative-layout-shift': { p10: 0.1, median: 0.25 },
    'speed-index': { p10: 1311, median: 2300 },
  },
  mobile: {
    'first-contentful-paint': { p10: 1800, median: 3000 },
    'largest-contentful-paint': { p10: 2500, median: 4000 },
    'total-blocking-time': { p10: 200, median: 600 },
    'cumulative-layout-shift': { p10: 0.1, median: 0.25 },
    'speed-index': { p10: 3387, median: 5800 },
  },
};
const PESOS = {
  'first-contentful-paint': 10,
  'largest-contentful-paint': 25,
  'total-blocking-time': 30,
  'cumulative-layout-shift': 25,
  'speed-index': 10,
};
const SIGLAS = {
  'first-contentful-paint': ['FCP', 'primeiro conteúdo na tela'],
  'largest-contentful-paint': ['LCP', 'maior conteúdo na tela'],
  'total-blocking-time': ['TBT', 'tempo com a página travada'],
  'cumulative-layout-shift': ['CLS', 'quanto o layout pula'],
  'speed-index': ['SI', 'velocidade com que a tela se completa'],
};

// Aproximação da função erro, a mesma que o Lighthouse usa.
function erf(x) {
  const sinal = Math.sign(x);
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return sinal * (1 - y * Math.exp(-x * x));
}

// Posição na curva log-normal do Lighthouse (0 a 1).
function percentil({ p10, median }, valor) {
  if (valor <= 0) return 1;
  const x = (Math.log(valor / median) * 0.9061938024368232) / -Math.log(p10 / median);
  const p = (1 - erf(x)) / 2;
  if (valor <= p10) return Math.max(0.9, Math.min(1, p));
  if (valor <= median) return Math.max(0.5, Math.min(0.89999999999999, p));
  return Math.max(0, Math.min(0.49999999999999, p));
}

// Pontuação de 0 a 1 de uma métrica, igual à do Lighthouse: bônus pequeno acima de 0,9
// (para mais notas máximas chegarem a 1) e corte em duas casas.
function pontuar(curva, valor) {
  let p = percentil(curva, valor);
  if (p > 0.9) p += 0.05 * (p - 0.9);
  return Math.floor(p * 100) / 100;
}

// valores: { 'largest-contentful-paint': ms, ... } → { nota (0–100), metricas: [...] } no formato do relatório
function nota(valores, aparelho = 'desktop') {
  const metricas = [];
  let soma = 0;
  let pesos = 0;
  for (const [id, curva] of Object.entries(CURVAS[aparelho])) {
    const valor = valores[id];
    if (valor === undefined || valor === null) continue;
    const pontuacao = pontuar(curva, valor);
    soma += pontuacao * PESOS[id];
    pesos += PESOS[id];
    metricas.push({ id, sigla: SIGLAS[id][0], descricao: SIGLAS[id][1], valor, pontuacao });
  }
  return { nota: pesos ? Math.round((soma / pesos) * 100) : null, metricas };
}

// ---------- coleta na página ----------
// Para ver os travamentos (TBT) do começo, iniciar() precisa rodar cedo, antes do resto da página
// (na extensão: content script com run_at "document_start"). LCP, CLS e FCP o navegador guarda
// mesmo para quem chega depois.

function iniciar() {
  const dados = { lcp: null, fcp: null, tarefasLongas: [], pulos: [], interagiu: false };
  const observar = (tipo, fn) => {
    try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type: tipo, buffered: true }); } catch { /* tipo não suportado */ }
  };
  observar('paint', (e) => { if (e.name === 'first-contentful-paint') dados.fcp = e.startTime; });
  // o LCP para de mudar depois que a pessoa interage com a página
  observar('largest-contentful-paint', (e) => { if (!dados.interagiu) dados.lcp = e.startTime; });
  observar('layout-shift', (e) => { if (!e.hadRecentInput) dados.pulos.push({ t: e.startTime, valor: e.value }); });
  observar('longtask', (e) => dados.tarefasLongas.push({ t: e.startTime, duracao: e.duration }));
  for (const ev of ['keydown', 'pointerdown']) addEventListener(ev, () => { dados.interagiu = true; }, { once: true, capture: true });
  return dados;
}

// CLS: a maior "janela" de pulos (pulos com menos de 1 s entre si, janela de até 5 s)
function cls(pulos) {
  let maior = 0;
  let atual = 0;
  let inicio = 0;
  let anterior = -Infinity;
  for (const p of [...pulos].sort((a, b) => a.t - b.t)) {
    if (p.t - anterior > 1000 || p.t - inicio > 5000) { atual = 0; inicio = p.t; }
    atual += p.valor;
    anterior = p.t;
    maior = Math.max(maior, atual);
  }
  return maior;
}

// TBT: soma do que passa de 50 ms em cada tarefa longa depois do primeiro conteúdo e até 5 s depois da carga
// (o que vem depois, como cliques ou a própria auditoria, não é carregamento)
function tbt(tarefas, fcp, ate = Infinity) {
  return tarefas.filter((t) => t.t >= (fcp ?? 0) && t.t < ate)
    .reduce((s, t) => s + Math.max(0, t.duracao - 50), 0);
}

// Espera a página terminar de carregar e mais `folga` ms, e devolve o resultado no formato do relatório.
async function medir(dados = iniciar(), { folga = 3000, aparelho = 'desktop' } = {}) {
  if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
  await new Promise((r) => setTimeout(r, folga));
  const nav = performance.getEntriesByType('navigation')[0];
  const valores = {
    'first-contentful-paint': dados.fcp,
    'largest-contentful-paint': dados.lcp,
    'total-blocking-time': tbt(dados.tarefasLongas, dados.fcp, nav?.loadEventEnd ? nav.loadEventEnd + 5000 : Infinity),
    'cumulative-layout-shift': cls(dados.pulos),
  };
  const { nota: n, metricas } = nota(valores, aparelho);
  return {
    modo: 'navegador',
    observacao: 'medido sem simular um celular lento (o terminal simula)',
    notas: [{ id: 'performance', titulo: 'Desempenho', nota: n }],
    metricas,
    problemas: [],
    tempos: nav ? { respostaMs: Math.round(nav.responseStart), carregouMs: Math.round(nav.loadEventEnd) } : null,
  };
}

// Acrescenta o Speed Index (ms) a um resultado de medir() e recalcula a nota.
function comSpeedIndex(r, si, aparelho) {
  if (si === null || si === undefined || !r.metricas) return r;
  const valores = Object.fromEntries(r.metricas.map((m) => [m.id, m.valor]));
  valores['speed-index'] = si;
  const { nota: n, metricas } = nota(valores, aparelho);
  return { ...r, metricas, notas: [{ ...r.notas[0], nota: n }] };
}

export { comSpeedIndex, CURVAS, PESOS, pontuar, nota, iniciar, medir, cls, tbt };
