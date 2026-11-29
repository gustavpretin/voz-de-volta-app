// Gera todos os arquivos da logo do Voz de Volta a partir de um desenho so.
// Uso (so no computador de desenvolvimento): node marca/gerar.mjs
// Precisa do Node e do Microsoft Edge. Sem dependencias: o Edge, sem janela, transforma os SVG em PNG.
// Para mudar a logo: troque glifo() e glifo16() abaixo e rode de novo.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const CONTORNOS = JSON.parse(fs.readFileSync(path.join(AQUI, 'contornos.json'), 'utf8'));

// Paleta: a mesma da Zeliane.
const TINTA = '#172447', PAPEL = '#F1F3F7', AMBAR = '#E19A3C';

// O simbolo: duas aspas. Caixa de 64x64; c e a cor principal, a e o acento.
const ASPA = '<path d="M-8.5 0C-8.5-13-2-20 7-22L8.5-15.5C3-13.5 1-10 1-7Z"/><circle r="8.5"/>';
const glifo = (c, a) =>
  `<g transform="translate(22 39)" fill="${c}">${ASPA}</g><g transform="translate(43 39)" fill="${a}">${ASPA}</g>`;
// Desenho proprio para 16 px: cada quadrado de 4 unidades cai em 1 pixel inteiro.
const aspa16 = (x, cor) =>
  `<g fill="${cor}"><rect x="${x + 4}" y="16" width="8" height="8"/><rect x="${x}" y="24" width="8" height="8"/><rect x="${x}" y="32" width="16" height="16"/></g>`;
const glifo16 = (c, a) => aspa16(12, c) + aspa16(36, a);

const svg = (viewBox, dentro, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Voz de Volta"${extra}><title>Voz de Volta</title>\n${dentro}\n</svg>\n`;
const fundo = (raio) => `<rect width="64" height="64" rx="${raio}" fill="${TINTA}"/>`;
const texto = (qual, x, linhaDeBase, corpo, cor, extra = '') =>
  `<path transform="translate(${x} ${linhaDeBase}) scale(${corpo / 100})" fill="${cor}"${extra} d="${CONTORNOS[qual].d}"/>`;
const largura = (qual, corpo) => CONTORNOS[qual].largura * corpo / 100;

// Versao horizontal: o nome com as maiusculas centradas na altura do icone.
const CORPO = 48, BASE = 32 + 0.66 * CORPO / 2;
const larguraNome = largura('nome', CORPO);

const arquivos = {
  'voz-de-volta-icone.svg': svg('0 0 64 64', fundo(14) + glifo(PAPEL, AMBAR)),
  'voz-de-volta-icone-16.svg': svg('0 0 64 64', fundo(12) + glifo16(PAPEL, AMBAR)),
  'voz-de-volta-simbolo.svg': svg('0 0 64 64', glifo(TINTA, AMBAR)),
  'voz-de-volta-simbolo-negativo.svg': svg('0 0 64 64', glifo(PAPEL, AMBAR)),
  'voz-de-volta-simbolo-mono.svg': svg('0 0 64 64', glifo('currentColor', 'currentColor')),
  'voz-de-volta-horizontal.svg': svg(`0 0 ${Math.ceil(82 + larguraNome + 4)} 64`,
    fundo(14) + glifo(PAPEL, AMBAR) + texto('nome', 82, BASE, CORPO, TINTA)),
  'voz-de-volta-horizontal-negativo.svg': svg(`0 0 ${Math.ceil(56 + larguraNome + 4)} 64`,
    `<g transform="translate(-10 0)">${glifo(PAPEL, AMBAR)}</g>` + texto('nome', 56, BASE, CORPO, PAPEL)),
  'previa-social.svg': svg('0 0 1280 640',
    `<rect width="1280" height="640" fill="${TINTA}"/>` +
    `<g transform="translate(60 150) scale(5.3)">${glifo(PAPEL, AMBAR)}</g>` +
    texto('nome', 420, 300, 112, PAPEL) +
    texto('frase', 422, 372, 25.5, PAPEL, ' opacity="0.82"') +
    texto('assinatura', 422, 470, 30, AMBAR))
};
for (const [nome, conteudo] of Object.entries(arquivos)) fs.writeFileSync(path.join(AQUI, nome), conteudo);

// ---------- PNGs e .ico ----------
const hH = 64, wH = Math.ceil(82 + larguraNome + 4), wHN = Math.ceil(56 + larguraNome + 4);
const TAMANHOS_ICO = [16, 24, 32, 48, 64, 128, 256];
const tarefas = [];
for (const t of [...new Set([...TAMANHOS_ICO, 512])]) {
  tarefas.push({ nome: `icone-${t}`, svg: t === 16 ? 'voz-de-volta-icone-16.svg' : 'voz-de-volta-icone.svg', w: t, h: t, cru: t < 256 });
}
tarefas.push({ nome: 'horizontal-600', svg: 'voz-de-volta-horizontal.svg', w: 600, h: Math.round(600 * hH / wH) });
tarefas.push({ nome: 'horizontal-1200', svg: 'voz-de-volta-horizontal.svg', w: 1200, h: Math.round(1200 * hH / wH) });
tarefas.push({ nome: 'horizontal-negativo-1200', svg: 'voz-de-volta-horizontal-negativo.svg', w: 1200, h: Math.round(1200 * hH / wHN) });
tarefas.push({ nome: 'previa-social', svg: 'previa-social.svg', w: 1280, h: 640 });
for (const t of tarefas) t.svg = arquivos[t.svg];

const pagina = `<!doctype html><meta charset="utf-8"><pre id="saida">esperando</pre><script>
var tarefas = ${JSON.stringify(tarefas)};
Promise.all(tarefas.map(function (t) {
  return new Promise(function (ok, erro) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = t.w; c.height = t.h;
      var ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, t.w, t.h);
      var r = { nome: t.nome, png: c.toDataURL('image/png').split(',')[1] };
      if (t.cru) {
        var d = ctx.getImageData(0, 0, t.w, t.h).data, s = '';
        for (var i = 0; i < d.length; i += 4096) s += String.fromCharCode.apply(null, d.subarray(i, i + 4096));
        r.cru = btoa(s);
      }
      ok(r);
    };
    img.onerror = function () { erro(new Error(t.nome)); };
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(t.svg);
  });
})).then(function (r) { document.getElementById('saida').textContent = 'VDV' + 'INI' + JSON.stringify(r) + 'VDV' + 'FIM'; },
         function (e) { document.getElementById('saida').textContent = 'VDV' + 'INI{"erro":"' + e.message + '"}VDV' + 'FIM'; });
</script>`;

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vdv-marca-'));
const arqPagina = path.join(temp, 'gerar.html');
fs.writeFileSync(arqPagina, pagina);
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
  .map((p) => path.join(p || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find((p) => fs.existsSync(p));
if (!edge) throw new Error('Microsoft Edge nao encontrado.');
const dom = execFileSync(edge, ['--headless=new', '--disable-gpu', '--virtual-time-budget=15000',
  '--user-data-dir=' + path.join(temp, 'perfil'), '--dump-dom', 'file:///' + arqPagina.replace(/\\/g, '/')],
  { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const achado = dom.match(/VDVINI(.*)VDVFIM/s);
if (!achado) throw new Error('O Edge nao devolveu as imagens.');
const imagens = JSON.parse(achado[1]);
if (imagens.erro) throw new Error('Falha ao desenhar: ' + imagens.erro);

fs.mkdirSync(path.join(AQUI, 'png'), { recursive: true });
const porNome = {};
for (const im of imagens) {
  porNome[im.nome] = im;
  const destino = im.nome === 'previa-social' ? path.join(AQUI, 'previa-social.png') : path.join(AQUI, 'png', `voz-de-volta-${im.nome}.png`);
  if (im.nome !== 'icone-24') fs.writeFileSync(destino, Buffer.from(im.png, 'base64'));
}

// .ico: imagens ate 128 px como bitmap de 32 bits (o formato que todo programa le); a de 256 px como PNG.
const partes = TAMANHOS_ICO.map((t) => {
  const im = porNome[`icone-${t}`];
  if (t >= 256) return Buffer.from(im.png, 'base64');
  const rgba = Buffer.from(im.cru, 'base64'), linhaMascara = Math.ceil(t / 32) * 4;
  const b = Buffer.alloc(40 + t * t * 4 + linhaMascara * t);
  b.writeUInt32LE(40, 0); b.writeInt32LE(t, 4); b.writeInt32LE(t * 2, 8);
  b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14); b.writeUInt32LE(t * t * 4 + linhaMascara * t, 20);
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
    const de = (y * t + x) * 4, para = 40 + ((t - 1 - y) * t + x) * 4; // de baixo para cima, BGRA
    b[para] = rgba[de + 2]; b[para + 1] = rgba[de + 1]; b[para + 2] = rgba[de]; b[para + 3] = rgba[de + 3];
  }
  return b;
});
const cabecalho = Buffer.alloc(6 + 16 * partes.length);
cabecalho.writeUInt16LE(1, 2); cabecalho.writeUInt16LE(partes.length, 4);
let onde = cabecalho.length;
partes.forEach((p, i) => {
  const t = TAMANHOS_ICO[i], e = 6 + 16 * i;
  cabecalho[e] = t >= 256 ? 0 : t; cabecalho[e + 1] = t >= 256 ? 0 : t;
  cabecalho.writeUInt16LE(1, e + 4); cabecalho.writeUInt16LE(32, e + 6);
  cabecalho.writeUInt32LE(p.length, e + 8); cabecalho.writeUInt32LE(onde, e + 12);
  onde += p.length;
});
fs.writeFileSync(path.join(AQUI, 'voz-de-volta.ico'), Buffer.concat([cabecalho, ...partes]));
fs.rmSync(temp, { recursive: true, force: true });

// Conferencia minima: o .ico tem todos os tamanhos e cada PNG tem a medida pedida.
for (const t of tarefas) {
  const png = Buffer.from(porNome[t.nome].png, 'base64');
  if (png.readUInt32BE(16) !== t.w || png.readUInt32BE(20) !== t.h) throw new Error('PNG com medida errada: ' + t.nome);
}
const ico = fs.readFileSync(path.join(AQUI, 'voz-de-volta.ico'));
if (ico.readUInt16LE(4) !== TAMANHOS_ICO.length) throw new Error('.ico incompleto');
// A pagina do projeto (docs/) usa copias destes arquivos.
const paraAPagina = {
  'voz-de-volta-icone.svg': 'img/voz-de-volta-icone.svg',
  'voz-de-volta-horizontal.svg': 'img/voz-de-volta-horizontal.svg',
  'voz-de-volta-horizontal-negativo.svg': 'img/voz-de-volta-horizontal-negativo.svg',
  'previa-social.png': 'img/previa-social.png',
  'voz-de-volta.ico': 'favicon.ico'
};
const docs = path.join(AQUI, '..', 'docs');
if (fs.existsSync(docs)) for (const [de, para] of Object.entries(paraAPagina)) fs.copyFileSync(path.join(AQUI, de), path.join(docs, para));

console.log(`Logo gerada: ${Object.keys(arquivos).length} SVG, ${imagens.length - 1} PNG e voz-de-volta.ico (${TAMANHOS_ICO.join(', ')} px).`);
