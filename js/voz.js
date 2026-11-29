/* Voz de Volta — fala.
   Usa a voz clonada dela no ElevenLabs. Cada frase gerada fica guardada para tocar
   de novo na hora e sem gastar créditos. Se o ElevenLabs falhar (sem internet,
   sem créditos), fala com a voz reserva do Windows para ela nunca ficar sem voz. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const cfg = MV.config;
  const API = 'https://api.elevenlabs.io/v1';
  const LIMITE_ESPERA = 10000; // ms esperando o ElevenLabs antes de usar a voz reserva

  let seq = 0;
  let falando = false;
  let audioAtual = null;
  let urlAtual = null;
  let controlador = null;
  const ouvintesEstado = [];
  const ouvintesAviso = [];

  function estado(v) {
    falando = v;
    ouvintesEstado.forEach((f) => f(v));
  }
  function avisar(tipo, detalhe) {
    ouvintesAviso.forEach((f) => f(tipo, detalhe || ''));
  }

  /* ---------- ElevenLabs ---------- */
  function textoLimpo(texto) {
    return texto.trim().replace(/\s+/g, ' ');
  }

  function chaveAudio(texto) {
    const c = cfg.todos();
    return [c.vozId, c.modelo, c.estabilidade, c.similaridade, c.velocidade, textoLimpo(texto)].join('|');
  }

  function corpo(texto) {
    const c = cfg.todos();
    const b = { text: textoLimpo(texto), model_id: c.modelo };
    if (c.modelo === 'eleven_v3') {
      // O v3 só aceita estabilidade 0, 0.5 ou 1.
      const opcoes = [0, 0.5, 1];
      b.voice_settings = { stability: opcoes.reduce((m, x) => (Math.abs(x - c.estabilidade) < Math.abs(m - c.estabilidade) ? x : m), 0.5) };
    } else {
      b.voice_settings = {
        stability: c.estabilidade,
        similarity_boost: c.similaridade,
        style: 0,
        use_speaker_boost: true,
        speed: c.velocidade
      };
    }
    if (/flash|turbo/.test(c.modelo)) b.language_code = 'pt';
    return b;
  }

  /* O ElevenLabs explica o erro em { detail: { status, message } }.
     Ex.: status "invalid_api_key" ou "missing_permissions" com
     message "...missing the permission voices_read...". */
  const PERMISSOES = {
    voices_read: 'Voices (Read)',
    text_to_speech: 'Text to Speech',
    user_read: 'User (Read)',
    models_read: 'Models'
  };

  async function erroApi(resp) {
    let status = '';
    let mensagem = '';
    try {
      const j = await resp.json();
      const d = j.detail;
      if (typeof d === 'string') mensagem = d;
      else if (d) { status = d.status || ''; mensagem = d.message || ''; }
      else mensagem = JSON.stringify(j).slice(0, 200);
    } catch (e) { /* corpo vazio ou não JSON */ }

    const m = /permission\s+([a-z_]+)/i.exec(mensagem);
    const permissao = status === 'missing_permissions' && m ? m[1] : '';
    let texto;
    if (status === 'invalid_api_key') {
      texto = 'o ElevenLabs não aceitou a chave. Confira se copiou a chave inteira (ela começa com sk_) e se não foi apagada no site.';
    } else if (status === 'missing_permissions') {
      const nome = PERMISSOES[permissao] || permissao || 'necessária';
      texto = `a chave não tem a permissão "${nome}". No ElevenLabs, em Developers → API Keys, edite a chave (ou crie outra) e libere "${nome}".`;
    } else if (status === 'quota_exceeded') {
      texto = 'acabaram os créditos do ElevenLabs deste mês (ou o limite de créditos desta chave).';
    } else if (status === 'detected_unusual_activity') {
      texto = 'o ElevenLabs bloqueou a conta por "atividade incomum" (acontece no plano grátis ou com VPN).';
    } else if (status === 'voice_not_found') {
      texto = 'a voz escolhida não existe nesta conta do ElevenLabs.';
    } else {
      texto = `ElevenLabs respondeu ${resp.status}. ${mensagem}`.trim();
    }
    const erro = new Error(texto);
    erro.http = resp.status;
    erro.codigo = status;
    erro.permissao = permissao;
    return erro;
  }

  // fetch sem internet dá "Failed to fetch": troca por uma frase que dá para entender.
  async function pedir(url, opcoes) {
    try {
      return await fetch(url, opcoes);
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('não consegui falar com o ElevenLabs (sem internet ou o site não respondeu).');
    }
  }

  async function gerar(texto, sinal, chave) {
    const url = `${API}/text-to-speech/${encodeURIComponent(cfg.get('vozId'))}?output_format=mp3_44100_128`;
    const resp = await pedir(url, {
      method: 'POST',
      signal: sinal,
      headers: {
        'xi-api-key': chave || cfg.get('apiKey'),
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg'
      },
      body: JSON.stringify(corpo(texto))
    });
    if (!resp.ok) throw await erroApi(resp);
    return resp.blob();
  }

  async function listarVozes(chave) {
    const resp = await pedir(`${API}/voices`, { headers: { 'xi-api-key': chave } });
    if (!resp.ok) throw await erroApi(resp);
    const j = await resp.json();
    return j.voices || [];
  }

  async function conta(chave) {
    const resp = await pedir(`${API}/user/subscription`, { headers: { 'xi-api-key': chave } });
    if (!resp.ok) return null;
    return resp.json();
  }

  /* Confere uma chave que não pode listar vozes gerando uma palavra curta com a voz
     escolhida. O áudio fica guardado: da próxima vez não gasta crédito. */
  const FRASE_CONFERIR = 'Oi';
  async function conferirChave(chave) {
    if (!cfg.get('vozId')) throw new Error('escolha a voz da pessoa primeiro.');
    const k = chaveAudio(FRASE_CONFERIR);
    if (await MV.armaz.audios.obter(k)) return 'guardada';
    const ctrl = new AbortController();
    const prazo = setTimeout(() => ctrl.abort(), LIMITE_ESPERA * 2);
    try {
      const blob = await gerar(FRASE_CONFERIR, ctrl.signal, chave);
      await MV.armaz.audios.guardar(k, blob, FRASE_CONFERIR);
      return 'nova';
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('o ElevenLabs demorou demais para responder.');
      throw e;
    } finally {
      clearTimeout(prazo);
    }
  }

  /* ---------- Voz reserva (Windows) ---------- */
  function vozesReserva() {
    if (!window.speechSynthesis) return [];
    return speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang));
  }

  function escolherReserva() {
    const vozes = vozesReserva();
    const nome = cfg.get('vozReserva');
    return vozes.find((v) => v.name === nome)
      || vozes.find((v) => v.localService && /pt-BR/i.test(v.lang) && /maria/i.test(v.name))
      || vozes.find((v) => v.localService && /pt-BR/i.test(v.lang))
      || vozes.find((v) => /pt-BR/i.test(v.lang))
      || vozes[0]
      || null;
  }

  function falarReserva(texto) {
    return new Promise((resolve, reject) => {
      if (!window.speechSynthesis) return reject(new Error('este navegador não tem voz do sistema.'));
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR';
      const v = escolherReserva();
      if (v) u.voice = v;
      u.rate = cfg.get('velocidade');
      u.onend = () => resolve();
      u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? resolve() : reject(new Error(e.error)));
      speechSynthesis.speak(u);
    });
  }

  /* ---------- Tocar ---------- */
  function tocar(blob) {
    return new Promise((resolve, reject) => {
      urlAtual = URL.createObjectURL(blob);
      const a = new Audio(urlAtual);
      audioAtual = a;
      a.onended = () => resolve();
      a.onerror = () => reject(new Error('não foi possível tocar o áudio.'));
      a.play().catch(reject);
    });
  }

  function pararTudo() {
    seq++;
    if (controlador) { controlador.abort(); controlador = null; }
    if (audioAtual) {
      audioAtual.onended = null;
      audioAtual.onerror = null;
      audioAtual.pause();
      audioAtual = null;
    }
    if (urlAtual) { URL.revokeObjectURL(urlAtual); urlAtual = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  function parar() {
    const estava = falando;
    pararTudo();
    if (estava) estado(false);
  }

  async function falar(texto) {
    texto = textoLimpo(texto || '');
    if (!texto) return;
    pararTudo();
    const id = seq;
    estado(true);
    try {
      const c = cfg.todos();
      if (!c.apiKey || !c.vozId) {
        avisar('semVoz');
        await falarReserva(texto);
        return;
      }

      const chave = chaveAudio(texto);
      let blob = await MV.armaz.audios.obter(chave);
      let origem = 'guardada';
      if (!blob) {
        const ctrl = new AbortController();
        controlador = ctrl;
        const prazo = setTimeout(() => ctrl.abort(), LIMITE_ESPERA);
        try {
          blob = await gerar(texto, ctrl.signal);
          origem = 'nova';
          MV.armaz.audios.guardar(chave, blob, texto);
        } catch (e) {
          if (id !== seq) return; // ela mandou parar
          blob = null;
          avisar('reserva', e.name === 'AbortError' ? 'o ElevenLabs demorou demais.' : e.message);
        } finally {
          clearTimeout(prazo);
          if (controlador === ctrl) controlador = null;
        }
      }
      if (id !== seq) return;

      if (blob) {
        avisar(origem);
        try {
          await tocar(blob);
        } catch (e) {
          if (id !== seq) return;
          avisar('reserva', e.message);
          await falarReserva(texto);
        }
      } else {
        await falarReserva(texto);
      }
    } catch (e) {
      console.warn(e);
      if (id === seq) avisar('erro', e.message);
    } finally {
      if (id === seq) estado(false);
    }
  }

  /* ---------- Preparar com antecedência (frases rápidas) ---------- */
  function podeUsarElevenLabs() {
    return !!(cfg.get('apiKey') && cfg.get('vozId'));
  }

  async function temAudio(texto) {
    return !!(await MV.armaz.audios.obter(chaveAudio(texto)));
  }

  /* Gera e guarda o áudio sem tocar. Devolve 'pronta' se já existia ou 'nova'. */
  async function preparar(texto) {
    texto = textoLimpo(texto || '');
    if (!texto) return 'pronta';
    if (!podeUsarElevenLabs()) throw new Error('conecte e escolha a voz da pessoa primeiro.');
    if (await temAudio(texto)) return 'pronta';
    const ctrl = new AbortController();
    const prazo = setTimeout(() => ctrl.abort(), LIMITE_ESPERA * 2);
    try {
      const blob = await gerar(texto, ctrl.signal);
      await MV.armaz.audios.guardar(chaveAudio(texto), blob, texto);
      return 'nova';
    } finally {
      clearTimeout(prazo);
    }
  }

  MV.voz = {
    falar,
    parar,
    preparar,
    temAudio,
    podeUsarElevenLabs,
    falarReserva,
    listarVozes,
    conta,
    conferirChave,
    vozesReserva,
    falando: () => falando,
    aoEstado(f) { ouvintesEstado.push(f); },
    aoAviso(f) { ouvintesAviso.push(f); }
  };
})();
