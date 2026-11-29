/* Voz de Volta — teclas na borda da tela.
   O rastreador de olhos erra mais perto das bordas e dos cantos. Aqui se marcam os
   alvos que encostam na borda da tela, com as classes borda-esq, borda-dir,
   borda-topo e borda-baixo. Com o ajuste "puxar para a borda", o CSS leva a letra ou
   o ícone desses alvos para o lado da borda, para o olhar ir mais para o canto.
   A marcação se refaz sozinha quando a tela muda (outra página do teclado, frases,
   janela de outro tamanho). */
window.MV = window.MV || {};

(function () {
  'use strict';

  const TOLERANCIA = 3; // px: a tecla "encosta" na borda se estiver a até isto dela
  let agendado = false;

  function marcar() {
    agendado = false;
    const w = window.innerWidth;
    const h = window.innerHeight;
    document.querySelectorAll('[data-alvo]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const visivel = r.width > 0 && r.height > 0;
      el.classList.toggle('borda-esq', visivel && r.left <= TOLERANCIA);
      el.classList.toggle('borda-dir', visivel && r.right >= w - TOLERANCIA);
      el.classList.toggle('borda-topo', visivel && r.top <= TOLERANCIA);
      el.classList.toggle('borda-baixo', visivel && r.bottom >= h - TOLERANCIA);
    });
  }

  function agendar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(marcar);
  }

  // Teclas novas (outra página, frases) e telas que aparecem ou somem (classe "oculto").
  // Trocar uma classe para o mesmo estado não gera mudança, então isto não fica em laço.
  new MutationObserver(agendar).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class']
  });
  window.addEventListener('resize', agendar);
  agendar();

  MV.bordas = { marcar };
})();
