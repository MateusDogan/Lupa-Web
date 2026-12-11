// Melhores práticas que só dá para ver com a página aberta no Chrome, como o Lighthouse faz:
// erros no console, recursos descontinuados, problemas apontados pelo Chrome e imagens distorcidas
// ou em baixa resolução. O terminal e a extensão coletam os eventos do Chrome (DevTools Protocol)
// e rodam imagensNaPagina() dentro da página; resumir() transforma tudo em itens do relatório.
import { novosItens, lista } from './util.js';

// Roda dentro da página: tamanho real e exibido das imagens que contam para o Lighthouse
// (visíveis na primeira tela, sem object-fit, sem SVG, sem pixel art e sem srcset com "2x").
export function imagensNaPagina() {
  const vw = innerWidth;
  const vh = innerHeight;
  return [...document.images].filter((i) => i.complete && i.naturalWidth > 0).flatMap((i) => {
    const r = i.getBoundingClientRect();
    const estilo = getComputedStyle(i);
    const src = i.currentSrc || i.src;
    const visivel = r.width * r.height > 0 && r.top <= vh && r.bottom >= 0 && r.left <= vw && r.right >= 0 && r.height <= vh && r.width <= vw;
    if (!visivel || i.width <= 1 || i.height <= 1 || /\.svg(\?|$)|^data:image\/svg/i.test(src) || estilo.objectFit !== 'fill'
      || /pixelated|crisp-edges/.test(estilo.imageRendering) || / \d+(\.\d+)?x/.test(i.srcset)) return [];
    return [{ src, natural: [i.naturalWidth, i.naturalHeight], exibida: [i.width, i.height], dpr: devicePixelRatio || 1 }];
  });
}

// Eventos do Chrome que interessam, e como cada um vira uma anotação.
export const EVENTOS = ['Runtime.exceptionThrown', 'Log.entryAdded', 'Runtime.consoleAPICalled', 'Audits.issueAdded'];
export const ATIVAR = ['Runtime.enable', 'Log.enable', 'Audits.enable'];

export function anotar(metodo, p, coleta) {
  if (metodo === 'Runtime.exceptionThrown') coleta.console.push(p.exceptionDetails?.exception?.description?.split('\n')[0] || p.exceptionDetails?.text || 'erro de JavaScript');
  else if (metodo === 'Log.entryAdded' && p.entry?.level === 'error') coleta.console.push(p.entry.text);
  else if (metodo === 'Runtime.consoleAPICalled' && p.type === 'error') coleta.console.push(p.args?.map((a) => a.value ?? a.description ?? '').join(' ').trim() || 'console.error');
  else if (metodo === 'Audits.issueAdded') {
    const codigo = p.issue?.code || '';
    if (codigo === 'DeprecationIssue') coleta.descontinuados.push(p.issue.details?.deprecationIssueDetails?.type || 'recurso descontinuado');
    else if (PROBLEMAS[codigo]) coleta.problemas.push(PROBLEMAS[codigo]);
  }
}

// Os tipos de problema que o Lighthouse conta (inspector-issues)
const PROBLEMAS = {
  MixedContentIssue: 'conteúdo misto (http dentro de https)', CookieIssue: 'cookies', BlockedByResponseIssue: 'recurso bloqueado pela política de origem',
  HeavyAdIssue: 'anúncio pesado', ContentSecurityPolicyIssue: 'violação da Content-Security-Policy',
};

export const novaColeta = () => ({ console: [], descontinuados: [], problemas: [] });

const nomeDe = (u) => { try { return new URL(u).pathname.split('/').pop() || u; } catch { return u; } };
const unicos = (xs) => [...new Set(xs.filter(Boolean))];

// coleta: { console, descontinuados, problemas } (ou null, quando não houve acesso aos eventos); imagens: de imagensNaPagina()
export function resumir(coleta, imagens) {
  const { itens, add, tema } = novosItens();
  if (coleta) {
    const erros = unicos(coleta.console);
    tema('console');
    if (erros.length) add('erro', `${erros.length} erro(s) no console do navegador: ${lista(erros.map((e) => e.slice(0, 120)))}`);
    else add('ok', 'Nenhum erro no console');
    const desc = unicos(coleta.descontinuados);
    tema('descontinuados');
    if (desc.length) add('erro', `Usa recurso(s) descontinuado(s) pelo Chrome (podem parar de funcionar): ${lista(desc)}`);
    else add('ok', 'Nenhum recurso descontinuado');
    const probs = unicos(coleta.problemas);
    tema('problemas-chrome');
    if (probs.length) add('erro', `O Chrome apontou problema(s) na página (veja a aba Issues do DevTools): ${lista(probs)}`);
    else add('ok', 'Nenhum problema apontado pelo Chrome');
  }
  if (imagens) {
    // como o Lighthouse (image-aspect-ratio): a imagem de verdade (mais de 5 px) esticada em 2 px ou mais
    const distorcidas = imagens.filter(({ natural: [nw, nh], exibida: [w, h] }) => {
      if (nw <= 5 || nh <= 5) return false;
      const real = nw / nh;
      const alturaCerta = w / real;
      const larguraCerta = h * real;
      return alturaCerta < larguraCerta ? Math.abs(alturaCerta - h) >= 2 : Math.abs(larguraCerta - w) >= 2;
    });
    tema('proporcao-imagens');
    if (distorcidas.length) add('erro', `${distorcidas.length} imagem(ns) distorcida(s), exibida(s) em outra proporção: ${lista(distorcidas.map((i) => `${nomeDe(i.src)} (${i.natural.join('×')} exibida em ${i.exibida.join('×')})`))}`);
    else if (imagens.length) add('ok', 'Imagens na proporção certa');
    // resolução, como o Lighthouse (image-size-responsive): densidade da tela arredondada para 1, 1,5 ou 2,
    // e tolerância de 25% nas imagens maiores que 64 px
    const exigido = (i) => {
      const q = i.dpr >= 2 ? 2 : i.dpr >= 1.5 ? 1.5 : 1;
      const f = i.exibida[0] > 64 || i.exibida[1] > 64 ? 0.75 : 1;
      return [Math.ceil(f * q * i.exibida[0]), Math.ceil(f * q * i.exibida[1]), Math.ceil(q * i.exibida[0]), Math.ceil(q * i.exibida[1])];
    };
    const borradas = imagens.filter((i) => { const [w, h] = exigido(i); return i.natural[0] < w || i.natural[1] < h; });
    tema('resolucao-imagens');
    if (borradas.length) add('erro', `${borradas.length} imagem(ns) em baixa resolução para o tamanho exibido: ${lista(borradas.map((i) => { const e = exigido(i); return `${nomeDe(i.src)} (${i.natural.join('×')}, o ideal é ${e[2]}×${e[3]})`; }))}`);
    else if (imagens.length) add('ok', 'Imagens com resolução suficiente');
  }
  return itens;
}
