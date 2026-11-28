# A Cidade Prevista — campanha 1.2

> **Campanha jogável de dez salas.** As dez salas da planta estão implementadas; a apresentação visual continua deliberadamente próxima do protótipo.

## Testar localmente

O projeto usa módulos JavaScript e Web Worker. Abra a pasta em um terminal e execute:

```bash
python3 -m http.server 8000
```

Depois, acesse `http://localhost:8000`.

## O que o jogo oferece

Um puzzle tático em turnos no qual o jogador tenta escapar de uma máquina que anuncia suas ações e aprende seus hábitos. A previsão exata do próximo movimento fica oculta. Ao longo das salas entram eclusas, sentinelas e feixes, sensores, objetivos múltiplos, iscas e quadras empurráveis; cada mecânica usa as mesmas regras no jogo, na busca da máquina e no verificador.

## Versões

Esta é a versão 1.2. A versão inicial 1.0 está arquivada em [`versoes-antigas/a-cidade-prevista1.0`](versoes-antigas/a-cidade-prevista1.0/); a 1.1 permanece no histórico do Git. Os quatro níveis e seus orçamentos de busca não foram aumentados nesta atualização.

## Testes automatizados

Com Node.js 20 ou mais recente:

```bash
npm test
npm run verify
```

`npm test` verifica regras, motor e salas; `npm run verify` confere as soluções previstas.

## GitHub Pages

Este repositório está preparado para hospedagem estática, com `index.html` na raiz e `.nojekyll`. O GitHub Pages **ainda não foi ativado**. A publicação depende de autorização e configuração manual do proprietário em **Settings → Pages**.

## Créditos

Conceito e criação: Gabriel Lúcio de Araújo — [github.com/gabrielaraujo-eng](https://github.com/gabrielaraujo-eng).
