# 012 — Reconstruir o código-fonte do frontend

**Data:** 2026-09-29 · **Situação:** aceita; o visual (item 1) e o critério de tela pronta (item 5) foram substituídos pela [013](013-redesenho-cremac-kchat.md) em 2026-10-22

## Contexto

O site roda da versão compilada (`frontend/dist`). O código-fonte das telas se
perdeu: em `frontend/src` sobraram 57 arquivos — roteador, serviços, filtros,
tipos, hooks, utilitários e estilos —, e faltam todos os componentes
(`components/`), todas as telas (`features/`), os guardas e páginas de sistema
(`app/guards`, `app/pages`) e os dados de demonstração (`mocks/`). O `dist` não
tem mapas de fonte (`.map`), então não há recuperação automática.

Enquanto for assim, `npm run build` não funciona, e toda mudança de tela é
feita editando JavaScript compilado. O projeto vai continuar em
desenvolvimento, e isso deixou de ser aceitável.

## Decisão

Reconstruir `frontend/src` até que `npm run build` gere o site inteiro, e então
passar a servir o site gerado a partir do fonte.

1. **Fidelidade antes de melhoria.** A reconstrução reproduz o site como ele
   está hoje — textos, comportamento, visual, chamadas à API —, incluindo os
   ajustes já feitos no `dist` (Mapa, menu, aviso de recorte, gráfico por
   território). Ideias de melhoria vão para uma lista à parte e só entram
   depois da troca.
2. **O que serve de gabarito**, nesta ordem:
   - o próprio `dist`: cada tela tem um arquivo com o nome dela
     (`DashboardPage-….js`), com os textos, as classes de estilo e a lógica;
   - o que sobreviveu em `src` (tipos, serviços, filtros): define os formatos e
     as chamadas, e não é reescrito;
   - `frontend/README.md`, `DESIGN.md` e `PRODUCT.md`, que descrevem as regras
     visuais e de comportamento;
   - prints de todas as telas do site atual, tirados antes de começar.
3. **O site atual continua no ar até o fim.** A :3001 segue servindo o `dist`.
   A reconstrução roda em paralelo no Vite (:5190, perfil `dev` do compose),
   ligada à mesma API e ao mesmo backend. A troca acontece uma vez só, quando
   todas as telas passarem.
4. **Ordem:** fundação (componentes básicos, layout, guardas) → componentes
   compartilhados (gráficos, cartões, tabelas, mapa) → telas, das mais usadas
   para as menos usadas → troca.
5. **Tela pronta** é: igual à original em print (computador e celular, tema
   claro e escuro), mesmas chamadas à API, nenhum erro no console, e
   `npm run typecheck` e `npm test` passando.
6. **Mesmas versões de bibliotecas** do `package-lock.json`, para o visual não
   mudar por atualização (Tailwind, Radix, Recharts, Leaflet).
7. **Dados de demonstração (MSW):** não são reconstruídos. O site usa a API
   real; os testes usam dados montados no próprio teste.

## Consequências

- Até a troca, mudanças visuais no site ficam congeladas — cada uma teria de
  ser feita duas vezes (no `dist` e no fonte novo).
- `frontend/reconstrucao/MapPage.jsx` vira o ponto de partida da tela do Mapa,
  convertido para TypeScript e para os componentes novos.
- Na troca, o `Dockerfile` do backend volta a compilar o frontend; o `dist`
  atual é guardado em `HPVISION-arquivo/`.
- `README.md` e `docs/ESTADO.md` deixam de dizer "não rodar `npm run build`".

## Alternativas descartadas

- **Continuar editando o `dist`.** Funciona para ajustes pequenos, mas não
  permite tela nova, não tem testes e cada edição é arriscada.
- **Refazer o frontend do zero, com visual novo.** Perde o trabalho de design
  já feito e aprovado, e mistura duas mudanças grandes ao mesmo tempo.
- **Trocar tela por tela no ar**, servindo parte do fonte novo e parte do
  `dist`. Os dois lados não compartilham componentes nem estado; o Mapa já
  mostrou que funciona para uma tela, mas para trinta vira uma costura frágil.
