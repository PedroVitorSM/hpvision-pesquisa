# Plano UI → UX → Usabilidade — HPVISION

Pedido de 2026-10-21: refazer a landing com base no template Aura "Void 03 /
Modular" (cores e imagens do HPVISION, cantos arredondados no lugar das caixas
quadradas) e levar o mesmo cuidado ao sistema inteiro, em três estágios.

Legenda: `[x]` feito · `[ ]` a fazer · `[!]` precisa de decisão ou dado seu

## A trava de tudo que é interno

As 27 telas do app só existem compiladas (`frontend/dist`); o fonte delas se
perdeu (`decisões/012`). Todo ajuste interno abaixo tem dois caminhos:

1. **Editar o `dist`** (JS minificado), com backup em `HPVISION-arquivo/origem/`
   e registro em `docs/ESTADO.md`. Rápido para ajustes pontuais, arriscado para
   mudança grande.
2. **Reconstruir o fonte** (`decisões/PLANO.md`, ~15 sessões) e fazer os ajustes
   já no código novo.

`[!]` Escolha um dos dois antes dos itens marcados "app".

## Estágio 1 — UI

- [x] **Landing refeita** no layout do Void 03 (2026-10-21), em `frontend/landing`:
  - trilho lateral e barra com progresso;
  - hero com o par cheio/contorno e o recorte da foto sobre campo de cor;
  - esteira horizontal de 4 quadros de campo;
  - painel territorial com o mapa interativo;
  - 5 compromissos em módulos, índice das 6 leituras com procedência;
  - final com o capsídeo e o CTA circular.

  Cores da marca (marinho, névoa, creme, sólido; o vermelho/lima/azul do
  template saíram). Tudo arredondado: pílula nos controles, 1rem nas células,
  1.75rem nos painéis. Versão anterior: só a compilada, em `backups/landing-2026-10-21/dist-anterior` (dá para ver com `npx vite preview --outDir` apontando para ela; o fonte antigo não foi guardado e o projeto não é git, então não há volta em produção sem reescrever).
- [ ] app — **Página 404 sem o layout**: abre em tela vazia, sem menu lateral.
  Deve usar o shell do app, com busca e link para o painel.
- [ ] app — **Login e Criar conta**: aproximar do visual da landing nova (rótulos
  mono, título cheio/contorno). A citação do lado da foto ("Bem-vindo ao centro
  de inteligência…") sai cortada em 800px.
- [ ] app — Conferir cantos e bordas em todas as telas contra os 148 prints de
  `frontend/reconstrucao/referencia/`. O design system já é arredondado; nas
  telas vistas hoje (painel, mapa, municípios, assistente, login) não há caixa
  quadrada.

## Estágio 2 — UX

Landing:
- [x] CTAs "Entrar" e "Solicitar acesso" no topo, no hero, em cada linha do
  índice e no final.
- [x] Sem indicador de rolagem (2026-10-21): saíram a linha de progresso do
  topo, o medidor da esteira, a dica "Role para ler" e a barra de rolagem da
  página. No app, a sombra lateral das tabelas também saiu.
- [x] Termos e Privacidade com o visual da landing (2026-10-21). `[!]` O Termos
  ainda diz que os valores de cobertura são "sintéticos" (era verdade numa
  versão antiga; hoje a base é real) e tem "[a preencher]": revisar o texto.
- [x] Telas de acesso e as 27 telas internas no estilo do aura.build
  (2026-10-21), por camada de design (`dist/assets/hpv-redesenho.css`). Muda o
  visual de todas; a estrutura de cada tela só muda com a reconstrução do fonte.
- [x] Tela de abertura na landing (2026-10-21): a marca se monta ponto a
  ponto e o conteúdo entra de desfocado para nítido, como no aura.build.
  Sai quando fontes e foto estão prontas (mín. 600 ms, máx. 3 s; sem JS, 5 s).
- [x] Marca nova (esfera em meio-tom com a lacuna): favicon, trilho, menu do
  celular, rodapé da landing e menu do app.
- [x] app — Filtros abrem em 2025; "Entrar" com sessão vai ao painel;
  Assistente some/avisa enquanto o motor não responde (rota nova no backend).
- [x] Mouse como no template: a figura do hero e cada quadro da esteira
  seguem o ponteiro (deslocamento por camada, inclinação 3D, mola), fora em
  toque e movimento reduzido.
- [x] Foto da menina refeita em alta qualidade, com versão 4096 px para telas
  de alta densidade (`srcset`). `[!]` Para ganhar detalhe de verdade, falta
  ampliar com IA (Higgsfield); o envio foi bloqueado pela permissão do Claude
  Code e precisa da sua liberação.
- [x] Âncoras do menu e link "pular para o conteúdo".
- [x] Celular (390px) sem rolagem lateral. A esteira vira carrossel nativo; com
  movimento reduzido também.
- [x] Teclado: as UFs do mapa e da lista são botões; o seletor do hero é grupo
  de botões com `aria-pressed`.
- [x] Ressalva "intensidade do ano, não cobertura acumulada" em todo número por
  mil. Nenhum número fora do `br-mesh.json`.

App:
- [ ] **"Entrar" com sessão ativa** mostra o formulário de login de novo. Com
  sessão válida, `/login` deve ir direto para o painel.
- [ ] **Assistente desligado mas à mostra.** O botão flutuante aparece em toda
  tela e a tela aceita digitar, para só depois responder 503. Ou o botão some
  até o motor ter credencial, ou o aviso "indisponível" aparece antes de
  digitar.
- [ ] **Filtros abrem em "Todos os anos"**, e `docs/ESTADO.md` manda escolher
  2025 à mão (2026 só tem SP). O padrão deve ser o último ano completo (2025).
- [ ] **Filtros só valem depois de "Aplicar".** Ou aplicam ao mudar, ou o botão
  mostra que há mudança pendente (hoje nada indica).
- [ ] **Primeiro login pede um comando no console** (`localStorage…`) ou um
  código que, sem `RESEND_API_KEY`, só aparece no log. Em ambiente local o
  `hpvision.sh ligar` poderia já liberar o navegador, ou a tela poderia dizer
  onde está o código.

## Estágio 3 — Usabilidade do sistema todo

Depende da trava acima. Ordem sugerida:

1. [ ] Rodar as 27 telas com os quatro papéis (Visualizador, Analista,
   Pesquisador, Administrador). Anotar o que cada um vê e o que quebra ao abrir
   rota proibida.
2. [ ] Celular (390px) e tema escuro em cada tela, com o mesmo roteiro de prints
   da Fase 0 (`frontend/reconstrucao/scripts/prints.mjs`).
3. [ ] Teclado e leitor de tela: menu lateral, filtros, tabelas, mapa (Leaflet),
   gráficos.
4. [ ] Limites dos dados ditos na própria tela, onde a pessoa tropeça neles:
   - Coortes e Predições param em 2022;
   - 2026 só tem SP;
   - `/doses` sem faixa etária;
   - ficha do município sem campanhas nem socioeconômico.
5. [ ] Testes automáticos dos fluxos críticos (login, filtro → painel, mapa →
   ficha, relatório) quando o fonte voltar a compilar.

## O que precisa de você

- [!] Caminho para o app interno: editar o `dist` ou reconstruir o fonte.
- [!] `RESEND_API_KEY` para e-mail de verdade.
- [!] Credencial do provedor do Assistente (`opencode auth`), ou a decisão de
  escondê-lo.
- [!] Dados jurídicos para Termos e Privacidade (razão social, CNPJ, prazo de
  retenção).
- [!] Uma cópia do `data/processed/hpvision.sqlite` (402 MB) fora desta
  máquina. Ele não pode ser regenerado.
