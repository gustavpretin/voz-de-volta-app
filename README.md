<picture>
  <source media="(prefers-color-scheme: dark)" srcset="marca/voz-de-volta-horizontal-negativo.svg">
  <img src="marca/voz-de-volta-horizontal.svg" alt="Voz de Volta" width="320">
</picture>

# Voz de Volta

**Fale de novo com a sua própria voz.** Um projeto da Zeliane.

Voz de Volta é um app gratuito de comunicação alternativa (CAA) para Windows, feito para quem perdeu a fala por ELA, AVC, doenças neurológicas ou outras condições. A pessoa escreve ou escolhe frases prontas, e o app fala **com a voz dela**: um clone da voz feito no ElevenLabs a partir de vídeos e áudios antigos.

Nasceu dentro de casa, para uma pessoa só, e foi organizado para que outras famílias possam usar.

## O que ele faz

- **Teclado grande** com sugestões de palavras (não precisa de acento: "nao" sugere "não") e da próxima palavra. O app aprende as palavras e combinações que a pessoa usa.
- **Frases rápidas** em até 10 categorias, editáveis por quem cuida.
- **Já falei:** as últimas frases, para repetir na hora.
- **Chamar:** um alarme e uma frase para chamar alguém, que funciona mesmo com o olhar pausado.
- **Funciona sem internet** para o que já foi falado: cada frase gerada na voz da pessoa fica guardada no computador. Sem internet e sem áudio guardado, usa a voz do Windows.
- **Pausar olhar**, para descansar os olhos ou ler sem escolher nada.

## Formas de usar

O app escolhe um botão quando o cursor fica parado nele por um tempo (ajustável). Por isso funciona com qualquer coisa que mova o cursor:

| Forma de acesso | Como fica |
|---|---|
| **Rastreador de olhos Tobii Eye Tracker 5** | O atalho já liga a *ponte do olhar*, que lê o olhar no programa da Tobii (Tobii Experience), manda o ponto do olhar direto para o app e também move o cursor. Não precisa de outro programa. O app escolhe a tecla pelo ponto do olhar, conta o olhar um pouco além da borda como a tecla da borda, e não escolhe nada quando a pessoa olha para fora da tela. |
| **Tobii Dynavox Gaze Point** | Também funciona. Fica como reserva, se a ponte do olhar não abrir. |
| **Mouse de cabeça** (Colibri, Camera Mouse, Enable Viacam e outros) | Em Ajustes → Olhar, escolha "Mouse de cabeça". Se o programa já clica sozinho quando o cursor para, escolha também "Clique" em "Como selecionar". |
| **Mouse, touchpad, tela de toque, joystick adaptado** | Funcionam direto, por clique ou parando o cursor no botão. |
| **Teclado físico** (quem cuida) | Digitar escreve, Enter fala e Backspace apaga. |

Ainda não tem: varredura com acionador (para quem só consegue apertar um botão ou piscar). Está nos planos.

## A voz

A voz vem do [ElevenLabs](https://elevenlabs.io). Cada família usa a própria conta:

1. Faça o clone da voz da pessoa no ElevenLabs. O clone profissional, com uns 30 minutos ou mais de áudio limpo, fica mais parecido. Vídeos antigos servem.
2. Crie uma chave de API em elevenlabs.io → Developers → API Keys. O mais simples é desligar *Restrict key*. Se deixar restrita, libere pelo menos *Text to Speech* e, de preferência, *Voices (Read)* e *User (Read)*.
3. No app, em **Ajustes**, cole a chave e escolha a voz na lista.

**Programa para quem perdeu a fala:** o ElevenLabs tem o [Impact Program](https://elevenlabs.io/pt/blog/expanding-access-patients-and-clinicians-can-now-apply-directly-on-the-elevenlabs-website), que dá o plano Pro de graça para clonar a voz de quem perdeu ou vai perder a fala de forma permanente, como na ELA. O pedido é feito no site do ElevenLabs: foto do perfil, *Apply for Impact Program*. No Brasil, quem tem ELA escolhe a [ABrELA](https://elevenlabs.io/pt/blog/eliane-and-alberto-the-1-million-voices-initiative-expands-to-brazil); se o diagnóstico não estiver na lista, a 11 Labs UCL. Confira as condições no site do ElevenLabs antes de pagar um plano.

Cada frase nova gasta créditos do ElevenLabs (por caractere). Repetir uma frase já falada não gasta nada.

## Do que precisa

| O quê | Para quê | Obrigatório? |
|---|---|---|
| Windows 10 ou 11 | O app e os scripts de abertura | Sim |
| Microsoft Edge (já vem no Windows) | Abre o app em tela cheia, com um perfil só dele | Sim |
| Conta e chave do ElevenLabs | A voz da pessoa | Para a voz dela. Sem isso, fala com a voz do Windows |
| Internet | Gerar frases novas na voz dela | Só para frases novas |
| Tobii Eye Tracker 5 + Tobii Experience | Comunicação pelo olhar | Só para quem usa o olhar |
| Programa de mouse de cabeça | Comunicação pelo movimento da cabeça | Só para quem usa |

Não precisa instalar Node, Python nem nada além disso: o app é HTML e JavaScript puros, e os scripts são PowerShell, que já vem no Windows.

## Instalar

1. Baixe o **[VozDeVolta-Instalador.exe](../../releases/latest)** e abra. Ele instala só para o seu usuário, sem pedir senha de administrador, e cria os atalhos.
2. Na primeira vez, o Windows mostra o aviso "O Windows protegeu o computador", porque o app ainda não tem assinatura digital. Clique em *Mais informações* e depois em *Executar assim mesmo*.
3. O app abre no fim da instalação. Depois, abra pelo atalho **Voz de Volta**. Em **Ajustes** (canto da barra lateral), cole a chave do ElevenLabs e escolha a voz.
4. Em **Ajustes → Olhar**, escolha como a pessoa aponta e ajuste o tempo parado no botão (comece com 1 segundo).
5. Em **Ajustes → Frases rápidas**, use *Preparar áudios desta categoria* para as frases tocarem na hora e sem internet.

Para fechar: `Alt+F4`, ou Ajustes → *Fechar o Voz de Volta*. Para atualizar, instale a versão nova por cima: os ajustes, as frases e os áudios continuam.

**Sem o instalador:** baixe esta pasta (botão *Code → Download ZIP*), descompacte num lugar fixo e rode `criar-atalho.ps1` com o botão direito → *Executar com o PowerShell*. Para pôr o atalho também na Área de Trabalho: `powershell -ExecutionPolicy Bypass -File criar-atalho.ps1 -AreaDeTrabalho`.

## Perfil pessoal

O app abre com frases e palavras gerais. Para ele já abrir com o jeito da pessoa (a voz, as frases dela, os nomes da família e dos bichos), crie um perfil: copie a pasta `exemplo-pessoal` com o nome `pessoal` e siga o [`exemplo-pessoal/LEIA.md`](exemplo-pessoal/LEIA.md).

A pasta `pessoal/` nunca vai para o repositório.

## Privacidade

- A chave do ElevenLabs, os ajustes, as frases, o histórico e os áudios ficam **só no computador**, no perfil do app em `%LOCALAPPDATA%\VozDeVolta`.
- O texto de cada frase nova vai para o ElevenLabs para virar áudio. Nada mais sai do computador.
- O olhar é lido na hora e não é gravado. A licença do Eye Tracker 5 só permite uso interativo: o app não guarda nem envia dados do olhar, e não traz arquivos da Tobii (usa os do Tobii Experience instalado em cada computador).

## Problemas comuns

- **O olhar não mexe o cursor:** veja o ponto colorido na barra lateral (verde = olhar ligado, amarelo = não vê os olhos, vermelho = rastreador desconectado). Feche (Alt+F4) e abra de novo pelo atalho. Para ver tudo de uma vez, com o app aberto:
  `powershell -ExecutionPolicy Bypass -File abrir-voz-de-volta.ps1 -Verificar`
- **As luzes do Eye Tracker 5 apagaram:** tire o cabo USB, espere 10 segundos e ligue de novo. Costuma acontecer depois que o notebook suspende.
- **O notebook suspende e o rastreador cai:** o app mantém a tela acesa enquanto está aberto. Mesmo assim, deixe a suspensão do Windows em *Nunca* quando estiver na tomada (Configurações → Sistema → Energia).
- **Mira longe de onde a pessoa olha:** a calibração do Tobii Experience é por pessoa. Crie um perfil para ela e calibre na posição em que ela vai usar.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html`, `css/estilo.css` | A tela do app |
| `js/olhar.js` | Escolha por tempo parado no botão (olhar ou cursor) e por clique |
| `js/bordas.js` | Marca as teclas que encostam na borda da tela |
| `js/ponte.js` | Recebe da ponte do olhar o estado do rastreador e o ponto do olhar |
| `js/voz.js` | Voz do ElevenLabs, áudios guardados e voz reserva do Windows |
| `js/previsao.js`, `js/palavras.js`, `js/bigramas.js` | Sugestões de palavras: lista geral e combinações |
| `js/teclado.js` | Mensagem e teclado |
| `js/frases.js` | Frases rápidas, histórico e telas da barra lateral |
| `js/configuracoes.js`, `js/app.js`, `js/armazenamento.js` | Ajustes, ligação das partes e o que fica guardado |
| `abrir-voz-de-volta.ps1` | O que o atalho roda: abre o app e liga a ponte do olhar |
| `olhar-ponte.ps1` | Ponte do olhar: lê o olhar no programa da Tobii, manda o ponto para o app e move o cursor |
| `criar-atalho.ps1` | Cria o atalho |
| `exemplo-pessoal/` | Modelo de perfil pessoal |
| `ferramentas/` | Gerador de vocabulário pessoal e lista de palavras gerais |

## Licença

[MIT](LICENSE): pode usar, copiar, mudar e distribuir, de graça.
