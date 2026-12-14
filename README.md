# Xadrez do Reino

Xadrez medieval no navegador: peças que marcham até o tabuleiro, ciclo de manhã, tarde, fim de tarde e noite, velas acesas, céu fechado e olhos flamejantes no xeque, música e efeitos sonoros. Joga-se contra a CPU, a dois na mesma tela ou online.

## Como rodar

**Só no seu computador (CPU ou mesma tela):** abra `index.html` no navegador.

**Com o modo online:** instale o [Node.js](https://nodejs.org) (versão 18 ou mais nova) e rode na pasta do projeto:

```
npm start
```

Depois abra <http://localhost:3000>. No Windows, dois cliques em `iniciar.bat` fazem o mesmo; no Linux ou Mac, `./iniciar.sh`.

Para jogar online, um jogador cria a sala e o outro digita o código. Na mesma rede Wi-Fi, a outra pessoa abre `http://IP-DO-SEU-COMPUTADOR:3000`. Pela internet, publique o projeto em uma hospedagem que rode Node.js, com o comando de início `npm start`.

## Como colocar no GitHub

1. Em <https://github.com/new>, crie um repositório (por exemplo, `xadrez-do-reino`).
2. Descompacte o zip. Na página do repositório vazio, clique em **uploading an existing file**.
3. Arraste **o conteúdo** da pasta `xadrez-do-reino` (não a pasta em si), para o `index.html` ficar na raiz. Clique em **Commit changes**.

Os arquivos que começam com ponto, como `.gitignore`, podem ficar ocultos no seu sistema. O jogo funciona sem ele.

### Jogar pelo link do GitHub (GitHub Pages)

No repositório: **Settings → Pages → Deploy from a branch → main → / (root) → Save**. Em alguns minutos o jogo abre em `https://SEU-USUARIO.github.io/xadrez-do-reino/`.

O GitHub Pages só serve arquivos: lá funcionam a CPU e a mesma tela. O modo online precisa do servidor (`npm start`) em uma hospedagem com Node.js.

## Organização

```
index.html          a página do jogo
css/                aparência e a fonte MedievalSharp
js/assets.js        lista das imagens e posição dos olhos
js/engine.js        regras do xadrez e a CPU
js/scene.js         cenário, luz, clima e animação das peças
js/audio.js         música e efeitos (gerados pelo próprio navegador)
js/game.js          partida, menus, tabuleiro menor e modo online
server/server.js    hospeda o jogo e confere os lances das partidas online
tests/              testes das regras (npm test)
assets/             imagens e licença da fonte
```

As partidas online ficam na memória do servidor e se perdem quando ele reinicia.

## Créditos

Fonte [MedievalSharp](https://fonts.google.com/specimen/MedievalSharp), de Wojciech Kalinowski, sob a licença SIL Open Font License (`assets/fonts/OFL.txt`).

Este repositório ainda não tem uma licença própria. Sem ela, outras pessoas podem ver o código, mas não ganham permissão para reutilizá-lo.

## Personagens e efeitos extras

- **Ceifador**: aparece voando, com fumaça negra e raios roxos, sempre que uma peça é capturada.
- **Anjo**: aparece com luz branca e coro suave somente ao usar "Desfazer lance".
- **Festa**: ao fim da partida, aldeões e músicos comemoram ao lado do vencedor; os de costas aparecem nas janelas. A música festiva toca até começar outra partida.
- Imagens em `assets/img/extras/` (substitua mantendo o nome) e registradas em `js/assets.js`.
