/* Voz de Volta — seleção pelo olhar (fixação).
   A ponte do olhar (olhar-ponte.ps1) move o cursor do mouse para onde ela olha.
   Este módulo observa o cursor e, quando ele fica sobre um alvo pelo tempo de
   fixação, seleciona. Se a ponte avisa que ela não está olhando para a tela, o
   progresso para e nada é selecionado. Cliques (mouse ou toque) também selecionam. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const cfg = MV.config;
  const GRACA = 150; // ms que o olhar pode escapar do alvo sem perder o progresso
  const SEM_OLHAR = 500; // ms sem olhar na tela (mais que uma piscada) para zerar o progresso

  let px = null;
  let py = null;
  let ultimoMovimento = 0;

  let atual = null;        // alvo sob o olhar
  let progresso = 0;       // 0 a 1
  let saidaEm = null;      // quando o olhar saiu do alvo atual
  let bloqueado = null;    // alvo recém-selecionado: só volta a valer depois de olhar para outro lugar
  let repeticao = false;   // próxima seleção no mesmo alvo é uma repetição (mais lenta)
  let bloqueioAte = 0;     // espera depois de trocar de tela
  let bloquearProximo = false; // depois de trocar de tela, o alvo sob o olhar só vale depois de desviar
  let pausado = false;
  let escopo = null;       // só alvos dentro deste elemento contam
  let ultimaAtivacao = { el: null, t: 0, origem: '' };
  let ultimoQuadro = 0;
  let semOlharDesde = null; // quando a ponte avisou que ela deixou de olhar para a tela

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    px = e.clientX;
    py = e.clientY;
    ultimoMovimento = performance.now();
  }, { passive: true });

  document.documentElement.addEventListener('mouseleave', () => { px = null; py = null; });
  window.addEventListener('blur', () => { px = null; py = null; });

  // Evita que os botões peguem o foco do teclado ao serem clicados.
  document.addEventListener('mousedown', (e) => {
    if (e.target.closest && e.target.closest('[data-alvo]')) e.preventDefault();
  });

  function elegivel(el) {
    if (!el || el.disabled) return false;
    if (pausado && !el.hasAttribute('data-mesmo-pausado')) return false;
    if (escopo && !escopo.contains(el)) return false;
    return true;
  }

  // O vão entre as teclas não é de ninguém: com o olhar tremendo ali, o botão perdia o
  // que já tinha enchido. Nos vãos da grade (e só neles: nunca em cima da mensagem ou de
  // um texto), vale a tecla mais perto, até VAO_MAX da borda dela.
  const VAOS = '#app, #principal, #lateral, #barra, #previsoes, #teclado, #frases, #frasesTopo, #frasesGrade, body, html';
  const vaoMax = () => Math.max(10, window.innerHeight * 0.02); // ~22 px numa tela de 1080

  function alvoMaisPerto(x, y) {
    let melhor = null;
    let distMelhor = vaoMax();
    document.querySelectorAll('#app [data-alvo]').forEach((a) => {
      if (!elegivel(a)) return;
      const r = a.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d < distMelhor) { distMelhor = d; melhor = a; }
    });
    return melhor;
  }

  function alvoEm(x, y) {
    // Cursor na beirada (ou um pouco fora): conta como dentro da tela.
    x = Math.min(Math.max(x, 0), window.innerWidth - 1);
    y = Math.min(Math.max(y, 0), window.innerHeight - 1);
    const el = document.elementFromPoint(x, y);
    const alvo = el && el.closest('[data-alvo]');
    if (alvo) return elegivel(alvo) ? alvo : null;
    if (el && el.matches(VAOS)) return alvoMaisPerto(x, y);
    return null;
  }

  function mostrarProgresso(el, p) {
    if (el) el.style.setProperty('--p', p > 0 ? Math.min(p, 1).toFixed(3) : '0');
  }

  function trocarAtual(el) {
    if (atual) {
      atual.classList.remove('mirando');
      mostrarProgresso(atual, 0);
    }
    atual = el;
    progresso = 0;
    repeticao = false;
    if (atual) atual.classList.add('mirando');
  }

  let ctxAudio = null;
  function bip() {
    try {
      ctxAudio = ctxAudio || new (window.AudioContext || window.webkitAudioContext)();
      if (ctxAudio.state === 'suspended') ctxAudio.resume();
      const agora = ctxAudio.currentTime;
      const osc = ctxAudio.createOscillator();
      const vol = ctxAudio.createGain();
      osc.frequency.value = 880;
      vol.gain.setValueAtTime(0.08, agora);
      vol.gain.exponentialRampToValueAtTime(0.0001, agora + 0.08);
      osc.connect(vol).connect(ctxAudio.destination);
      osc.start(agora);
      osc.stop(agora + 0.09);
    } catch (e) { /* sem som, sem problema */ }
  }

  function ativar(el, origem) {
    const agora = performance.now();
    // Se o app já selecionou por fixação e logo em seguida o Gaze Point também clicou, ignora o clique.
    if (origem === 'clique' && ultimaAtivacao.origem === 'olhar' && ultimaAtivacao.el === el && agora - ultimaAtivacao.t < 1500) return;
    ultimaAtivacao = { el, t: agora, origem };
    if (cfg.get('somSelecao')) bip();
    el.classList.add('ativado');
    setTimeout(() => el.classList.remove('ativado'), 220);
    el.dispatchEvent(new CustomEvent('ativar', { bubbles: true, detail: { origem } }));
  }

  document.addEventListener('click', (e) => {
    const alvo = e.target.closest && e.target.closest('[data-alvo]');
    if (!alvo || !elegivel(alvo)) return;
    e.preventDefault();
    if (alvo === atual) {
      progresso = 0;
      mostrarProgresso(atual, 0);
      if (!cfg.get('repetir')) bloqueado = alvo;
    }
    ativar(alvo, 'clique');
  });

  function quadro(t) {
    // Tempo real entre quadros (o navegador pode desenhar devagar em modo economia),
    // com limite para não pular direto ao fim depois de a janela ficar escondida.
    const dt = ultimoQuadro ? Math.min(t - ultimoQuadro, 400) : 0;
    ultimoQuadro = t;

    // Com a ponte do olhar conduzindo o cursor: o cursor fica onde ela olhou por último,
    // então só conta enquanto a ponte confirma que o olhar está na tela.
    const ponte = MV.ponte ? MV.ponte.estado() : null;
    // Se o rastreador cai com o cursor parado num botão, nada é escolhido (o cursor não
    // mostra mais o olhar). Quem usa mouse de cabeça escolhe "Mouse de cabeça" em Ajustes,
    // e aí MV.ponte.estado() devolve null.
    const peloOlhar = !!ponte && ponte.conduz && !ponte.cedendo;
    // Ponto do olhar que a ponte manda direto: vale mais que o cursor (não depende de
    // ninguém mexer no mouse, e o olhar um pouco além da borda conta como a beirada).
    // Só com esta janela na frente; com outra janela na frente, nada é escolhido aqui.
    const ponto = ponte && document.hasFocus() ? MV.ponte.olhar() : null;
    const olhando = !(peloOlhar || ponto) || ponte.olhando;
    if (olhando) semOlharDesde = null;
    else if (semOlharDesde === null) semOlharDesde = t;
    const perdeuOlhar = semOlharDesde !== null && t - semOlharDesde > SEM_OLHAR;

    const x = ponto ? ponto.x : px;
    const y = ponto ? ponto.y : py;
    const alvo = x === null || perdeuOlhar ? null : alvoEm(x, y);

    if (bloquearProximo) {
      // Tela nova: o que apareceu sob o olhar não é o que ela escolheu.
      bloquearProximo = false;
      bloqueado = alvo;
      trocarAtual(alvo);
      saidaEm = null;
    } else if (alvo !== atual) {
      if (saidaEm === null) saidaEm = t;
      if (!atual || t - saidaEm >= GRACA) {
        if (bloqueado !== alvo) bloqueado = null;
        trocarAtual(alvo);
        saidaEm = null;
      }
    } else {
      saidaEm = null;
    }

    if (atual && atual.isConnected && cfg.get('modoSelecao') === 'fixacao' && atual !== bloqueado) {
      // (Com o ponto do olhar direto, "olhando" já diz se ela olha para fora da tela.)
      const cursorParado = !ponto && cfg.get('pausarCursorParado') && t - ultimoMovimento > 700;
      if (saidaEm === null && t >= bloqueioAte && !cursorParado && olhando) {
        const duracao = Math.max(200, cfg.get('tempoFixacao')) * (repeticao ? 1.5 : 1);
        progresso += dt / duracao;
      }
      mostrarProgresso(atual, progresso);
      if (progresso >= 1) {
        const el = atual;
        progresso = 0;
        mostrarProgresso(el, 0);
        if (cfg.get('repetir')) repeticao = true;
        else bloqueado = el;
        ativar(el, 'olhar');
      }
    } else if (atual) {
      mostrarProgresso(atual, 0);
    }

    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  MV.olhar = {
    ativar,
    definirEscopo(el) {
      escopo = el;
      bloqueado = null;
      trocarAtual(null);
    },
    /* Espera um pouco antes de aceitar fixações (depois de trocar de tela). */
    esperar(ms) {
      bloqueioAte = performance.now() + (ms === undefined ? cfg.get('esperaTrocaPagina') : ms);
      bloquearProximo = true;
      trocarAtual(null);
    },
    /* Zera o progresso se o conteúdo de um alvo mudou enquanto ela olhava. */
    reiniciarSe(el) {
      if (el === atual) {
        progresso = 0;
        mostrarProgresso(el, 0);
      }
    },
    pausar(v) {
      pausado = !!v;
      trocarAtual(null);
    },
    pausado: () => pausado
  };
})();
