# Decisões

Cada arquivo responde a uma pergunta: **o que foi decidido, por quê, e o que
isso obriga a fazer**. O trabalho em andamento — o que fazer, em que ordem, e
quando cada etapa está pronta — mora em [`PLANO.md`](PLANO.md).

As decisões 000 a 011 (reconstrução da API e do backend) estão resumidas em
[`docs/ESTADO.md`](ESTADO.md); os arquivos completos ficaram em
`PROJETOS/HPVISION-arquivo/reconstrucao/decisões/`.

## Índice

| # | Decisão | Situação |
|---|---|---|
| 012 | [Reconstruir o código-fonte do frontend](012-reconstruir-o-fonte-do-frontend.md) | aceita; visual e critério de tela pronta substituídos por 013 |
| 013 | [Telas internas no estilo CREMAC, Assistente no estilo Kchat](013-redesenho-cremac-kchat.md) | aceita; verde revisto no mesmo dia |
| 014 | [A Íris responde pela API do Claude; o opencode sai](014-iris-pela-api-do-claude.md) | aceita; o motor hoje é a NVIDIA (15/11) |
| 015 | [Modernização visual do HPVISION e da Íris](015-modernizacao-visual-e-iris.md) | implementada e publicada |
| 016 | [Publicação grátis: Vercel + Neon + Hugging Face](016-publicacao-gratis-vercel-neon-hugging-face.md) | aceita (a API mudou na 017) |
| 017 | [API de dados na AWS, em vez do Hugging Face](017-api-na-aws-em-vez-do-hugging-face.md) | aceita (a AWS não deu certo, 16/11) |
| 018 | [Encolher o banco: trocar `doses_doenca_ano` por resumos](018-encolher-o-banco-sem-a-tabela-de-doses-por-doenca.md) | aceita |
| 019 | [Na Vercel, os arquivos estáticos saem da função](019-estaticos-na-vercel-saem-da-funcao.md) | aceita |
| 020 | [Só aplicação web: o app Android sai](020-so-aplicacao-web.md) | aceita |
| 021 | [Passeio guiado pela Nira](021-passeio-da-nira.md) | aceita |
| 022 | [Repositório público com DOI (Zenodo)](022-repositorio-publico-com-doi.md) | aceita |

## Como escrever uma decisão nova

- Arquivo `NNN-titulo-curto.md`, numeração seguindo a última, nunca reaproveitada.
- Seções: **Contexto**, **Decisão**, **Consequências** e, quando houver,
  **Alternativas descartadas**.
- Decisão mudou? A antiga ganha a situação `substituída por NNN`, e a nova
  explica o que mudou.
- Situações: `proposta`, `aceita`, `substituída por NNN`, `abandonada`.
- Toda decisão nova entra no índice no momento em que é escrita.
