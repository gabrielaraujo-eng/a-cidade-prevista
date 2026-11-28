# A Cidade Prevista — protótipo 1.1

> **Este repositório contém apenas um protótipo jogável, não o jogo completo.**
> No momento, somente as salas 1 (Limiar), 2 (Rota Gravada) e 5 (Sinal Falso) estão implementadas. As outras salas ainda não foram desenvolvidas.

## Testar localmente

O projeto usa módulos JavaScript e Web Worker. Abra a pasta em um terminal e execute:

```bash
python3 -m http.server 8000
```

Depois, acesse `http://localhost:8000`.

## O que este protótipo testa

Um puzzle tático em turnos no qual o jogador tenta escapar de uma máquina que anuncia suas ações e aprende seus hábitos. A previsão exata do próximo movimento fica oculta: a máquina ainda a calcula internamente para aprender, mas a interface não revela a casa prevista. A apresentação visual ainda é provisória e pode mudar.

## Versões

Esta é a versão 1.1 do protótipo. A versão inicial 1.0 está arquivada em [`versoes-antigas/a-cidade-prevista1.0`](versoes-antigas/a-cidade-prevista1.0/). Nesta iteração, a máquina também avalia quantas saídas seguras restam e quão perto o segundo perseguidor pode dar apoio; esses fatores ganham peso conforme a dificuldade aumenta.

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
