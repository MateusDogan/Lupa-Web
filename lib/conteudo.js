// Conteúdo: imagens sem alt ou sem tamanho, títulos (h1–h6) e links que abrem em nova aba.
import { novosItens, lista } from './util.js';

const nomeImg = (src) => (src || '?').split(/[?#]/)[0].split('/').pop() || src;

function conferir(doc) {
  const { itens, add, tema } = novosItens();

  // imagens
  const imgs = doc.tags('img');
  const semAlt = imgs.filter((t) => !('alt' in t.attr));
  tema('alt');
  if (semAlt.length) add('erro', `${semAlt.length} imagem(ns) sem alt: ${lista(semAlt.map((t) => nomeImg(t.attr.src)))}`);
  else if (imgs.length) add('ok', `Todas as ${imgs.length} imagens têm alt`);
  const semTamanho = imgs.filter((t) => !t.attr.width || !t.attr.height);
  tema('tamanho-imagens');
  if (semTamanho.length) add('aviso', `${semTamanho.length} imagem(ns) sem width e height (o layout pode pular enquanto carregam): ${lista(semTamanho.map((t) => nomeImg(t.attr.src)))}`);

  // títulos
  const titulos = doc.textos('h[1-6]');
  const h1 = titulos.filter((t) => t.tag === 'h1');
  tema('h1');
  if (!h1.length) add('erro', 'Sem h1 (o título principal da página)');
  else if (h1.length > 1) add('aviso', `${h1.length} h1 na página; o normal é um só`);
  else add('ok', `h1: "${h1[0].texto.slice(0, 70)}"`);
  const saltos = [];
  for (let i = 1; i < titulos.length; i++) {
    const de = +titulos[i - 1].tag[1]; const para = +titulos[i].tag[1];
    if (para > de + 1) saltos.push(`h${de} → h${para} ("${titulos[i].texto.slice(0, 30)}")`);
  }
  tema('ordem-titulos');
  if (saltos.length) add('aviso', `Títulos pulam nível: ${lista(saltos)}`);
  else if (titulos.length > 1) add('ok', 'Títulos em ordem');
  const vazios = titulos.filter((t) => !t.texto);
  tema('titulos-vazios');
  if (vazios.length) add('info', `${vazios.length} título(s) vazio(s) no HTML (normal se o JavaScript preenche depois, como em pop-ups)`);

  // links em nova aba
  const novaAba = doc.tags('a').filter((t) => (t.attr.target || '').toLowerCase() === '_blank');
  const semNoopener = novaAba.filter((t) => !/\bnoopener\b|\bnoreferrer\b/i.test(t.attr.rel || ''));
  tema('noopener');
  if (semNoopener.length) add('info', `${semNoopener.length} link(s) com target="_blank" sem rel="noopener" (navegadores atuais já protegem, mas vale incluir)`);

  return itens;
}

export { conferir };
