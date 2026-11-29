/* Voz de Volta — tela de ajustes (usada com mouse ou toque por quem cuida). */
window.MV = window.MV || {};

(function () {
  'use strict';

  const cfg = MV.config;
  const $ = (s) => document.querySelector(s);

  /* ---------- Campos ligados direto a um ajuste (data-cfg) ---------- */
  const FORMATOS = {
    tempoFixacao: (v) => (v / 1000).toFixed(2).replace('.', ',') + ' s',
    esperaTrocaPagina: (v) => (v / 1000).toFixed(2).replace('.', ',') + ' s',
    velocidade: (v) => v.toFixed(2).replace('.', ',') + '×',
    estabilidade: (v) => Math.round(v * 100) + '%',
    similaridade: (v) => Math.round(v * 100) + '%',
    tamanhoMensagem: (v) => Math.round(v * 100) + '%',
    tamanhoTeclas: (v) => Math.round(v * 100) + '%'
  };

  const campos = Array.from(document.querySelectorAll('[data-cfg]'));

  function mostrarCampo(el) {
    const k = el.dataset.cfg;
    if (el.type === 'checkbox') el.checked = !!cfg.get(k);
    else el.value = cfg.get(k);
    const saida = el.parentElement.querySelector('output');
    if (saida) saida.textContent = FORMATOS[k] ? FORMATOS[k](cfg.get(k)) : cfg.get(k);
  }

  campos.forEach((el) => {
    mostrarCampo(el);
    const evento = el.type === 'range' ? 'input' : 'change';
    el.addEventListener(evento, () => {
      const k = el.dataset.cfg;
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'range' || el.type === 'number') v = Number(el.value);
      else v = el.value;
      cfg.definir(k, v);
      mostrarCampo(el);
    });
  });

  /* ---------- ElevenLabs ---------- */
  const campoChave = $('#cfgChave');
  const selVoz = $('#cfgVoz');
  const infoConta = $('#infoConta');
  const infoTeste = $('#infoTeste');
  let vozesCarregadas = false;

  function info(el, texto, erro) {
    el.textContent = texto;
    el.classList.toggle('erro', !!erro);
  }

  const GRUPOS = [
    ['cloned', 'Vozes clonadas'],
    ['professional', 'Clones profissionais e da biblioteca'],
    ['generated', 'Vozes criadas'],
    ['premade', 'Vozes prontas do ElevenLabs']
  ];

  function preencherVozes(vozes) {
    selVoz.innerHTML = '';
    const vazio = document.createElement('option');
    vazio.value = '';
    vazio.textContent = '— escolha a voz da pessoa —';
    selVoz.appendChild(vazio);

    const conhecidas = GRUPOS.map((g) => g[0]);
    const grupos = GRUPOS.concat([['outras', 'Outras']]);
    grupos.forEach(([cat, nome]) => {
      const lista = vozes
        .filter((v) => (cat === 'outras' ? !conhecidas.includes(v.category) : v.category === cat))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      if (!lista.length) return;
      const og = document.createElement('optgroup');
      og.label = nome;
      lista.forEach((v) => {
        const op = document.createElement('option');
        op.value = v.voice_id;
        op.textContent = v.name;
        og.appendChild(op);
      });
      selVoz.appendChild(og);
    });
    selVoz.value = cfg.get('vozId');
    if (selVoz.value !== cfg.get('vozId')) selVoz.value = '';
    vozesCarregadas = true;
  }

  function mostrarVozSalva() {
    // Sem conexão: mostra pelo menos a voz escolhida antes.
    selVoz.innerHTML = '';
    const op = document.createElement('option');
    op.value = cfg.get('vozId');
    op.textContent = cfg.get('vozNome') || (cfg.get('vozId') ? 'Voz escolhida' : '— conecte para listar as vozes —');
    selVoz.appendChild(op);
  }

  const fmtNum = (n) => Number(n).toLocaleString('pt-BR');

  // A chave colada às vezes vem com aspas, espaços ou quebra de linha.
  function limparChave(texto) {
    return (texto || '').replace(/^\s*xi-api-key\s*:\s*/i, '').replace(/["'\s]/g, '');
  }

  // Chave restrita sem "Voices (Read)": não lista vozes, mas fala com a voz já escolhida.
  async function conectarSemLista(chave) {
    info(infoConta, 'Conferindo a voz da pessoa…');
    await MV.voz.conferirChave(chave);
    cfg.definir('apiKey', chave);
    mostrarVozSalva();
    const assinatura = await MV.voz.conta(chave).catch(() => null);
    let texto = `Conectado. Usando a voz "${cfg.get('vozNome') || 'escolhida'}".`;
    if (assinatura && assinatura.character_limit) {
      texto += ` Créditos usados neste mês: ${fmtNum(assinatura.character_count)} de ${fmtNum(assinatura.character_limit)} caracteres.`;
    }
    texto += ' (Esta chave não pode listar as vozes da conta. Só precisa disso para trocar de voz: aí libere "Voices (Read)" na chave.)';
    info(infoConta, texto);
    MV.app.atualizarStatus();
  }

  async function conectar(chave) {
    chave = limparChave(chave);
    if (!chave) {
      info(infoConta, 'Cole a chave da API do ElevenLabs.', true);
      return;
    }
    if (campoChave.value !== chave) campoChave.value = chave;
    info(infoConta, 'Conectando…');
    try {
      let vozes;
      try {
        vozes = await MV.voz.listarVozes(chave);
      } catch (e) {
        if (e.permissao === 'voices_read' && cfg.get('vozId')) {
          await conectarSemLista(chave);
          return;
        }
        throw e;
      }
      cfg.definir('apiKey', chave);
      preencherVozes(vozes);
      const assinatura = await MV.voz.conta(chave).catch(() => null);
      const vozEscolhida = vozes.find((v) => v.voice_id === cfg.get('vozId'));
      let texto = `Conectado. ${vozes.length} vozes encontradas.`;
      if (vozEscolhida) texto += ` Usando a voz "${vozEscolhida.name}".`;
      else if (cfg.get('vozId')) texto += ' A voz escolhida antes não está nesta conta: escolha a voz da pessoa na lista.';
      if (assinatura && assinatura.character_limit) {
        texto += ` Créditos usados neste mês: ${fmtNum(assinatura.character_count)} de ${fmtNum(assinatura.character_limit)} caracteres.`;
      }
      if (!cfg.get('vozId')) texto += ' Agora escolha a voz da pessoa na lista.';
      info(infoConta, texto);
      MV.app.atualizarStatus();
    } catch (e) {
      info(infoConta, 'Não consegui conectar: ' + e.message, true);
    }
  }

  $('#btnConectar').addEventListener('click', (e) => {
    e.preventDefault();
    conectar(campoChave.value);
  });

  // Ao colar a chave, conecta sozinho (se o perfil pessoal traz a voz, ela já vem escolhida).
  let esperaColar = null;
  campoChave.addEventListener('input', () => {
    clearTimeout(esperaColar);
    const chave = limparChave(campoChave.value);
    if (chave.length < 20 || chave === cfg.get('apiKey')) return;
    esperaColar = setTimeout(() => conectar(chave), 500);
  });

  selVoz.addEventListener('change', () => {
    const op = selVoz.selectedOptions[0];
    cfg.definir('vozId', selVoz.value);
    cfg.definir('vozNome', selVoz.value && op ? op.textContent : '');
    MV.app.atualizarStatus();
  });

  $('#btnTestarVoz').addEventListener('click', async (e) => {
    e.preventDefault();
    const frase = $('#cfgFraseTeste').value.trim();
    if (!frase) return;
    if (!cfg.get('apiKey') || !cfg.get('vozId')) {
      info(infoTeste, 'Conecte e escolha a voz da pessoa primeiro. Tocando a voz reserva.', true);
    } else {
      info(infoTeste, 'Gerando…');
    }
    await MV.voz.falar(frase);
  });

  MV.voz.aoAviso((tipo, detalhe) => {
    if (tipo === 'nova') info(infoTeste, 'Voz da pessoa, gerada agora.');
    else if (tipo === 'guardada') info(infoTeste, 'Voz da pessoa, tocada do que já estava guardado.');
    else if (tipo === 'reserva') info(infoTeste, 'O ElevenLabs falhou e tocou a voz reserva: ' + detalhe, true);
    else if (tipo === 'erro') info(infoTeste, 'Erro: ' + detalhe, true);
  });

  /* ---------- Voz reserva ---------- */
  const selReserva = $('#cfgReserva');

  function preencherReserva() {
    const vozes = MV.voz.vozesReserva();
    selReserva.innerHTML = '';
    const auto = document.createElement('option');
    auto.value = '';
    auto.textContent = 'Automática (Maria, se houver)';
    selReserva.appendChild(auto);
    vozes.forEach((v) => {
      const op = document.createElement('option');
      op.value = v.name;
      op.textContent = v.name + (v.localService ? ' — funciona sem internet' : ' — precisa de internet');
      selReserva.appendChild(op);
    });
    selReserva.value = cfg.get('vozReserva');
  }
  if (window.speechSynthesis) speechSynthesis.addEventListener('voiceschanged', preencherReserva);
  preencherReserva();

  selReserva.addEventListener('change', () => cfg.definir('vozReserva', selReserva.value));
  $('#btnTestarReserva').addEventListener('click', (e) => {
    e.preventDefault();
    MV.voz.parar();
    MV.voz.falarReserva($('#cfgFraseTeste').value.trim() || 'Olá! Esta é a voz reserva.').catch(() => {});
  });

  /* ---------- Dados ---------- */
  const infoAudios = $('#infoAudios');

  async function atualizarAudios() {
    const n = await MV.armaz.audios.contar();
    infoAudios.textContent = n === 1 ? '1 frase guardada na voz da pessoa.' : `${fmtNum(n)} frases guardadas na voz da pessoa.`;
  }

  $('#btnLimparAudios').addEventListener('click', async (e) => {
    e.preventDefault();
    if (!confirm('Apagar os áudios guardados? As frases serão geradas de novo no ElevenLabs quando forem faladas.')) return;
    await MV.armaz.audios.limpar();
    atualizarAudios();
  });

  $('#btnEsquecerPalavras').addEventListener('click', (e) => {
    e.preventDefault();
    if (!confirm('Esquecer as palavras e combinações que o app aprendeu com a pessoa?')) return;
    MV.previsao.esquecer();
    MV.teclado.render();
  });

  $('#btnSair').addEventListener('click', (e) => {
    e.preventDefault();
    window.close();
    setTimeout(() => alert('Para fechar, use Alt+F4.'), 300);
  });

  /* ---------- Frases rápidas ---------- */
  const selCategoria = $('#cfgCategoria');
  const listaFrases = $('#listaFrases');
  const campoNovaFrase = $('#cfgNovaFrase');
  const infoFrases = $('#infoFrases');
  const btnPreparar = $('#btnPrepararAudios');
  let categoriaEditada = null;

  function preencherCategorias() {
    const cats = MV.frases.categorias();
    if (!cats.some((c) => c.id === categoriaEditada)) categoriaEditada = cats[0].id;
    selCategoria.innerHTML = '';
    cats.forEach((c) => {
      const op = document.createElement('option');
      op.value = c.id;
      op.textContent = `${c.nome} (${c.frases.length})`;
      selCategoria.appendChild(op);
    });
    selCategoria.value = categoriaEditada;
    $('#btnNovaCategoria').disabled = cats.length >= MV.frases.MAX_CATEGORIAS;
    $('#btnApagarCategoria').disabled = cats.length <= 1;
  }

  function botaoLista(rotulo, acao, i, titulo) {
    const b = document.createElement('button');
    b.textContent = rotulo;
    b.title = titulo;
    b.dataset.acao = acao;
    b.dataset.i = i;
    return b;
  }

  function preencherFrases() {
    const c = MV.frases.categoria(categoriaEditada);
    listaFrases.innerHTML = '';
    if (!c.frases.length) {
      const li = document.createElement('li');
      li.className = 'vazia';
      li.textContent = 'Nenhuma frase nesta categoria ainda.';
      listaFrases.appendChild(li);
      return;
    }
    c.frases.forEach((f, i) => {
      const li = document.createElement('li');
      const linha = document.createElement('div');
      linha.className = 'linha-frase';
      const texto = document.createElement('span');
      texto.textContent = f;
      linha.appendChild(texto);
      linha.appendChild(botaoLista('✎', 'editar', i, 'Editar'));
      linha.appendChild(botaoLista('↑', 'subir', i, 'Subir'));
      linha.appendChild(botaoLista('↓', 'descer', i, 'Descer'));
      linha.appendChild(botaoLista('✕', 'remover', i, 'Remover'));
      li.appendChild(linha);
      listaFrases.appendChild(li);
    });
  }

  function atualizarFrases() {
    preencherCategorias();
    preencherFrases();
    MV.frases.atualizarTela();
  }

  selCategoria.addEventListener('change', () => {
    categoriaEditada = selCategoria.value;
    info(infoFrases, '');
    preencherFrases();
  });

  listaFrases.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-acao]');
    if (!b) return;
    e.preventDefault();
    const i = Number(b.dataset.i);
    const c = MV.frases.categoria(categoriaEditada);
    if (b.dataset.acao === 'editar') {
      const novo = prompt('Editar frase:', c.frases[i]);
      if (novo !== null) MV.frases.editar(categoriaEditada, i, novo);
    } else if (b.dataset.acao === 'subir') {
      MV.frases.mover(categoriaEditada, i, -1);
    } else if (b.dataset.acao === 'descer') {
      MV.frases.mover(categoriaEditada, i, 1);
    } else if (b.dataset.acao === 'remover') {
      if (!confirm(`Remover a frase "${c.frases[i]}"?`)) return;
      MV.frases.remover(categoriaEditada, i);
    }
    atualizarFrases();
  });

  function adicionarFrase() {
    const texto = campoNovaFrase.value.trim();
    if (!texto) return;
    if (MV.frases.adicionar(categoriaEditada, texto)) {
      campoNovaFrase.value = '';
      info(infoFrases, 'Frase adicionada.');
      atualizarFrases();
    } else {
      info(infoFrases, 'Essa frase já está nesta categoria.', true);
    }
  }
  $('#btnAdicionarFrase').addEventListener('click', (e) => { e.preventDefault(); adicionarFrase(); });
  campoNovaFrase.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); adicionarFrase(); } });

  $('#btnRenomearCategoria').addEventListener('click', (e) => {
    e.preventDefault();
    const c = MV.frases.categoria(categoriaEditada);
    const nome = prompt('Novo nome da categoria:', c.nome);
    if (nome !== null) MV.frases.renomear(categoriaEditada, nome);
    atualizarFrases();
  });

  $('#btnNovaCategoria').addEventListener('click', (e) => {
    e.preventDefault();
    const nome = prompt('Nome da nova categoria (curto, ex.: Família):');
    if (nome === null) return;
    const id = MV.frases.novaCategoria(nome);
    if (id) categoriaEditada = id;
    atualizarFrases();
  });

  $('#btnApagarCategoria').addEventListener('click', (e) => {
    e.preventDefault();
    const c = MV.frases.categoria(categoriaEditada);
    if (!confirm(`Apagar a categoria "${c.nome}" e as ${c.frases.length} frases dela?`)) return;
    MV.frases.apagarCategoria(categoriaEditada);
    atualizarFrases();
  });

  $('#btnRestaurarFrases').addEventListener('click', (e) => {
    e.preventDefault();
    if (!confirm('Voltar às frases padrão? As frases e categorias que você mudou serão perdidas.')) return;
    MV.frases.restaurar();
    atualizarFrases();
    info(infoFrases, 'Frases padrão restauradas.');
  });

  btnPreparar.addEventListener('click', async (e) => {
    e.preventDefault();
    if (!MV.voz.podeUsarElevenLabs()) {
      info(infoFrases, 'Conecte e escolha a voz da pessoa primeiro (seção Voz da pessoa).', true);
      return;
    }
    const c = MV.frases.categoria(categoriaEditada);
    const faltando = [];
    for (const f of c.frases) if (!(await MV.voz.temAudio(f))) faltando.push(f);
    if (!faltando.length) {
      info(infoFrases, `Todas as frases de "${c.nome}" já estão prontas na voz da pessoa.`);
      return;
    }
    const caracteres = faltando.reduce((s, f) => s + f.length, 0);
    if (!confirm(`Gerar ${faltando.length} frases de "${c.nome}" na voz da pessoa? Isso usa cerca de ${fmtNum(caracteres)} caracteres dos créditos do ElevenLabs.`)) return;
    btnPreparar.disabled = true;
    try {
      for (let i = 0; i < faltando.length; i++) {
        info(infoFrases, `Preparando ${i + 1} de ${faltando.length}: "${faltando[i]}"…`);
        try {
          await MV.voz.preparar(faltando[i]);
        } catch (erro) {
          info(infoFrases, `Parou em "${faltando[i]}": ${erro.message}`, true);
          return;
        }
      }
      info(infoFrases, `Pronto: ${faltando.length} frases de "${c.nome}" preparadas. Agora tocam na hora, mesmo sem internet.`);
    } finally {
      btnPreparar.disabled = false;
      atualizarAudios();
    }
  });

  /* ---------- Chamar e histórico ---------- */
  $('#btnTestarChamar').addEventListener('click', (e) => {
    e.preventDefault();
    MV.app.chamar();
  });

  const infoHistorico = $('#infoHistorico');
  function atualizarHistorico() {
    const n = MV.historico.lista().length;
    infoHistorico.textContent = n === 1 ? '1 frase no histórico.' : `${fmtNum(n)} frases no histórico.`;
  }
  $('#btnApagarHistorico').addEventListener('click', (e) => {
    e.preventDefault();
    if (!confirm('Apagar o histórico de frases faladas?')) return;
    MV.historico.limpar();
    atualizarHistorico();
  });

  /* ---------- Abrir ---------- */
  function abrir() {
    campos.forEach(mostrarCampo);
    campoChave.value = cfg.get('apiKey');
    preencherReserva();
    atualizarAudios();
    preencherCategorias();
    preencherFrases();
    atualizarHistorico();
    info(infoFrases, '');
    info(infoTeste, '');
    if (cfg.get('apiKey') && !vozesCarregadas) {
      mostrarVozSalva();
      conectar(cfg.get('apiKey'));
    } else if (!cfg.get('apiKey')) {
      info(infoConta, '');
    }
  }

  MV.configUI = { abrir };
})();
