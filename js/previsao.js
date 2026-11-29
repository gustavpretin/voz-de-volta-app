/* Voz de Volta — previsão de palavras.
   Sugere palavras pelo começo digitado, sem ligar para acentos ("nao" → "não"),
   e aprende as palavras e combinações que ela usa a cada frase falada. */
window.MV = window.MV || {};

(function () {
  'use strict';

  const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const LETRAS = /[\p{L}]+/gu;

  // palavra em minúsculas -> { n: sem acento, base: peso pela frequência, forma: como escrever }
  // "forma" guarda a maiúscula de nomes próprios (Deus, Brasil, nomes da família).
  const vocab = new Map();
  MV.PALAVRAS.split(/\s+/).filter(Boolean).forEach((original, i) => {
    const p = original.toLowerCase();
    if (!vocab.has(p)) vocab.set(p, { n: normalizar(p), base: 1000 / (i + 50), forma: original });
  });

  // Palavras da vida da pessoa (nomes da família, bichos, lugares, comidas), do campo
  // "palavras" do perfil pessoal. Entram como se estivessem entre as ~60 mais usadas,
  // escritas como no perfil (maiúscula de nome próprio).
  const extras = (window.MV_PERFIL && window.MV_PERFIL.palavras) || '';
  String(extras).split(/\s+/).filter(Boolean).forEach((original, i) => {
    const p = original.toLowerCase();
    const base = 1000 / (60 + i + 50);
    const ja = vocab.get(p);
    if (!ja || ja.base < base) vocab.set(p, { n: normalizar(p), base, forma: original });
  });

  // u: palavra -> vezes usada; b: "anterior palavra" -> vezes usada ("^" = começo de frase)
  // f: forma escrita das palavras novas que ela usou (para nomes próprios)
  let aprendido = MV.armaz.ler('aprendizado', { u: {}, b: {} });
  if (!aprendido.f) aprendido.f = {};

  function incluirAprendidas() {
    Object.keys(aprendido.u).forEach((p) => {
      if (!vocab.has(p)) vocab.set(p, { n: normalizar(p), base: 0, forma: aprendido.f[p] || p });
    });
  }
  incluirAprendidas();

  function pesoInicial(anterior, palavra) {
    const lista = MV.BIGRAMAS[anterior];
    if (!lista) return 0;
    const i = lista.indexOf(palavra);
    return i < 0 ? 0 : (lista.length - i) / lista.length;
  }

  function pontuar(palavra, info, anterior, semParcial) {
    const usos = aprendido.u[palavra] || 0;
    const juntos = aprendido.b[anterior + ' ' + palavra] || 0;
    const inicial = pesoInicial(anterior, palavra);
    if (semParcial) {
      // Próxima palavra: vale mais o que costuma vir depois da anterior.
      return 14 * juntos + 10 * inicial + 1.5 * usos + 0.12 * info.base;
    }
    return info.base + 4 * usos + 12 * juntos + 6 * inicial;
  }

  /* Devolve { palavras: [...], inicioFrase: bool } para o texto atual da mensagem. */
  function sugerir(texto, quantidade) {
    const parcial = (texto.match(/[\p{L}]*$/u) || [''])[0];
    const antes = texto.slice(0, texto.length - parcial.length);
    const inicioFrase = /^\s*$/.test(antes) || /[.!?]\s*$/.test(antes);
    const palavrasAntes = antes.toLowerCase().match(LETRAS) || [];
    const anterior = inicioFrase ? '^' : (palavrasAntes[palavrasAntes.length - 1] || '^');
    const np = normalizar(parcial);
    const semParcial = np === '';

    const candidatos = [];
    for (const [palavra, info] of vocab) {
      if (!semParcial && !info.n.startsWith(np)) continue;
      let s = pontuar(palavra, info, anterior, semParcial);
      if (!semParcial && info.n === np) s += 0.5; // a palavra exata (com acento certo) fica à vista
      candidatos.push([palavra, s]);
    }
    candidatos.sort((a, b) => b[1] - a[1]);

    const palavras = [];
    for (const [p] of candidatos) {
      if (palavras.length >= quantidade) break;
      if (!semParcial && p === parcial.toLowerCase() && p.length <= 1) continue;
      palavras.push(vocab.get(p).forma || p);
    }
    return { palavras, inicioFrase };
  }

  /* Aprende com a frase que ela acabou de falar. */
  function aprender(frase) {
    frase.split(/[.!?]+/).forEach((sentenca) => {
      const originais = sentenca.match(LETRAS) || [];
      let anterior = '^';
      originais.forEach((original, i) => {
        const p = original.toLowerCase();
        aprendido.u[p] = (aprendido.u[p] || 0) + 1;
        const par = anterior + ' ' + p;
        aprendido.b[par] = (aprendido.b[par] || 0) + 1;
        if (!vocab.has(p) && p.length >= 2) {
          // Maiúscula no meio da frase é nome próprio: guarda do jeito que ela escreveu.
          const forma = i > 0 && original !== p ? original : p;
          if (forma !== p) aprendido.f[p] = forma;
          vocab.set(p, { n: normalizar(p), base: 0, forma });
        }
        anterior = p;
      });
    });
    MV.armaz.gravar('aprendizado', aprendido);
  }

  function esquecer() {
    aprendido = { u: {}, b: {}, f: {} };
    MV.armaz.gravar('aprendizado', aprendido);
    for (const [p, info] of vocab) if (info.base === 0) vocab.delete(p);
  }

  MV.previsao = { sugerir, aprender, esquecer, normalizar };
})();
