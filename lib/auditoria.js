// Conferências de uma página já baixada, iguais no terminal e na extensão.
import { ler } from './dom.js';
import * as seo from './seo.js';
import * as seguranca from './seguranca.js';
import * as conteudo from './conteudo.js';
import * as recursos from './recursos.js';

// url: endereço pedido; b: resultado de rede.baixar (sem erro)
// validarHtml(html): html.validar no terminal; na extensão, a página isolada que roda o html-validate
// certificado(host): opcional, só existe no terminal
// Devolve { html, seo, seguranca, conteudo, arquivos }.
async function conferirPagina(url, b, { validarHtml, certificado } = {}) {
  const doc = ler(b.html);
  const pagina = { url: b.url || url, headers: b.headers, ms: b.ms, html: b.html };
  const [h, s, seg, c, arquivos] = await Promise.all([
    validarHtml ? validarHtml(b.html) : { erro: 'validação de HTML indisponível' }, seo.conferir(url, doc), seguranca.conferir(pagina, doc, { certificado }),
    conteudo.conferir(doc), recursos.conferir(pagina, doc),
  ]);
  return { html: h, seo: s, seguranca: seg, conteudo: c, arquivos };
}

export { conferirPagina };
