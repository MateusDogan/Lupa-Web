// Speed Index: o quão rápido a tela se completa, calculado como o Lighthouse (biblioteca speedline):
// capturas da tela durante a carga, histograma de cores de cada uma (ignorando o branco) e,
// a cada captura, quanto ela já se parece com a tela final. SI = soma do tempo × parte que falta.

// Roda num navegador (página ou service worker): transforma as capturas JPEG em histogramas.
// capturas: [{ t, jpeg (base64) }] → [{ t, hist: [[256], [256], [256]] }]
export async function histogramas(capturas) {
  const saida = [];
  for (const c of capturas) {
    const bytes = Uint8Array.from(atob(c.jpeg), (x) => x.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    const tela = new OffscreenCanvas(img.width, img.height);
    const ctx = tela.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    const hist = [new Array(256).fill(0), new Array(256).fill(0), new Array(256).fill(0)];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] >= 249 && d[i + 1] >= 249 && d[i + 2] >= 249) continue; // branco não conta
      hist[0][d[i]]++;
      hist[1][d[i + 1]]++;
      hist[2][d[i + 2]]++;
    }
    saida.push({ t: c.t, hist });
  }
  return saida;
}

// Progresso visual de 0 a 100, como o speedline: quanto do caminho da primeira até a última tela já foi feito.
function progresso(atual, inicial, final) {
  let acerto = 0;
  let total = 0;
  for (let c = 0; c < 3; c++) {
    for (let v = 0; v < 256; v++) {
      const ate = Math.abs(final[c][v] - inicial[c][v]);
      acerto += Math.min(Math.abs(atual[c][v] - inicial[c][v]), ate);
      total += ate;
    }
  }
  return total === 0 ? 100 : Math.floor((acerto / total) * 100);
}

// quadros: [{ t (ms, mesmo relógio de inicio), hist }]; inicio: começo da navegação (ms). Devolve ms ou null.
// fcp (ms, opcional): capturas antes do primeiro conteúdo são descartadas; numa aba recarregada,
// elas ainda mostram a página anterior.
export function speedIndex(quadros, inicio, fcp = 0) {
  if (!quadros.length) return null;
  // começa com uma tela em branco, como o speedline (branco não conta no histograma)
  const vazio = [new Array(256).fill(0), new Array(256).fill(0), new Array(256).fill(0)];
  const ordem = [{ t: inicio, hist: vazio }, ...[...quadros].filter((q) => q.t >= inicio + (fcp || 0) - 16).sort((a, b) => a.t - b.t)];
  const inicial = ordem[0].hist;
  const final = ordem[ordem.length - 1].hist;
  const ps = ordem.map((q) => progresso(q.hist, inicial, final));
  const primeiro = ps.findIndex((p) => p > 0);
  if (primeiro < 0) return null;
  let si = ordem[primeiro].t - inicio;
  let antes = ordem[0].t;
  let pAntes = ps[0] / 100;
  ordem.forEach((q, i) => {
    if (q.t > ordem[primeiro].t) si += (q.t - antes) * (1 - pAntes);
    antes = q.t;
    pAntes = ps[i] / 100;
  });
  return Math.max(0, si);
}
