// Gera um .zip de uma pasta, sem dependências (deflate do próprio Node).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const TABELA = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function arquivos(pasta, base = pasta) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(pasta, e.name);
    return e.isDirectory() ? arquivos(p, base) : [[path.relative(base, p).split(path.sep).join('/'), p]];
  });
}

export function zipar(pasta, destino) {
  const locais = [];
  const centrais = [];
  let deslocamento = 0;
  for (const [nome, caminho] of arquivos(pasta)) {
    const dados = fs.readFileSync(caminho);
    const comprimido = zlib.deflateRawSync(dados, { level: 9 });
    const nomeBuf = Buffer.from(nome, 'utf8');
    const crc = crc32(dados);
    const cab = Buffer.alloc(30);
    cab.writeUInt32LE(0x04034b50, 0); cab.writeUInt16LE(20, 4); cab.writeUInt16LE(0x0800, 6); cab.writeUInt16LE(8, 8);
    cab.writeUInt32LE(0, 10); cab.writeUInt32LE(crc, 14); cab.writeUInt32LE(comprimido.length, 18); cab.writeUInt32LE(dados.length, 22);
    cab.writeUInt16LE(nomeBuf.length, 26); cab.writeUInt16LE(0, 28);
    locais.push(cab, nomeBuf, comprimido);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
    cen.writeUInt32LE(0, 12); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comprimido.length, 20); cen.writeUInt32LE(dados.length, 24);
    cen.writeUInt16LE(nomeBuf.length, 28); cen.writeUInt32LE(deslocamento, 42);
    centrais.push(cen, nomeBuf);
    deslocamento += 30 + nomeBuf.length + comprimido.length;
  }
  const central = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  const total = centrais.length / 2;
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(total, 8); fim.writeUInt16LE(total, 10);
  fim.writeUInt32LE(central.length, 12); fim.writeUInt32LE(deslocamento, 16);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, Buffer.concat([...locais, central, fim]));
}
