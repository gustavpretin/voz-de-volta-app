/* Voz de Volta — liga as partes: abertura, pausa do olhar, ajustes, status e aparência. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const cfg = MV.config;
  const $ = (s) => document.querySelector(s);
  const app = $('#app');
  const inicio = $('#inicio');
  const config = $('#config');
  const status = $('#status');

  MV.ui = {
    camadaAberta: () => !inicio.classList.contains('oculto') || !config.classList.contains('oculto')
  };

  function mostrarCamada(el) {
    el.classList.remove('oculto');
    MV.olhar.definirEscopo(el);
    MV.olhar.esperar();
  }

  function esconderCamada(el) {
    el.classList.add('oculto');
    MV.olhar.definirEscopo(app);
    MV.olhar.esperar();
  }

  /* ---------- Tela sempre acesa ----------
     Quando ela usa só os olhos, o Windows acha que ninguém está mexendo, apaga a tela
     e suspende. A suspensão desliga o USB e o rastreador cai. Enquanto o app estiver
     aberto e visível, pedimos para a tela não apagar. */
  let travaTela = null;
  let telaAcordada = false;

  async function manterAcordado() {
    if (travaTela || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    try {
      travaTela = await navigator.wakeLock.request('screen');
      telaAcordada = true;
      travaTela.addEventListener('release', () => {
        travaTela = null;
        telaAcordada = false;
      });
    } catch (e) {
      telaAcordada = false;
      console.warn('Não foi possível manter a tela acesa', e);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') manterAcordado();
  });
  manterAcordado();

  /* ---------- Abertura ---------- */
  // Um primeiro toque libera o som no navegador.
  MV.olhar.definirEscopo(inicio);
  $('#btnComecar').addEventListener('ativar', () => {
    try {
      if (window.speechSynthesis) speechSynthesis.getVoices();
    } catch (e) { /* nada */ }
    manterAcordado();
    esconderCamada(inicio);
  });

  /* ---------- Pausar o olhar ---------- */
  const btnPausar = $('#btnPausar');
  btnPausar.addEventListener('ativar', () => {
    const pausar = !MV.olhar.pausado();
    MV.olhar.pausar(pausar);
    document.body.classList.toggle('pausado', pausar);
    btnPausar.querySelector('.icone').textContent = pausar ? '▶' : '⏸';
    btnPausar.querySelector('.rotulo').textContent = pausar ? 'Voltar a usar o olhar' : 'Pausar olhar';
  });

  /* ---------- Chamar atenção: alarme curto e depois a frase na voz da pessoa ---------- */
  let ctxAlarme = null;
  let chamando = false;

  function tocarAlarme() {
    return new Promise((resolve) => {
      try {
        ctxAlarme = ctxAlarme || new (window.AudioContext || window.webkitAudioContext)();
        if (ctxAlarme.state === 'suspended') ctxAlarme.resume();
        const inicio = ctxAlarme.currentTime + 0.05;
        const notas = [988, 784, 988, 784, 988, 784];
        notas.forEach((freq, i) => {
          const t = inicio + i * 0.28;
          const osc = ctxAlarme.createOscillator();
          const vol = ctxAlarme.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          vol.gain.setValueAtTime(0.0001, t);
          vol.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
          vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
          osc.connect(vol).connect(ctxAlarme.destination);
          osc.start(t);
          osc.stop(t + 0.26);
        });
        setTimeout(resolve, notas.length * 280 + 150);
      } catch (e) {
        resolve();
      }
    });
  }

  async function chamar() {
    if (chamando) return;
    chamando = true;
    const btn = $('#btnChamar');
    btn.classList.add('ativo');
    try {
      MV.voz.parar();
      if (cfg.get('alarmeChamar')) await tocarAlarme();
      const frase = (cfg.get('fraseChamar') || '').trim();
      if (frase) await MV.voz.falar(frase);
    } finally {
      chamando = false;
      btn.classList.remove('ativo');
    }
  }

  $('#btnChamar').addEventListener('ativar', chamar);

  /* ---------- Ajustes: pelo olhar pede confirmação, para não abrir sem querer ---------- */
  const btnConfig = $('#btnConfig');
  let confirmando = null;

  function voltarBotaoConfig() {
    clearTimeout(confirmando);
    confirmando = null;
    btnConfig.classList.remove('confirmar');
    btnConfig.querySelector('.rotulo').textContent = 'Ajustes';
  }

  btnConfig.addEventListener('ativar', (e) => {
    if (e.detail.origem === 'clique' || confirmando) {
      voltarBotaoConfig();
      MV.configUI.abrir();
      mostrarCamada(config);
      return;
    }
    btnConfig.classList.add('confirmar');
    btnConfig.querySelector('.rotulo').textContent = 'Abrir ajustes? Olhe de novo';
    confirmando = setTimeout(voltarBotaoConfig, 5000);
  });

  $('#btnFecharConfig').addEventListener('ativar', () => {
    MV.voz.parar();
    esconderCamada(config);
  });

  /* ---------- Status da voz ---------- */
  function definirStatus(texto, alerta) {
    status.textContent = texto;
    status.classList.toggle('alerta', !!alerta);
  }

  function atualizarStatus() {
    if (!cfg.get('apiKey')) definirStatus('Voz reserva. Falta colar a chave do ElevenLabs em Ajustes.', true);
    else if (!cfg.get('vozId')) definirStatus('Voz reserva. Escolha a voz da pessoa em Ajustes.', true);
    else definirStatus('Voz: ' + (cfg.get('vozNome') || 'da pessoa'));
  }

  MV.voz.aoAviso((tipo, detalhe) => {
    if (tipo === 'reserva') definirStatus('Sem ElevenLabs agora, usando voz reserva.', true);
    else if (tipo === 'erro') definirStatus('Erro ao falar: ' + detalhe, true);
    else if (tipo === 'nova' || tipo === 'guardada') atualizarStatus();
  });

  /* ---------- Estado do rastreador de olhos ----------
     Vem da ponte do olhar. Mostra na barra lateral se o olhar está funcionando e, quando
     não está, um aviso grande dizendo o que fazer. Sem a ponte, não mostra nada. */
  const statusOlhar = $('#statusOlhar');
  const avisoOlhar = $('#avisoOlhar');
  let semOlhosDesde = null;
  let comProblemaDesde = null;

  const APARELHO = {
    DeviceNotConnected: ['Rastreador desconectado', 'Rastreador de olhos desconectado. Confira o cabo USB.'],
    TrackingPaused: ['Rastreador em pausa', 'O rastreador de olhos está em pausa. Abra o Tobii Experience e ligue o rastreamento.'],
    Initializing: ['Rastreador iniciando…', 'O rastreador de olhos está demorando para iniciar. Tire o cabo USB, espere 10 segundos e ligue de novo.'],
    Configuring: ['Rastreador iniciando…', 'O rastreador de olhos está demorando para iniciar. Tire o cabo USB, espere 10 segundos e ligue de novo.'],
    InvalidConfiguration: ['Rastreador sem tela configurada', 'Abra o Tobii Experience e configure a tela do rastreador.'],
    '?': ['Sem contato com o rastreador', 'Sem contato com o programa da Tobii. Se não voltar em um minuto, reinicie o notebook.']
  };

  function mostrarOlhar(classe, texto, aviso, avisoClasse) {
    statusOlhar.className = 'status-olhar ' + classe;
    statusOlhar.querySelector('.texto').textContent = texto;
    const mostrarAviso = !!aviso && config.classList.contains('oculto');
    avisoOlhar.classList.toggle('oculto', !mostrarAviso);
    avisoOlhar.classList.toggle('atencao', avisoClasse === 'atencao');
    if (mostrarAviso) avisoOlhar.textContent = aviso;
  }

  const infoRastreador = $('#infoRastreador');

  function descreverRastreador(p) {
    if (!p) return 'Ponte do olhar desligada: o app está seguindo só o cursor do mouse. Abra pelo atalho Voz de Volta para ligar o olhar.';
    const estado = p.aparelho === 'Tracking' ? 'ligado' : 'com problema (' + p.aparelho + ')';
    const perfil = p.perfil
      ? ' Calibração em uso no Tobii Experience: ' + p.perfil + '. A calibração é por pessoa.'
      : '';
    return 'Rastreador ' + estado + '.' + perfil;
  }

  function atualizarOlhar() {
    const p = MV.ponte ? MV.ponte.estado() : null;
    const agora = performance.now();
    const descricao = descreverRastreador(p);
    if (infoRastreador.textContent !== descricao) infoRastreador.textContent = descricao;
    if (!p) {
      semOlhosDesde = null;
      comProblemaDesde = null;
      statusOlhar.classList.add('oculto');
      avisoOlhar.classList.add('oculto');
      return;
    }
    if (p.aparelho !== 'Tracking') {
      semOlhosDesde = null;
      if (comProblemaDesde === null) comProblemaDesde = agora;
      const [curto, longo] = APARELHO[p.aparelho] ||
        ['Rastreador com problema', 'O rastreador de olhos não está funcionando. Tire o cabo USB, espere 10 segundos e ligue de novo.'];
      // Iniciar leva alguns segundos e é normal; os outros estados já merecem o aviso grande.
      const espera = p.aparelho === 'Initializing' || p.aparelho === 'Configuring' ? 15000 : 3000;
      mostrarOlhar('erro', curto, agora - comProblemaDesde > espera ? longo : '');
      return;
    }
    comProblemaDesde = null;
    if (p.cedendo || !p.conduz) {
      semOlhosDesde = null;
      mostrarOlhar('', 'Mouse em uso, olhar esperando', '');
      return;
    }
    if (p.olhando) {
      semOlhosDesde = null;
      mostrarOlhar('ok', 'Olhar ligado', '');
      return;
    }
    if (semOlhosDesde === null) semOlhosDesde = agora;
    const tempo = agora - semOlhosDesde;
    if (tempo < 1500) return; // piscada ou olhada rápida para fora: não muda nada
    const vendo = p.presenca === 'Present';
    const aviso = tempo > 12000
      ? 'Não estou vendo os olhos. Fique de frente para a tela, a uns 50 a 70 cm. Se as luzes vermelhas do rastreador estiverem apagadas, tire o cabo USB, espere 10 segundos e ligue de novo.'
      : '';
    mostrarOlhar('atencao', vendo ? 'Olhe para a tela' : 'Não vejo os olhos', aviso, 'atencao');
  }

  setInterval(atualizarOlhar, 300);

  /* ---------- Aparência ---------- */
  function aplicarAparencia() {
    document.body.classList.toggle('escuro', !!cfg.get('temaEscuro'));
    document.body.classList.toggle('sem-cursor', !cfg.get('mostrarCursor'));
    document.documentElement.style.setProperty('--fonte-msg', cfg.get('tamanhoMensagem'));
    document.documentElement.style.setProperty('--fonte-tecla', cfg.get('tamanhoTeclas'));
    document.body.classList.toggle('puxar-bordas', !!cfg.get('puxarBordas'));
  }

  cfg.aoMudar((k) => {
    if (['temaEscuro', 'mostrarCursor', 'tamanhoMensagem', 'tamanhoTeclas', 'puxarBordas'].includes(k)) {
      aplicarAparencia();
      MV.teclado.render();
    }
  });

  aplicarAparencia();
  atualizarStatus();

  MV.app = { atualizarStatus, chamar, telaAcordada: () => telaAcordada };
})();
