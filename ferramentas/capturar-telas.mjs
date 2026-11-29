// Captura as telas do app para a pagina do projeto (docs/img/app-*.png), em 1920x1080.
// Uso (so no computador de desenvolvimento): node ferramentas/capturar-telas.mjs
// Abre o app num Edge sem janela, com um perfil novo e vazio: nenhuma tela mostra dado pessoal.
// A tela tem 1536x864 a 125%: um notebook de 1920x1080 com a escala de 125% do Windows.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'docs', 'img');
const PORTA_APP = 47901, PORTA_EDGE = 47902;
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

if (fs.existsSync(path.join(RAIZ, 'pessoal'))) throw new Error('Existe a pasta pessoal/. As capturas so podem ser feitas sem ela.');

const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
  .map((p) => path.join(p || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find((p) => fs.existsSync(p));
if (!edge) throw new Error('Microsoft Edge nao encontrado.');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vdv-telas-'));
const servidor = spawn(process.execPath, [path.join(RAIZ, 'ferramentas', 'servidor-de-teste.mjs'), String(PORTA_APP)], { stdio: 'ignore' });
const navegador = spawn(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORTA_EDGE}`, `--user-data-dir=${path.join(temp, 'perfil')}`, 'about:blank'], { stdio: 'ignore' });

try {
  // Espera o Edge abrir a porta de controle e pega a aba.
  let aba;
  for (let i = 0; i < 40 && !aba; i++) {
    await espera(250);
    try { aba = (await (await fetch(`http://127.0.0.1:${PORTA_EDGE}/json`)).json()).find((a) => a.type === 'page'); } catch { /* ainda abrindo */ }
  }
  if (!aba) throw new Error('O Edge nao abriu a porta de controle.');

  const ws = new WebSocket(aba.webSocketDebuggerUrl);
  await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro; });
  let seq = 0;
  const pendentes = new Map();
  ws.onmessage = (m) => {
    const r = JSON.parse(m.data);
    if (r.id && pendentes.has(r.id)) { pendentes.get(r.id)(r); pendentes.delete(r.id); }
  };
  const cdp = (method, params = {}) => new Promise((ok, erro) => {
    const id = ++seq;
    pendentes.set(id, (r) => (r.error ? erro(new Error(method + ': ' + r.error.message)) : ok(r.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (codigo) => {
    const r = await cdp('Runtime.evaluate', { expression: codigo, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('Erro na pagina: ' + r.exceptionDetails.text);
    return r.result.value;
  };
  const ativar = (seletor) => js(`document.querySelector(${JSON.stringify(seletor)}).dispatchEvent(new CustomEvent('ativar', { bubbles: true, detail: { origem: 'clique' } }))`);
  const digitar = async (texto) => {
    for (const letra of texto) {
      await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: letra, text: letra });
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: letra });
      await espera(40);
    }
  };
  const foto = async (nome) => {
    await espera(600);
    const r = await cdp('Page.captureScreenshot', { format: 'png' });
    const arquivo = path.join(DESTINO, `app-${nome}.png`);
    fs.writeFileSync(arquivo, Buffer.from(r.data, 'base64'));
    const b = fs.readFileSync(arquivo);
    console.log(`app-${nome}.png  ${b.readUInt32BE(16)}x${b.readUInt32BE(20)}  ${Math.round(b.length / 1024)} KB`);
  };

  fs.mkdirSync(DESTINO, { recursive: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1536, height: 864, deviceScaleFactor: 1.25, mobile: false });
  await cdp('Page.enable');
  await cdp('Page.navigate', { url: `http://127.0.0.1:${PORTA_APP}/index.html` });
  await espera(2000);

  await foto('abertura');

  await ativar('#btnComecar');
  await digitar('Bom dia, quero tomar ca');
  await foto('teclado');

  await ativar('#btnLimpar');
  await ativar('#btnVistaFrases');
  await foto('frases');

  await ativar('#btnConfig');
  await foto('ajustes');

  ws.close();
} finally {
  navegador.kill();
  servidor.kill();
  await espera(800);
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
