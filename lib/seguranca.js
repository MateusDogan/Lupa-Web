// Segurança: HTTPS, vencimento do certificado (quando há como lê-lo), cabeçalhos de segurança e conteúdo misto.
import { novosItens, ehGithub } from './util.js';
import { buscar } from './rede.js';

// a versão http:// da página leva para o https://? (uma vez por site, com a primeira página auditada;
// a raiz do domínio pode nem ter site, como em usuario.github.io/projeto/)
const porSite = new Map();
function redirecionaDe(u) {
  if (!porSite.has(u.host)) {
    const http = `http://${u.host}${u.pathname}`;
    porSite.set(u.host, buscar(http, { corpo: false, timeout: 10000 })
      .then((r) => (r.erro ? { erro: r.erro } : { https: r.url.startsWith('https://'), http })));
  }
  return porSite.get(u.host);
}

// pagina: { url, headers }, doc: resultado de dom.ler
// certificado(host): opcional; sem ele (como no navegador) o vencimento não é conferido
async function conferir(pagina, doc, { certificado } = {}) {
  const { itens, add, escopo, tema } = novosItens();
  const u = new URL(pagina.url);
  const h = pagina.headers;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) || u.hostname.endsWith('.localhost');

  escopo('site');
  tema('https');
  if (u.protocol !== 'https:') {
    add(local ? 'info' : 'erro', local ? 'Endereço local sem HTTPS (normal em desenvolvimento)' : 'A página não usa HTTPS');
  } else {
    add('ok', 'HTTPS');
    tema('certificado');
    const c = certificado ? await certificado(u.hostname) : null;
    if (!c) { /* sem como ler o certificado aqui */ } else if (c.erro) add('aviso', `Não foi possível ler o certificado (${c.erro})`);
    else if (!c.autorizado) add('erro', `Certificado inválido (${c.motivo})`);
    else if (c.validoAte) {
      const dias = Math.floor((c.validoAte - Date.now()) / 86400000);
      const data = c.validoAte.toLocaleDateString('pt-BR');
      add(dias < 15 ? 'erro' : dias < 30 ? 'aviso' : 'ok', `Certificado vence em ${data} (${dias} dias)`);
    }
    tema('http-para-https');
    const r = await redirecionaDe(u);
    if (r.erro) { /* http:// fechado: nada a redirecionar */ } else if (r.https) add('ok', 'O endereço http:// leva para o https://');
    else add('erro', `O endereço ${r.http} não leva para o https://`);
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
  tema('cabecalhos');
  if (presentes.length) add('ok', `Cabeçalhos presentes: ${presentes.join(', ')}`);
  const github = ehGithub(h);
  if (ausentes.length) add('aviso', `Cabeçalhos ausentes: ${ausentes.join(', ')}`, github ? 'hospedagem' : 'site');
  tema('cabecalhos-github');
  if (ausentes.length && github) {
    add('info', 'O GitHub Pages não deixa configurar cabeçalhos; CSP e Referrer-Policy podem ir em <meta> no HTML');
  }

  escopo(undefined);

  // documento
  tema('doctype');
  if (doc.doctype) add('ok', 'Começa com <!doctype html>');
  else add('erro', 'Sem <!doctype html> no começo (o navegador entra no modo de compatibilidade)');
  tema('charset');
  const charset = /charset=/i.test(h.get('content-type') || '') || doc.tags('meta').some((t) => t.attr.charset || /charset=/i.test(t.attr.content || ''));
  if (charset) add('ok', 'Codificação de caracteres declarada');
  else add('erro', 'Sem codificação de caracteres declarada (<meta charset="utf-8">)');

  // conteúdo misto: recursos http:// numa página https://
  tema('misto');
  if (u.protocol === 'https:') {
    const recursos = [
      ...doc.tags('img|script|iframe|source|video|audio').map((t) => t.attr.src),
      ...doc.tags('link').filter((t) => /stylesheet|icon|preload/i.test(t.attr.rel || '')).map((t) => t.attr.href),
    ].filter((s) => s && /^http:\/\//i.test(s));
    if (recursos.length) add('erro', `Conteúdo misto (arquivos http:// numa página https://): ${recursos.slice(0, 3).join(', ')}`);
  }

  return itens;
}

export { conferir };
