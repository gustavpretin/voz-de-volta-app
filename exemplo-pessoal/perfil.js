/* Voz de Volta — modelo de perfil pessoal.

   Para usar: copie esta pasta inteira com o nome "pessoal" (ao lado do index.html) e
   edite este arquivo no Bloco de Notas. A pasta pessoal/ fica só no computador da
   pessoa: não vai para o repositório.

   Tudo aqui é opcional. O que faltar usa o padrão geral do app, e quem cuida ainda pode
   mudar quase tudo depois, em Ajustes. Explicação completa em LEIA.md, nesta pasta. */
window.MV_PERFIL = {
  // Só para lembrar de quem é este perfil.
  nome: 'Nome da pessoa',

  // Ajustes que já vêm escolhidos.
  config: {
    // Voz da pessoa no ElevenLabs. O ID está em elevenlabs.io → Voices → a voz → "ID".
    // Deixe vazio para escolher a voz na lista, em Ajustes, depois de colar a chave.
    vozId: '',
    vozNome: '',

    // O que o botão Chamar diz.
    fraseChamar: 'Vem cá, por favor!',

    // Como escolher um botão:
    //   'fixacao' = o app escolhe quando o cursor fica parado no botão (olhar, mouse de cabeça);
    //   'clique'  = só o clique escolhe (quando o Gaze Point, o Colibri ou outro programa
    //               já clica sozinho; evita escolher duas vezes).
    modoSelecao: 'fixacao',

    // Tempo, em milissegundos, parado no botão até escolher (1000 = 1 segundo).
    tempoFixacao: 1000
  },

  // Palavras da vida da pessoa, para aparecerem cedo nas sugestões: nomes da família,
  // dos bichos, lugares, comidas, apelidos. Separe por espaço; nome próprio com maiúscula.
  palavras: 'Maria José Rex Recife'

  // Frases rápidas próprias. Sem este bloco, vale a lista geral (js/frases.js).
  // Para usar, tire os /* */ em volta e ponha uma vírgula depois da linha "palavras".
  // Até 10 categorias; as 15 primeiras frases de cada uma formam a primeira tela.
  // "versao": aumente o número quando mudar esta lista, para ela entrar no lugar da antiga
  // (só onde ninguém editou as frases em Ajustes).
  /*
  frases: {
    versao: 1,
    categorias: [
      { id: 'rapidas', nome: 'Rápidas', frases: ['Sim', 'Não', 'Tá bom', 'Não sei', 'Espera um pouco'] },
      { id: 'familia', nome: 'Família', frases: ['Chama a Maria', 'Quero falar com o José', 'Rex, vem cá'] }
    ]
  }
  */
};
