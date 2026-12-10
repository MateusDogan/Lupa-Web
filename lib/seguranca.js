// Segurança: HTTPS, vencimento do certificado, cabeçalhos de segurança e conteúdo misto.
const tls = require('node:tls');
const { memoizar } = require('./rede');

const certificadoDe = memoizar((host) => new Promise((resolve) => {
  const s = tls.connect({ host, port: 443, servername: host, timeout: 10000 }, () => {
    const c = s.getPeerCertificate();
    resolve({ validoAte: c?.valid_to ? new Date(c.valid_to) : null, autorizado: s.authorized, motivo: s.authorizationError });
    s.end();
  });
  s.on('timeout', () => { s.destroy(); resolve({ erro: 'tempo esgotado' }); });
  s.on('error', (e) => resolve({ erro: e.code || e.message }));
}));

// pagina: { url, headers }, doc: resultado de dom.ler
async function conferir(pagina, doc) {
  const itens = [];
  // marca: 'site' (vale para o site todo, aparece uma vez) ou 'hospedagem' (o site não consegue corrigir)
  let escopo;
  const add = (nivel, texto, marca = escopo) => itens.push(marca ? { nivel, texto, marca } : { nivel, texto });
  const u = new URL(pagina.url);
  const h = pagina.headers;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) || u.hostname.endsWith('.localhost');

  escopo = 'site';
  if (u.protocol !== 'https:') {
    add(local ? 'info' : 'erro', local ? 'Endereço local sem HTTPS (normal em desenvolvimento)' : 'A página não usa HTTPS');
  } else {
    add('ok', 'HTTPS');
    const c = await certificadoDe(u.hostname);
    if (c.erro) add('aviso', `Não foi possível ler o certificado (${c.erro})`);
    else if (!c.autorizado) add('erro', `Certificado inválido (${c.motivo})`);
    else if (c.validoAte) {
      const dias = Math.floor((c.validoAte - Date.now()) / 86400000);
      const data = c.validoAte.toLocaleDateString('pt-BR');
      add(dias < 15 ? 'erro' : dias < 30 ? 'aviso' : 'ok', `Certificado vence em ${data} (${dias} dias)`);
    }
  }

  // cabeçalhos; CSP e Referrer-Policy também valem em <meta>
  const metaHttp = (nome) => doc.tags('meta').find((t) => (t.attr['http-equiv'] || '').toLowerCase() === nome)?.attr.content;
  const csp = h.get('content-security-policy') || metaHttp('content-security-policy');
  const referrer = h.get('referrer-policy') || doc.meta('referrer');
  const cabecalhos = [
    ...(u.protocol === 'https:' ? [['Strict-Transport-Security (HSTS)', h.get('strict-transport-security')]] : []),
    ['Content-Security-Policy', csp],
    ['X-Content-Type-Options', h.get('x-content-type-options')],
    ['Referrer-Policy', referrer],
    ['Permissions-Policy', h.get('permissions-policy')],
    ['Proteção contra iframe (X-Frame-Options ou frame-ancestors)', h.get('x-frame-options') || (/frame-ancestors/i.test(h.get('content-security-policy') || '') ? 'sim' : null)],
  ];
  const presentes = cabecalhos.filter(([, v]) => v).map(([n]) => n);
  const ausentes = cabecalhos.filter(([, v]) => !v).map(([n]) => n);
  if (presentes.length) add('ok', `Cabeçalhos presentes: ${presentes.join(', ')}`);
  const github = /github\.com/i.test(h.get('server') || '');
  if (ausentes.length) add('aviso', `Cabeçalhos ausentes: ${ausentes.join(', ')}`, github ? 'hospedagem' : 'site');
  if (ausentes.length && github) {
    add('info', 'O GitHub Pages não deixa configurar cabeçalhos; CSP e Referrer-Policy podem ir em <meta> no HTML');
  }

  escopo = undefined;

  // conteúdo misto: recursos http:// numa página https://
  if (u.protocol === 'https:') {
    const recursos = [
      ...doc.tags('img|script|iframe|source|video|audio').map((t) => t.attr.src),
      ...doc.tags('link').filter((t) => /stylesheet|icon|preload/i.test(t.attr.rel || '')).map((t) => t.attr.href),
    ].filter((s) => s && /^http:\/\//i.test(s));
    if (recursos.length) add('erro', `Conteúdo misto (arquivos http:// numa página https://): ${recursos.slice(0, 3).join(', ')}`);
  }

  return itens;
}

module.exports = { conferir };
