# A Cidade Prevista — campanha 1.2

<p align="center">
  <a href="https://gabrielaraujo-eng.github.io/a-cidade-prevista/">
    <img src="./assets/a-cidade-prevista-banner.png" alt="Banner do jogo A Cidade Prevista" width="100%" />
  </a>
</p>
<p align="center"><strong><a href="https://gabrielaraujo-eng.github.io/a-cidade-prevista/">▶ Jogar A Cidade Prevista</a></strong></p>

> **Campanha jogável de dez salas.** Explore uma planta tática em papel, com quatro níveis de dificuldade e uma máquina que tenta antecipar suas escolhas.
![Top Language](https://img.shields.io/github/languages/top/gabrielaraujo-eng/a-cidade-prevista)
![Languages Count](https://img.shields.io/github/languages/count/gabrielaraujo-eng/a-cidade-prevista)
![Code Size](https://img.shields.io/github/languages/code-size/gabrielaraujo-eng/a-cidade-prevista)
![Repository Size](https://img.shields.io/github/repo-size/gabrielaraujo-eng/a-cidade-prevista)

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

O jogo está publicado no [GitHub Pages](https://gabrielaraujo-eng.github.io/a-cidade-prevista/). O site estático inclui metadados Open Graph e Twitter Cards, dados estruturados, favicon, banner social, `robots.txt` e `sitemap.xml`.

## Créditos

Conceito e criação: Gabriel Lúcio de Araújo — [github.com/gabrielaraujo-eng](https://github.com/gabrielaraujo-eng).
