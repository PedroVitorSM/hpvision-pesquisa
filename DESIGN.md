---
name: HPVISION
description: Plataforma clínica de leitura territorial da cobertura vacinal contra o HPV.
colors:
  brand-900: "#192535"
  brand-700: "#354d68"
  brand-300: "#a4b2c7"
  background: "#f3f5f8"
  surface: "#ffffff"
  surface-alt: "#f8fafc"
  surface-sunken: "#eef2f6"
  primary: "#24354a"
  primary-hover: "#354d68"
  primary-fg: "#ffffff"
  accent-soft: "#e8eef5"
  fg: "#192535"
  fg-secondary: "#526174"
  fg-muted: "#687587"
  border: "#e0e5ec"
  border-strong: "#adb8c6"
  ring: "#4e6b8f"
  chart-grid: "#e7ecf3"
  chart-axis: "#c3ccd9"
  series-1: "#2a78d6"
  series-2: "#eb6834"
  series-3: "#1baf7a"
  series-4: "#eda100"
  series-5: "#e87ba4"
  series-6: "#008300"
  series-7: "#4a3aa7"
  series-8: "#e34948"
  scale-1: "#9eb7d5"
  scale-2: "#7a99bf"
  scale-3: "#5a79a2"
  scale-4: "#415d82"
  scale-5: "#2b3e58"
  scale-none: "#c9d2de"
  status-good: "#0ca30c"
  status-warning: "#fab219"
  status-serious: "#ec835a"
  status-critical: "#d03b3b"
  status-info: "#526176"
typography:
  display:
    fontFamily: "Manrope Variable, Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Manrope Variable, Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Manrope Variable, Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 650
    lineHeight: 1.28
  body:
    fontFamily: "Manrope Variable, Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.625rem"
  xl: "0.75rem"
  2xl: "0.875rem"
  shell: "1.125rem"
  pill: "9999px"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
  2xl: "3rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-fg}"
    rounded: "{rounded.lg}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.primary-fg}"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.lg}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.xl}"
    padding: "1.25rem"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.lg}"
    padding: "0.5rem 0.75rem"
    height: "2.25rem"
---

# Design System: HPVISION

## Direção

Uma ferramenta clínica e territorial, clara e sóbria. O azul-marinho da marca organiza a
interface; cores mais vivas aparecem apenas quando representam uma série, faixa territorial ou
estado epidemiológico. A interface usa superfícies opacas, bordas finas e espaços regulares para
separar tarefas sem criar camadas decorativas.

A aplicação é responsiva e opera numa única área de rolagem. A mesma hierarquia visual funciona
no tema claro e no escuro. Não há brilho, gradiente de marca ou desfoque em controles e menus.

## Cores

- **Plano:** `--hpv-background` separa a página das superfícies de trabalho.
- **Superfície:** cartões e formulários usam `--hpv-surface`; faixas secundárias usam
  `--hpv-surface-alt` ou `--hpv-surface-sunken`.
- **Marca:** ações usam o azul-marinho `--hpv-primary`; `--hpv-accent-soft` marca seleção e
  realce de navegação.
- **Dados:** as paletas de série e território permanecem reservadas a gráficos e mapas.
- **Estados:** sucesso, atenção, gravidade e falha usam os pares `--hpv-tint-*-bg` e
  `--hpv-tint-*-fg`, junto de ícone e rótulo.
- **Tema escuro:** mantém as mesmas funções e hierarquia, com superfícies em ardósia e ação
  primária clara. Os tokens ficam em `frontend/src/styles/tokens.css`.

**Regra de contraste semântico:** a cor nunca é o único canal para explicar risco, resultado ou
ausência. A interface acompanha tons com rótulo e, quando aplicável, ícone; ausência de dado nunca
é zero.

## Tipografia e ritmo

Manrope é a única família da interface, dos títulos aos dados. Pesos e tamanhos criam a hierarquia;
`tabular-nums` alinha medidas em tabelas e indicadores. O corpo padrão da interface é 14 px, com
texto de apoio sem ficar abaixo de 12 px.

O shell mantém margens laterais de 16–40 px conforme a largura, títulos e ações compartilham o
mesmo alinhamento e os grupos usam passos de 8 px. Em formulários, rótulos ficam próximos aos
campos e campos relacionados permanecem juntos.

## Formas e elevação

- Controles e cartões usam cantos entre 8 e 14 px; pílulas ficam para chips e estados curtos.
- Cartões têm superfície branca ou escura, borda de 1 px e sem sombra em repouso.
- Menus, popovers e diálogos usam fundo opaco, borda visível e sombra curta. Não usam vidro,
  desfoque ou fio decorativo.
- Hover altera cor ou borda. Movimento é breve, discreto e respeita movimento reduzido.

## Componentes

### Ações

O botão primário é azul-marinho sólido, com texto de alto contraste e altura de 40 px. Botões
secundários usam superfície e borda. Ação destrutiva usa o token crítico. Ícones não substituem
rótulos quando o propósito não for óbvio.

### Cartões e indicadores

Cartões têm hierarquia compacta: rótulo, valor, variação ou nota e, se existir uma rota, ação de
detalhe. Não há valores de período anterior ou crescimento que a API não forneça. Destaque visual
fica reservado ao dado ou à ação mais importante da tela.

### Campos e filtros

Campos têm fundo de superfície, borda identificável, cantos de 8–10 px e foco visível. Filtros
globais deixam claro o recorte aplicado e a ação que atualiza a tela.

### Navegação

O menu lateral apresenta os módulos autorizados, item atual com realce tonal e conta no rodapé.
A busca, os filtros, os menus de conta e as notificações mantêm os mesmos tamanhos e superfícies.
No celular, a navegação e os alvos de toque mantêm área suficiente para uso com uma mão.

### Íris

A Íris é uma ferramenta de análise dentro do HPVISION. Usa o símbolo da própria marca e os
componentes compartilhados; a tela prioriza a pergunta, o contexto consultado e a resposta. A
linguagem descreve fontes e limites dos dados sem sugerir treinamento, certeza ou capacidades que
o sistema não oferece.

### Visualizações

Gráficos declaram unidade, período, fonte e legenda. Observado e previsto permanecem visualmente
distintos. A paleta categórica tem oito posições fixas e não cicla; faixas territoriais são
exclusivas do mapa.

## Regras de implementação

- Consumir cores de `frontend/src/styles/tokens.css`, sem hex em componentes.
- Não usar cores de série ou de mapa fora de visualizações.
- Não combinar borda forte com sombra ampla no mesmo cartão.
- Não animar propriedades de layout; respeitar `prefers-reduced-motion`.
- Preservar textos, permissões, chamadas à API e estados de dados ao redesenhar uma tela.
