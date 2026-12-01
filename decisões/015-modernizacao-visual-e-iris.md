# 015 — Modernização visual do HPVISION e da Íris

**Data:** 2026-10-26 · **Situação:** implementada no fonte e publicada; revisão visual interna pelo usuário pendente

## Decisão

1. O HPVISION passa a usar uma linguagem clínica e editorial: superfícies neutras, tinta azul-marinho, acento azul da marca e componentes planos com hierarquia consistente.
2. Brilhos, gradientes, desfoques decorativos, sombras pesadas e ornamentos de centelha deixam a interface com aparência genérica e devem sair de navegação, controles e Assistente.
3. A Íris pertence à mesma identidade visual do HPVISION. O símbolo da marca representa a Íris; conteúdo e sugestões falam dos dados e das análises que o produto oferece, sem alegações de treinamento ou cobertura não comprovadas.
4. Cores com significado em gráficos, mapas, risco e status não são alteradas por uma revisão cosmética.
5. O escopo é somente o app interno. Por orientação do usuário, a landing pública permanece com os arquivos do release anterior, guardados em `frontend/landing/dist-base-2026-10-26`.

## Plano e progresso

Etapas e critérios estão em [`docs/modernizacao-visual-2026-10-26.md`](modernizacao-visual-2026-10-26.md).

O app passou em checagem de tipos e build; a imagem Docker compila o app interno e preserva a landing do release anterior. Landing, login, Termos, Privacidade e saúde da API responderam HTTP 200. A landing abre sem login; telas internas exigem sessão autenticada.
