/* Voz de Volta — frases rápidas por categoria e histórico do que ela falou.
   As frases podem ser editadas em Ajustes. Ela também pode guardar a mensagem
   atual numa categoria pelo olhar. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const cfg = MV.config;
  const $ = (s) => document.querySelector(s);

  /* ---------- Frases padrão ----------
     Lista geral, para quem está começando. Cada pessoa pode ter a sua em
     pessoal/perfil.js (modelo em exemplo-pessoal/perfil.js), que entra no lugar desta.
     Tudo pode ser trocado em Ajustes. As 15 primeiras de cada categoria formam a
     primeira tela: ali fica o que mais se precisa. Sempre que deu, as frases não têm
     masculino nem feminino, para servir a qualquer pessoa. */
  const PERFIL = (window.MV_PERFIL && window.MV_PERFIL.frases) || null;
  const PADRAO_GERAL = [
    { id: 'rapidas', nome: 'Rápidas', frases: [
      'Sim', 'Não', 'Número 1', 'Número 2', 'Tá bom', 'Não sei', 'Talvez', 'Espera um pouco',
      'Daqui a pouco', 'Pronto', 'De novo', 'Não entendi', 'Deixa eu escrever',
      'Valeu, de coração', 'Eu te amo'
    ] },
    { id: 'meudia', nome: 'Meu dia', frases: [
      'Bom dia', 'Boa tarde', 'Boa noite', 'Dormi bem', 'Não dormi bem', 'Quero levantar',
      'Quero deitar', 'Quero sentar', 'Hora do banho', 'Quero escovar os dentes',
      'Quero trocar de roupa', 'Quero descansar', 'Quero dormir', 'Hora do remédio',
      'Hora da fisioterapia'
    ] },
    { id: 'comer', nome: 'Comer', frases: [
      'Tô com fome', 'Tô com sede', 'Quero água', 'Quero comer', 'Quero café', 'Quero suco',
      'Quero mais', 'Já chega', 'Espera eu engolir', 'Tá gostoso', 'Tá quente demais',
      'Tá frio', 'Não quero isso', 'Quero outra coisa', 'Tá sem sal'
    ] },
    { id: 'cuidado', nome: 'Cuidado', frases: [
      'Tá doendo', 'Tô com dor de cabeça', 'Me vira, por favor', 'Quero mudar de posição',
      'Preciso ir ao banheiro', 'Preciso de uma troca', 'Tô com calor', 'Tô com frio',
      'Liga o ventilador', 'Coça aqui pra mim', 'Tá apertado', 'Tô com enjoo',
      'Tô com falta de ar', 'Alguém me ajuda', 'Chama o médico',
      'Tô me sentindo bem', 'Arruma o travesseiro', 'Me cobre, por favor', 'Tá incomodando'
    ] },
    { id: 'sentir', nome: 'Sentir', frases: [
      'Tô feliz', 'Tô triste', 'Tô com medo', 'Tô com saudade', 'Tô com sono', 'Tô com raiva',
      'Tô com vergonha', 'Tá tudo bem', 'Que bom!', 'Que pena', 'Que legal', 'Não gostei',
      'Gostei muito', 'Tô com vontade de chorar', 'Preciso de um tempo'
    ] },
    { id: 'familia', nome: 'Família', frases: [
      'Quero falar com minha mãe', 'Quero falar com meu pai', 'Quero ver meus filhos',
      'Quero fazer chamada de vídeo', 'Quero ver as fotos', 'Manda um beijo',
      'Tô com saudade da família', 'Amo vocês', 'Me dá um abraço', 'Me dá um beijo',
      'Fica aqui comigo', 'Como foi seu dia?', 'Que bom que você tá aqui',
      'Vem cá, por favor', 'Boa noite, durma bem'
    ] },
    { id: 'conversa', nome: 'Conversa', frases: [
      'Oi, tudo bem?', 'Tudo bem, e você?', 'Como você está?', 'Conta mais', 'Sério?',
      'Não acredito!', 'Concordo', 'Não concordo', 'Pode repetir?', 'Fala mais devagar',
      'Espera eu terminar', 'Já volto', 'Tchau, até logo', 'Desculpa', 'Com licença'
    ] },
    { id: 'passear', nome: 'Lazer', frases: [
      'Quero sair', 'Quero tomar sol', 'Quero ir lá fora', 'Quero passear', 'Quero ver TV',
      'Quero ouvir música', 'Quero ver um filme', 'Muda de canal', 'Aumenta o volume',
      'Abaixa o volume', 'Abre a janela', 'Fecha a janela', 'Acende a luz', 'Apaga a luz',
      'Quero ir pra casa'
    ] }
  ];
  // Com perfil pessoal, vale a versão dele (número). A lista geral usa um texto, que
  // nunca coincide com a versão de um perfil.
  const VERSAO_PADRAO = PERFIL ? PERFIL.versao : 'geral-1';
  const PADRAO = PERFIL ? PERFIL.categorias : PADRAO_GERAL;

  const MAX_CATEGORIAS = 10;
  const copiar = (x) => JSON.parse(JSON.stringify(x));
  let dados = MV.armaz.ler('frases', null);
  // Sem frases salvas, ou com a lista padrão antiga que ninguém editou: usa a lista atual.
  if (!dados || !Array.isArray(dados.categorias) || !dados.categorias.length || (!dados.editado && dados.versao !== VERSAO_PADRAO)) {
    dados = { versao: VERSAO_PADRAO, editado: false, categorias: copiar(PADRAO) };
  }

  function salvar() {
    dados.editado = true;
    MV.armaz.gravar('frases', dados);
  }

  const normalizar = (s) => s.trim().replace(/\s+/g, ' ');
  const igual = (a, b) => normalizar(a).toLowerCase() === normalizar(b).toLowerCase();

  /* ---------- Histórico ---------- */
  const MAX_HISTORICO = 200;
  let historico = MV.armaz.ler('historico', []);

  MV.historico = {
    registrar(texto) {
      texto = normalizar(texto);
      if (!texto) return;
      historico = historico.filter((h) => !igual(h.texto, texto));
      historico.unshift({ texto, t: Date.now() });
      if (historico.length > MAX_HISTORICO) historico.length = MAX_HISTORICO;
      MV.armaz.gravar('historico', historico);
    },
    lista: () => historico.map((h) => h.texto),
    limpar() {
      historico = [];
      MV.armaz.gravar('historico', historico);
    }
  };

  /* ---------- Edição (usada pela tela de Ajustes) ---------- */
  function categoria(id) {
    return dados.categorias.find((c) => c.id === id) || null;
  }

  MV.frases = {
    MAX_CATEGORIAS,
    categorias: () => dados.categorias,
    categoria,
    adicionar(id, texto) {
      const c = categoria(id);
      texto = normalizar(texto);
      if (!c || !texto || c.frases.some((f) => igual(f, texto))) return false;
      c.frases.push(texto);
      salvar();
      return true;
    },
    editar(id, i, texto) {
      const c = categoria(id);
      texto = normalizar(texto);
      if (!c || !texto || i < 0 || i >= c.frases.length) return;
      c.frases[i] = texto;
      salvar();
    },
    remover(id, i) {
      const c = categoria(id);
      if (!c) return;
      c.frases.splice(i, 1);
      salvar();
    },
    mover(id, i, delta) {
      const c = categoria(id);
      const j = i + delta;
      if (!c || j < 0 || j >= c.frases.length) return;
      [c.frases[i], c.frases[j]] = [c.frases[j], c.frases[i]];
      salvar();
    },
    novaCategoria(nome) {
      nome = normalizar(nome);
      if (!nome || dados.categorias.length >= MAX_CATEGORIAS) return null;
      const id = 'c' + Date.now().toString(36);
      dados.categorias.push({ id, nome, frases: [] });
      salvar();
      return id;
    },
    renomear(id, nome) {
      const c = categoria(id);
      nome = normalizar(nome);
      if (!c || !nome) return;
      c.nome = nome;
      salvar();
    },
    apagarCategoria(id) {
      if (dados.categorias.length <= 1) return;
      dados.categorias = dados.categorias.filter((c) => c.id !== id);
      salvar();
    },
    restaurar() {
      dados = { versao: VERSAO_PADRAO, editado: false, categorias: copiar(PADRAO) };
      MV.armaz.gravar('frases', dados);
    },
    /* Avisa a tela de frases que algo mudou nos Ajustes. */
    atualizarTela() {
      assinatura = '';
      if (vista !== 'teclado') render();
    }
  };

  /* ---------- Telas: teclado / frases / histórico ---------- */
  const els = {
    previsoes: $('#previsoes'),
    teclado: $('#teclado'),
    painel: $('#frases'),
    topo: $('#frasesTopo'),
    grade: $('#frasesGrade'),
    botoesVista: {
      teclado: $('#btnVistaTeclado'),
      frases: $('#btnVistaFrases'),
      historico: $('#btnVistaHistorico')
    }
  };

  let vista = 'teclado';
  let categoriaAtual = dados.categorias[0].id;
  let pagina = 0;
  let instantaneoHistorico = [];
  let assinatura = '';

  function mostrarVista(v, inicial) {
    vista = v;
    const noTeclado = v === 'teclado';
    els.previsoes.classList.toggle('oculto', !noTeclado);
    els.teclado.classList.toggle('oculto', !noTeclado);
    els.painel.classList.toggle('oculto', noTeclado);
    Object.entries(els.botoesVista).forEach(([nome, b]) => b.classList.toggle('ativo', nome === v));
    pagina = 0;
    if (v === 'historico') instantaneoHistorico = MV.historico.lista();
    assinatura = '';
    if (!noTeclado) render();
    else MV.teclado.render();
    if (!inicial) MV.olhar.esperar();
  }

  function criarAlvo(classe, texto, aoAtivar) {
    const b = document.createElement('button');
    b.className = 'alvo ' + classe;
    b.setAttribute('data-alvo', '');
    b.tabIndex = -1;
    b.textContent = texto;
    b.addEventListener('ativar', aoAtivar);
    return b;
  }

  function tamanhoTexto(t) {
    if (t.length > 70) return ' muito-longa';
    if (t.length > 32) return ' longa';
    return '';
  }

  /* Escolher uma frase: fala na hora ou coloca na mensagem. */
  function escolherFrase(texto) {
    if (cfg.get('fraseAcao') === 'mensagem') MV.teclado.inserirFrase(texto);
    else MV.teclado.falarTexto(texto);
  }

  function paginar(itens, capacidade) {
    // Se não couber tudo, o último quadrado vira "Mais".
    if (itens.length <= capacidade) return { mostrar: itens, mais: false, total: 1 };
    const porPagina = capacidade - 1;
    const total = Math.ceil(itens.length / porPagina);
    if (pagina >= total) pagina = 0;
    return { mostrar: itens.slice(pagina * porPagina, (pagina + 1) * porPagina), mais: true, total };
  }

  function botaoMais(total) {
    return criarAlvo('frase mais', `Mais ▶  (${pagina + 1} de ${total})`, () => {
      pagina = (pagina + 1) % total;
      assinatura = '';
      render();
      MV.olhar.esperar();
    });
  }

  function renderFrases() {
    const cat = categoria(categoriaAtual) || dados.categorias[0];
    categoriaAtual = cat.id;
    const msg = normalizar(MV.teclado.texto());
    const podeGuardar = msg !== '' && !cat.frases.some((f) => igual(f, msg));

    const novaAssinatura = JSON.stringify(['f', cat.id, pagina, dados.categorias.map((c) => c.nome), cat.frases, podeGuardar && msg]);
    if (novaAssinatura === assinatura) return false;
    assinatura = novaAssinatura;

    els.painel.dataset.modo = 'frases';
    els.topo.innerHTML = '';
    els.topo.style.gridTemplateColumns = `repeat(${dados.categorias.length}, 1fr)`;
    els.topo.classList.toggle('muitas', dados.categorias.length > 6);
    els.topo.classList.toggle('demais', dados.categorias.length > 8);
    dados.categorias.forEach((c) => {
      const b = criarAlvo('categoria' + (c.id === cat.id ? ' ativo' : ''), c.nome, () => {
        if (categoriaAtual === c.id) return;
        categoriaAtual = c.id;
        pagina = 0;
        render();
        MV.olhar.esperar();
      });
      els.topo.appendChild(b);
    });

    const capacidade = 16 - (podeGuardar ? 1 : 0);
    const { mostrar, mais, total } = paginar(cat.frases, capacidade);
    els.grade.innerHTML = '';
    els.grade.style.gridTemplateColumns = 'repeat(4, 1fr)';
    els.grade.style.gridTemplateRows = 'repeat(4, 1fr)';
    mostrar.forEach((f) => els.grade.appendChild(criarAlvo('frase' + tamanhoTexto(f), f, () => escolherFrase(f))));
    if (!cat.frases.length) {
      const aviso = document.createElement('div');
      aviso.className = 'aviso-vazio';
      aviso.textContent = 'Nenhuma frase aqui ainda. Escreva no teclado e guarde, ou adicione em Ajustes.';
      els.grade.appendChild(aviso);
    }
    if (podeGuardar) {
      els.grade.appendChild(criarAlvo('frase guardar', '＋ Guardar a mensagem aqui', () => {
        if (MV.frases.adicionar(cat.id, MV.teclado.texto())) {
          assinatura = '';
          render();
          MV.olhar.esperar();
        }
      }));
    }
    if (mais) els.grade.appendChild(botaoMais(total));
    return true;
  }

  function renderHistorico() {
    const novaAssinatura = JSON.stringify(['h', pagina, instantaneoHistorico.length]);
    if (novaAssinatura === assinatura) return;
    assinatura = novaAssinatura;

    els.painel.dataset.modo = 'historico';
    els.topo.innerHTML = '';
    els.topo.style.gridTemplateColumns = '1fr';
    const titulo = document.createElement('div');
    titulo.className = 'titulo-painel';
    titulo.textContent = 'Frases que você já falou. Olhe uma para falar de novo.';
    els.topo.appendChild(titulo);

    els.grade.innerHTML = '';
    els.grade.style.gridTemplateColumns = 'repeat(2, 1fr)';
    els.grade.style.gridTemplateRows = 'repeat(5, 1fr)';
    if (!instantaneoHistorico.length) {
      const aviso = document.createElement('div');
      aviso.className = 'aviso-vazio';
      aviso.textContent = 'Nada falado ainda.';
      els.grade.appendChild(aviso);
      return;
    }
    const { mostrar, mais, total } = paginar(instantaneoHistorico, 10);
    mostrar.forEach((f) => els.grade.appendChild(criarAlvo('frase historico' + tamanhoTexto(f), f, () => escolherFrase(f))));
    if (mais) els.grade.appendChild(botaoMais(total));
  }

  function render() {
    if (vista === 'frases') renderFrases();
    else if (vista === 'historico') renderHistorico();
  }

  Object.entries(els.botoesVista).forEach(([nome, b]) => {
    b.addEventListener('ativar', () => {
      if (vista !== nome) mostrarVista(nome);
    });
  });

  // A mensagem mudou: só redesenha se o quadrado "Guardar" precisar aparecer ou sumir.
  // Se a tela mudou sob o olhar dela, o que aparecer ali não conta como escolha.
  MV.teclado.aoMudar(() => {
    if (vista === 'frases' && renderFrases()) MV.olhar.esperar();
  });

  mostrarVista('teclado', true);
})();
