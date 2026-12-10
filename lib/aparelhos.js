// Condições que o Lighthouse simula em cada aparelho, usadas pelo terminal e pela extensão.
// Aplicadas de verdade, como no modo "devtools" do Lighthouse: latência x3,75 e velocidade x0,9.
const kbps = (k) => (k * 1024) / 8; // em bytes por segundo, como o Chrome pede
export const APARELHOS = {
  mobile: {
    tela: { width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true },
    agente: 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36',
    rede: { offline: false, latency: 150 * 3.75, downloadThroughput: kbps(1638.4 * 0.9), uploadThroughput: kbps(750 * 0.9) },
    processador: 4,
    observacao: 'medido simulando um celular lento, como o Lighthouse (processador 4x mais lento e internet 4G lenta)',
  },
  desktop: {
    tela: { width: 1350, height: 940, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
    agente: null,
    rede: { offline: false, latency: 40 * 3.75, downloadThroughput: kbps(10240 * 0.9), uploadThroughput: kbps(10240 * 0.9) },
    processador: 1,
    observacao: 'medido simulando um computador com banda larga, como o Lighthouse',
  },
};
