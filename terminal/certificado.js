// Lê o certificado HTTPS de um site (só no terminal: o navegador não mostra o certificado para extensões).
import tls from 'node:tls';
import { memoizar } from '../lib/util.js';

// Devolve { validoAte, autorizado, motivo } ou { erro }.
export const certificado = memoizar((host) => new Promise((resolve) => {
  const s = tls.connect({ host, port: 443, servername: host, timeout: 10000 }, () => {
    const c = s.getPeerCertificate();
    resolve({ validoAte: c?.valid_to ? new Date(c.valid_to) : null, autorizado: s.authorized, motivo: s.authorizationError });
    s.end();
  });
  s.on('timeout', () => { s.destroy(); resolve({ erro: 'tempo esgotado' }); });
  s.on('error', (e) => resolve({ erro: e.code || e.message }));
}));
