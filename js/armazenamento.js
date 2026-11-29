/* Voz de Volta — guarda ajustes, palavras aprendidas e os áudios gerados.
   Tudo fica só neste computador.
   O app se chamava "Minha Voz": as chaves 'minhavoz.' e o banco 'minhavoz' ficam com o
   nome antigo de propósito. Trocar apagaria (na prática) tudo o que já está guardado. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const PREFIXO = 'minhavoz.';

  function ler(chave, padrao) {
    try {
      const bruto = localStorage.getItem(PREFIXO + chave);
      return bruto === null ? padrao : JSON.parse(bruto);
    } catch (e) {
      return padrao;
    }
  }

  function gravar(chave, valor) {
    try {
      localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
    } catch (e) {
      console.warn('Não foi possível gravar', chave, e);
    }
  }

  /* ---------- Áudios (IndexedDB), para não gastar créditos repetindo frases ---------- */
  const memoria = new Map(); // usado só se o IndexedDB não estiver disponível
  let bancoPromessa = null;

  function banco() {
    if (!bancoPromessa) {
      bancoPromessa = new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        let req;
        try {
          req = indexedDB.open('minhavoz', 1);
        } catch (e) {
          return resolve(null);
        }
        req.onupgradeneeded = () => req.result.createObjectStore('audios', { keyPath: 'chave' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      });
    }
    return bancoPromessa;
  }

  function naLoja(db, modo, operacao) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('audios', modo);
      const req = operacao(tx.objectStore('audios'));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  const audios = {
    async obter(chave) {
      try {
        const db = await banco();
        if (!db) return memoria.get(chave) || null;
        const registro = await naLoja(db, 'readonly', (l) => l.get(chave));
        return registro ? registro.blob : null;
      } catch (e) {
        return memoria.get(chave) || null;
      }
    },
    async guardar(chave, blob, texto) {
      try {
        const db = await banco();
        if (!db) { memoria.set(chave, blob); return; }
        await naLoja(db, 'readwrite', (l) => l.put({ chave, blob, texto, data: Date.now() }));
      } catch (e) {
        memoria.set(chave, blob);
        console.warn('Áudio guardado só na memória', e);
      }
    },
    async contar() {
      try {
        const db = await banco();
        if (!db) return memoria.size;
        return await naLoja(db, 'readonly', (l) => l.count());
      } catch (e) {
        return memoria.size;
      }
    },
    async limpar() {
      memoria.clear();
      try {
        const db = await banco();
        if (db) await naLoja(db, 'readwrite', (l) => l.clear());
      } catch (e) {
        console.warn(e);
      }
    }
  };

  MV.armaz = { ler, gravar, audios };

  /* ---------- Ajustes ----------
     Padrão geral. O perfil pessoal (pessoal/perfil.js, campo "config") pode já trazer
     a voz da pessoa e outros ajustes escolhidos; quem cuida ainda pode trocar em Ajustes. */
  const PADRAO = {
    // Voz: a chave e a voz (clone da pessoa no ElevenLabs) se escolhem em Ajustes.
    apiKey: '',
    vozId: '',
    vozNome: '',
    modelo: 'eleven_flash_v2_5',
    velocidade: 1,
    estabilidade: 0.5,
    similaridade: 0.8,
    vozReserva: '',
    // Olhar e apontar
    entrada: 'olhar',       // 'olhar' (rastreador Tobii pela ponte) ou 'cursor' (mouse de cabeça, mouse, toque)
    modoSelecao: 'fixacao',
    tempoFixacao: 1000,
    esperaTrocaPagina: 600,
    repetir: false,
    pausarCursorParado: false,
    puxarBordas: true,      // nas teclas da borda da tela, a letra vai para o lado da borda
    somSelecao: true,
    mostrarCursor: true,
    // Frases rápidas e botão Chamar
    fraseAcao: 'falar',
    fraseChamar: 'Vem cá, por favor!',
    alarmeChamar: true,
    // Mensagem e aparência
    limparAposFalar: true,
    voltarAposAcento: true,
    tamanhoMensagem: 1,
    tamanhoTeclas: 1,       // tamanho das letras e ícones nas teclas (1 = 100%)
    temaEscuro: false
  };
  const perfil = (window.MV_PERFIL && window.MV_PERFIL.config) || {};
  Object.keys(perfil).forEach((k) => { if (k !== 'apiKey' && k in PADRAO) PADRAO[k] = perfil[k]; });

  const atual = Object.assign({}, PADRAO, ler('config', {}));
  // Ajustes salvos antes de a voz vir escolhida: usa a voz do perfil (se houver).
  if (!atual.vozId) {
    atual.vozId = PADRAO.vozId;
    atual.vozNome = PADRAO.vozNome;
  }
  // Frases de chamar que eram o padrão antes e ninguém trocou: passa para a atual.
  if (['Por favor, venha aqui.', 'Amor, vem aqui, por favor!'].includes(atual.fraseChamar)) atual.fraseChamar = PADRAO.fraseChamar;
  const ouvintes = [];

  MV.config = {
    get: (k) => atual[k],
    todos: () => Object.assign({}, atual),
    definir(k, v) {
      if (atual[k] === v) return;
      atual[k] = v;
      gravar('config', atual);
      ouvintes.forEach((f) => f(k, v));
    },
    aoMudar(f) { ouvintes.push(f); }
  };
})();
