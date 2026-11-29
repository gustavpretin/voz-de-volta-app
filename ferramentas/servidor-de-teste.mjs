// Servidor local so para testar o app no computador de desenvolvimento.
// O app de verdade abre por file://, sem servidor. Uso: node ferramentas/servidor-de-teste.mjs [porta]
// Sem a pasta pessoal/, as chamadas a /pessoal/ respondem 404, como numa instalacao nova.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.argv[2]) || 47900;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm' };

http.createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // A bancada de medicao manda so numeros (o resultado), que ficam em bancada/resultados/ (fora do git).
  if (req.method === 'POST' && caminho === '/bancada/resultado') {
    let corpo = '';
    req.on('data', (p) => { corpo += p; if (corpo.length > 2e6) req.destroy(); });
    req.on('end', () => {
      try {
        const dados = JSON.parse(corpo);
        const pasta = path.join(RAIZ, 'bancada', 'resultados');
        fs.mkdirSync(pasta, { recursive: true });
        const nome = 'medicao-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.json';
        fs.writeFileSync(path.join(pasta, nome), JSON.stringify(dados, null, 1));
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ arquivo: nome }));
      } catch { res.writeHead(400).end('resultado invalido'); }
    });
    return;
  }
  const arquivo = path.join(RAIZ, caminho === '/' ? 'index.html' : caminho);
  // Nada fora da pasta do app.
  if (!arquivo.startsWith(RAIZ + path.sep) || !fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    res.writeHead(404).end('nao encontrado');
    return;
  }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(arquivo).pipe(res);
}).listen(PORTA, '127.0.0.1', () => console.log(`Voz de Volta em http://127.0.0.1:${PORTA}/index.html`));
