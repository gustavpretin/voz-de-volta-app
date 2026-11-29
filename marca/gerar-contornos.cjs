// Gera marca/contornos.json (textos da marca em contornos da Bricolage Grotesque SemiBold).
// So e preciso rodar de novo se o nome, a assinatura ou a frase mudarem. Precisa da fonte instalada
// no Windows e do opentype.js, que nao fica no repositorio:
//   npm install --no-save opentype.js
//   node marca/gerar-contornos.cjs marca/contornos.json
//   node marca/gerar.mjs
// O ajuste entre pares de letras (kerning) e medido no Edge, porque o opentype.js nao le o desta fonte.
const ot = require('opentype.js'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const TTF = process.env.LOCALAPPDATA + '/Microsoft/Windows/Fonts/BricolageGrotesque-600.ttf';
const TEXTOS = {
  nome: 'Voz de Volta',
  assinatura: 'um projeto da Zeliane',
  frase: 'Comunicação alternativa gratuita, com a voz da própria pessoa'
};
const html = `<!doctype html><meta charset="utf-8">
<style>@font-face{font-family:"BG";font-weight:600;src:url("file:///${TTF.replace(/\\/g, '/')}")}</style>
<pre id="o">esperando</pre>
<script>
document.fonts.load('600 1000px BG').then(function(){
  var c=document.createElement('canvas').getContext('2d'); c.font='600 1000px BG';
  var w=function(t){return c.measureText(t).width};
  var textos=${JSON.stringify(TEXTOS)}, out={};
  Object.keys(textos).forEach(function(k){
    var t=textos[k], ks=[];
    for(var i=0;i<t.length-1;i++){ks.push(+(w(t[i]+t[i+1])-w(t[i])-w(t[i+1])).toFixed(1));}
    out[k]=ks;
  });
  document.getElementById('o').textContent='KERN'+JSON.stringify(out)+'FIM';
});
</script>`;
const arq = path.join(require('os').tmpdir(), 'vdv-kern.html');
fs.writeFileSync(arq, html);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const dom = execFileSync(edge, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files',
  '--virtual-time-budget=5000', '--user-data-dir=' + path.join(process.env.TEMP, 'edge-prancha'),
  '--dump-dom', 'file:///' + arq.replace(/\\/g, '/')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const kern = JSON.parse(dom.match(/KERN(\{.*?\})FIM/)[1]);

const buf = fs.readFileSync(TTF);
const f = ot.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const esc = 100 / f.unitsPerEm;
const saida = { _sobre: 'Textos da marca em contornos da Bricolage Grotesque SemiBold (licenca SIL OFL), corpo 100, linha de base em y=0. Altura das maiusculas: ' + (f.tables.os2.sCapHeight * esc) + '.' };
for (const [k, t] of Object.entries(TEXTOS)) {
  let x = 0, d = '';
  [...t].forEach((ch, i) => {
    if (i > 0) x += kern[k][i - 1] / 10;
    const g = f.charToGlyph(ch);
    d += g.getPath(x, 0, 100).commands.map(function (c) { var n = function (v) { return +v.toFixed(2); }; return c.type === "Z" ? "Z" : c.type + [c.x1, c.y1, c.x2, c.y2, c.x, c.y].filter(function (v) { return v !== undefined; }).map(n).join(" "); }).join("");
    x += g.advanceWidth * esc;
  });
  saida[k] = { texto: t, largura: +x.toFixed(2), d };
  console.log(k, 'largura', x.toFixed(2), 'kern', JSON.stringify(kern[k]));
}
fs.writeFileSync(process.argv[2], JSON.stringify(saida, null, 1) + '\n');
