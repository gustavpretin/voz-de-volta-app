/* Voz de Volta — ligação com a ponte do olhar (olhar-ponte.ps1).
   A ponte leva o cursor para onde ela olha e conta aqui como está o rastreador:
     aparelho  "Tracking" quando o rastreador está funcionando
     presenca  "Present" quando ele vê alguém na frente da tela
     olhando   true quando o olhar está na tela neste instante
     cedendo   true quando alguém está usando mouse, teclado ou toque (o olhar espera)
     conduz    true quando a ponte está movendo o cursor
     ponto     onde ela olha agora, já suavizado, em px da tela ({x, y, n, w, h}), ou null
   olhar() converte esse ponto para a posição na página, e o app escolhe a tecla por ele.
   Sem a ponte (só o mouse, por exemplo), estado() devolve null e o app segue
   funcionando apenas pelo cursor. Com uma ponte antiga (sem "ponto"), também. */
window.MV = window.MV || {};

(function () {
  'use strict';

  // Porta da ponte; "?ponte=47831" no endereço da página usa uma ponte de teste.
  const PORTA = parseInt(new URLSearchParams(location.search).get('ponte'), 10) || 47821;
  const ENDERECO = 'http://127.0.0.1:' + PORTA + '/eventos';
  const VALIDADE = 1500;  // ms sem notícia: considera a ponte fora do ar
  const SILENCIO = 5000;  // ms sem notícia com a ligação aberta: refaz a ligação

  let fonte = null;
  let estado = null;
  let recebidoEm = -Infinity;
  let abertaEm = 0;
  let tentarEm = 0;

  function fechar(esperar) {
    if (fonte) fonte.close();
    fonte = null;
    tentarEm = performance.now() + esperar;
  }

  function conectar() {
    if (!('EventSource' in window)) return;
    try {
      fonte = new EventSource(ENDERECO);
    } catch (e) {
      fonte = null;
      tentarEm = performance.now() + 5000;
      return;
    }
    abertaEm = performance.now();
    fonte.onmessage = (ev) => {
      try {
        estado = JSON.parse(ev.data);
        recebidoEm = performance.now();
      } catch (e) { /* mensagem estranha: ignora */ }
    };
    // Fecha e tenta de novo depois, em vez de deixar o navegador insistir sem parar.
    fonte.onerror = () => fechar(3000);
  }

  // Onde a página começa na tela, em px CSS. Vem dos eventos do mouse (a ponte move o
  // cursor, então chegam sempre); antes do primeiro, usa a posição da janela.
  let deslocX = null;
  let deslocY = null;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !e.isTrusted) return;
    deslocX = e.screenX - e.clientX;
    deslocY = e.screenY - e.clientY;
  }, { passive: true, capture: true });

  setInterval(() => {
    const agora = performance.now();
    if (!fonte) {
      if (agora >= tentarEm) conectar();
    } else if (agora - Math.max(recebidoEm, abertaEm) > SILENCIO) {
      fechar(0);
    }
  }, 1000);
  conectar();

  MV.ponte = {
    /* Estado atual do rastreador, ou null se a ponte não está respondendo.
       Com "Mouse de cabeça, mouse ou toque" em Ajustes, o app não olha a ponte: nem espera
       o rastreador de olhos, nem mostra aviso sobre ele. */
    estado() {
      if (MV.config && MV.config.get('entrada') === 'cursor') return null;
      return estado !== null && performance.now() - recebidoEm < VALIDADE ? estado : null;
    },

    /* Onde ela olha, em px da página ({x, y}), ou null (sem ponte, ponte antiga, olhar
       fora da tela ou alguém usando o mouse). Pode passar um pouco da borda da página:
       quem usa deve tratar isso como a beirada. */
    olhar() {
      const e = this.estado();
      const p = e && !e.cedendo ? e.ponto : null;
      if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return null;
      const escala = window.devicePixelRatio || 1;
      const dx = deslocX !== null ? deslocX : window.screenX;
      const dy = deslocY !== null ? deslocY : window.screenY + Math.max(0, window.outerHeight - window.innerHeight);
      return { x: p.x / escala - dx, y: p.y / escala - dy };
    }
  };
})();
