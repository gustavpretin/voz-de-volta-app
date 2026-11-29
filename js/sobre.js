/* Voz de Volta — tela "Sobre" (dentro de Ajustes). É aqui que se troca a versão, o site e o Pix.
   A doação aparece só aqui e na página do projeto, nunca na tela de falar. */
window.MV = window.MV || {};

// O instalador lê a versão desta linha (não mude o formato dela).
MV.VERSAO = '1.0.0';

MV.SOBRE = {
  // Endereço do site do projeto. Vazio mostra "em breve".
  site: '',
  // Razão social da Zeliane, como aparece no Pix e na licença. Vazio mostra só "Zeliane".
  titular: '',
  pix: {
    // Código "Pix copia e cola" (sem valor), gerado no app do banco junto com o QR Code.
    copiaECola: '',
    // Imagem do QR Code sem valor, gerada no app do banco. Ex.: 'marca/pix-qr.png'.
    qr: ''
  }
};

(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const s = MV.SOBRE;

  $('#sobreVersao').textContent = MV.VERSAO;
  $('#sobreTitular').textContent = s.titular || 'Zeliane';

  if (s.site) {
    const link = $('#sobreSite');
    link.href = s.site;
    link.textContent = s.site.replace(/^https?:\/\//, '').replace(/\/$/, '');
    $('#sobreSiteFalta').classList.add('oculto');
  }

  // Sem o código do Pix, fica um espaço pequeno ("Pix em breve") em vez de um Pix pela metade.
  if (s.pix.copiaECola) {
    $('#sobrePixFalta').classList.add('oculto');
    $('#sobrePix').classList.remove('oculto');
    $('#sobrePixTitular').textContent = s.titular || 'Zeliane';
    $('#sobrePixCodigo').value = s.pix.copiaECola;
    const qr = $('#sobrePixQr');
    if (s.pix.qr) qr.src = s.pix.qr; else qr.classList.add('oculto');
  }

  $('#btnCopiarPix').addEventListener('click', () => {
    const campo = $('#sobrePixCodigo');
    const pronto = () => { $('#infoPix').textContent = 'Código copiado. Cole no app do banco, em Pix copia e cola.'; };
    // Se o navegador não deixar copiar, o código fica selecionado para a pessoa copiar na mão.
    const antigo = () => {
      campo.select();
      if (document.execCommand('copy')) pronto();
      else $('#infoPix').textContent = 'Não consegui copiar sozinho. O código está selecionado: aperte Ctrl+C.';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(pronto, antigo);
    else antigo();
  });
})();
