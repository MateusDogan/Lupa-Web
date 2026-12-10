// Configurações da extensão, guardadas no Chrome (sincronizam entre os seus computadores, se a sincronização estiver ligada).
// Equivalem às do qa.config.json do terminal.
const PADRAO = {
  simularCelular: true,
  detalhado: false,
  recusamRobos: ['linkedin.com', 'instagram.com'],
};

export async function lerConfiguracoes() {
  return { ...PADRAO, ...(await chrome.storage.sync.get(Object.keys(PADRAO))) };
}

export function salvarConfiguracoes(mudancas) {
  return chrome.storage.sync.set(mudancas);
}
