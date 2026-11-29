# Perfil pessoal

O Voz de Volta funciona sem perfil, com frases e palavras gerais. O perfil serve para o app já abrir com o jeito da pessoa: a voz dela, as frases que ela mais usa e as palavras da vida dela.

## Como criar

1. Copie a pasta `exemplo-pessoal` e dê à cópia o nome `pessoal`, na mesma pasta do `index.html`.
2. Abra `pessoal/perfil.js` no Bloco de Notas e preencha o que quiser. Tudo é opcional.
3. Feche o app (Alt+F4) e abra de novo pelo atalho.

A pasta `pessoal/` fica só neste computador. Ela está no `.gitignore` e não vai para o repositório. Faça uma cópia dela em lugar seguro (pendrive, nuvem particular).

## O que dá para colocar em `perfil.js`

| Campo | Para que serve |
|---|---|
| `config.vozId`, `config.vozNome` | A voz da pessoa no ElevenLabs. Com isso, basta colar a chave em Ajustes. |
| `config.fraseChamar` | O que o botão Chamar diz. |
| `config.modoSelecao` | `fixacao` (o app escolhe quando o cursor para no botão) ou `clique` (outro programa já clica). |
| `config.tempoFixacao` | Tempo parado no botão até escolher, em milissegundos. |
| `palavras` | Nomes da família e dos bichos, lugares, comidas e apelidos, para aparecerem cedo nas sugestões. |
| `frases` | Frases rápidas próprias, por categoria (até 10). Entram no lugar da lista geral. |

Qualquer outro ajuste de `js/armazenamento.js` também vale em `config` (menos a chave da API, que se cola em Ajustes e fica só no computador).

## Vocabulário completo da pessoa (opcional, avançado)

Se houver um levantamento das palavras que a pessoa mais usava (por exemplo, transcrições de vídeos e áudios dela), dá para gerar a lista inteira de sugestões na ordem dela:

1. Em `pessoal/material/`, crie um arquivo `vocabulario.md` com uma linha de contagem: `eu:523 que:410 não:388 ...` (palavra:vezes, da mais usada para a menos usada).
2. Opcional: `pessoal/material/ajustes-palavras.txt`, para pôr palavras na frente, tirar palavras e acertar maiúsculas. O próprio script explica as chaves.
3. Rode na pasta do app:
   `powershell -ExecutionPolicy Bypass -File ferramentas\gerar-palavras.ps1`
4. O script grava `pessoal/palavras.js`, que troca a lista geral.

Para as combinações de palavras ("tô com" → fome, sede, dor), copie `js/bigramas.js` para `pessoal/bigramas.js` e edite a cópia.
