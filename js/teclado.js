/* Voz de Volta — mensagem, teclado e sugestões de palavras. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const cfg = MV.config;
  const $ = (s) => document.querySelector(s);
  const NUM_SUGESTOES = 5;

  const els = {
    caixa: $('#mensagem'),
    texto: $('#textoMensagem'),
    teclado: $('#teclado'),
    previsoes: $('#previsoes'),
    falar: $('#btnFalar')
  };

  /* ---------- Páginas do teclado (10 colunas) ---------- */
  const RODAPE = {
    letras: [
      { rot: 'Á É Ã', ir: 'acentos', span: 2, classe: 'controle' },
      { rot: '123 !?', ir: 'numeros', span: 2, classe: 'controle' },
      { rot: 'espaço', acao: 'espaco', span: 4, classe: 'espaco' },
      { rot: '⌫ Apagar', acao: 'apagar', span: 2, classe: 'controle' }
    ],
    acentos: [
      { rot: 'ABC', ir: 'letras', span: 2, classe: 'controle' },
      { rot: '123 !?', ir: 'numeros', span: 2, classe: 'controle' },
      { rot: 'espaço', acao: 'espaco', span: 4, classe: 'espaco' },
      { rot: '⌫ Apagar', acao: 'apagar', span: 2, classe: 'controle' }
    ],
    numeros: [
      { rot: 'ABC', ir: 'letras', span: 2, classe: 'controle' },
      { rot: 'Á É Ã', ir: 'acentos', span: 2, classe: 'controle' },
      { rot: 'espaço', acao: 'espaco', span: 4, classe: 'espaco' },
      { rot: '⌫ Apagar', acao: 'apagar', span: 2, classe: 'controle' }
    ]
  };

  const PAGINAS = {
    letras: [
      'QWERTYUIOP'.split(''),
      'ASDFGHJKLÇ'.split(''),
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '?'],
      RODAPE.letras
    ],
    acentos: [
      ['Á', 'É', 'Í', 'Ó', 'Ú', 'Â', 'Ê', 'Ô', 'Ã', 'Õ'],
      ['À', 'Ç', '!', '?', ',', '.', ':', ';', '-', '"'],
      RODAPE.acentos
    ],
    numeros: [
      '1234567890'.split(''),
      ['!', '?', ',', '.', ':', ';', '-', '(', ')', '/'],
      ['@', '%', '+', '=', '$', '&', '*', '#', '"', "'"],
      RODAPE.numeros
    ]
  };

  const ehLetra = (c) => /^\p{L}$/u.test(c);

  /* ---------- Estado da mensagem ---------- */
  let msg = '';
  const historicoDesfazer = [];
  let novaNaProxima = false; // depois de falar, a próxima letra começa uma mensagem nova
  let pagina = 'letras';

  function inicioDeFrase(t) {
    return /^\s*$/.test(t) || /[.!?]\s*$/.test(t);
  }

  function mudar(novo) {
    if (novo === msg) return;
    historicoDesfazer.push(msg);
    if (historicoDesfazer.length > 100) historicoDesfazer.shift();
    msg = novo;
    render();
  }

  /* Texto sobre o qual a próxima inserção acontece. */
  function base() {
    if (novaNaProxima) {
      novaNaProxima = false;
      return '';
    }
    return msg;
  }

  function inserirCaractere(c) {
    const b = base();
    let novo;
    if (ehLetra(c)) {
      novo = b + (inicioDeFrase(b) ? c.toUpperCase() : c.toLowerCase());
    } else if (/[.,!?:;]/.test(c)) {
      novo = b.replace(/\s+$/, '') + c + ' ';
    } else {
      novo = b + c;
    }
    mudar(novo);
  }

  function inserirEspaco() {
    novaNaProxima = false; // espaço continua a mensagem que acabou de ser falada
    if (msg === '' || /\s$/.test(msg)) {
      render();
      return;
    }
    mudar(msg + ' ');
  }

  function apagar() {
    novaNaProxima = false;
    mudar(Array.from(msg).slice(0, -1).join(''));
  }

  function apagarPalavra() {
    novaNaProxima = false;
    mudar(msg.replace(/\S+\s*$/, ''));
  }

  function limpar() {
    novaNaProxima = false;
    mudar('');
  }

  function desfazer() {
    if (!historicoDesfazer.length) return;
    msg = historicoDesfazer.pop();
    novaNaProxima = false;
    render();
  }

  function escolherSugestao(palavra) {
    const b = base();
    const parcial = (b.match(/[\p{L}]*$/u) || [''])[0];
    const antes = b.slice(0, b.length - parcial.length);
    const p = inicioDeFrase(antes) ? palavra.charAt(0).toUpperCase() + palavra.slice(1) : palavra;
    mudar(antes + p + ' ');
  }

  function falar() {
    if (MV.voz.falando()) {
      MV.voz.parar();
      return;
    }
    const texto = msg.trim();
    if (!texto) return;
    if (!novaNaProxima) MV.previsao.aprender(texto);
    MV.historico.registrar(texto);
    MV.voz.falar(texto);
    if (cfg.get('limparAposFalar')) {
      novaNaProxima = true;
      render();
    }
  }

  /* Frase rápida ou do histórico: mostra na mensagem e fala na hora. */
  function falarTexto(texto) {
    texto = texto.trim();
    if (!texto) return;
    mudar(texto);
    novaNaProxima = !!cfg.get('limparAposFalar');
    render();
    MV.previsao.aprender(texto);
    MV.historico.registrar(texto);
    MV.voz.falar(texto);
  }

  /* Frase rápida colocada na mensagem, sem falar ainda. */
  function inserirFrase(texto) {
    texto = texto.trim();
    if (!texto) return;
    const b = base();
    const separador = b === '' || /\s$/.test(b) ? '' : ' ';
    const frase = inicioDeFrase(b) ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
    mudar(b + separador + frase + ' ');
  }

  /* ---------- Desenho ---------- */
  function ajustarFonte() {
    const caixa = els.caixa;
    let escala = 1;
    caixa.style.setProperty('--encolher', 1);
    while (caixa.scrollHeight > caixa.clientHeight + 1 && escala > 0.4) {
      escala -= 0.08;
      caixa.style.setProperty('--encolher', escala.toFixed(2));
    }
    caixa.scrollTop = caixa.scrollHeight;
  }

  const slots = [];
  for (let i = 0; i < NUM_SUGESTOES; i++) {
    const b = document.createElement('button');
    b.className = 'alvo sugestao vazia';
    b.tabIndex = -1;
    b.addEventListener('ativar', () => {
      if (b.dataset.palavra) escolherSugestao(b.dataset.palavra);
    });
    els.previsoes.appendChild(b);
    slots.push(b);
  }

  function renderSugestoes() {
    const { palavras, inicioFrase } = MV.previsao.sugerir(novaNaProxima ? '' : msg, NUM_SUGESTOES);
    slots.forEach((b, i) => {
      const p = palavras[i] || '';
      const rotulo = p && inicioFrase ? p.charAt(0).toUpperCase() + p.slice(1) : p;
      if (b.dataset.palavra !== p || b.textContent !== rotulo) {
        b.dataset.palavra = p;
        b.textContent = rotulo;
        MV.olhar.reiniciarSe(b);
      }
      if (p) b.setAttribute('data-alvo', '');
      else b.removeAttribute('data-alvo');
      b.classList.toggle('vazia', !p);
    });
  }

  const ouvintesMudanca = [];

  function render() {
    els.texto.textContent = msg;
    els.caixa.classList.toggle('vazia', msg === '');
    els.caixa.classList.toggle('falada', novaNaProxima && msg !== '');
    ajustarFonte();
    renderSugestoes();
    ouvintesMudanca.forEach((f) => f(msg));
  }

  function acaoTecla(def) {
    if (def.ir) return irPara(def.ir);
    if (def.acao === 'espaco') return inserirEspaco();
    if (def.acao === 'apagar') return apagar();
    if (def.car) {
      inserirCaractere(def.car);
      if (pagina === 'acentos' && ehLetra(def.car) && cfg.get('voltarAposAcento')) irPara('letras');
    }
  }

  function renderTeclado() {
    els.teclado.innerHTML = '';
    PAGINAS[pagina].forEach((linha) => {
      linha.forEach((k) => {
        const def = typeof k === 'string' ? { rot: k, car: k } : k;
        const b = document.createElement('button');
        const tipo = def.classe || (ehLetra(def.car) ? 'letra' : 'simbolo');
        b.className = 'alvo tecla ' + tipo;
        b.setAttribute('data-alvo', '');
        b.tabIndex = -1;
        b.textContent = def.rot;
        if (def.span > 1) b.style.gridColumn = 'span ' + def.span;
        b.addEventListener('ativar', () => acaoTecla(def));
        els.teclado.appendChild(b);
      });
    });
  }

  function irPara(p) {
    pagina = p;
    renderTeclado();
    MV.olhar.esperar();
  }

  /* ---------- Botões da barra ---------- */
  els.falar.addEventListener('ativar', falar);
  $('#btnApagarPalavra').addEventListener('ativar', apagarPalavra);
  $('#btnLimpar').addEventListener('ativar', limpar);
  $('#btnDesfazer').addEventListener('ativar', desfazer);

  MV.voz.aoEstado((v) => {
    els.falar.classList.toggle('parar', v);
    els.falar.querySelector('.icone').textContent = v ? '⏹' : '🔊';
    els.falar.querySelector('.rotulo').textContent = v ? 'Parar' : 'Falar';
  });

  /* Teclado físico, para quem cuida ajudar ou testar. */
  document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (MV.ui && MV.ui.camadaAberta()) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Enter') { e.preventDefault(); falar(); }
    else if (e.key === 'Backspace') { e.preventDefault(); apagar(); }
    else if (e.key === ' ') { e.preventDefault(); inserirEspaco(); }
    else if (e.key.length === 1) { e.preventDefault(); inserirCaractere(e.key); }
  });

  window.addEventListener('resize', ajustarFonte);

  renderTeclado();
  render();

  MV.teclado = {
    render,
    texto: () => msg,
    falarTexto,
    inserirFrase,
    aoMudar(f) { ouvintesMudanca.push(f); }
  };
})();
