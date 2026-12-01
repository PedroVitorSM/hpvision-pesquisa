# HPVISION — Frontend

Plataforma de inteligência epidemiológica aplicada à cobertura vacinal contra o HPV.

**Todas as telas do item 83 têm conteúdo.** Dashboard, Mapa Epidemiológico, Cobertura Vacinal,
Municípios (lista e detalhe), Comparações, Predições, Análise de Risco, Assistente, Alertas,
Campanhas, Relatórios, Fontes de Dados, Qualidade dos Dados, Modelo Preditivo, Experimentos,
Usuários, Auditoria, Sistema, Perfil e Configurações — cada uma com dados, estados de carga,
erro e vazio.

## Como rodar

```bash
npm install
npm run dev
```

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build de produção |
| `npm run preview` | Serve o build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | oxlint |
| `npm run test` | Vitest |
| `npm run format` | Prettier |
| `npm run logos` | Regera favicons e logos a partir de `geometry.json` |

## Acessos de demonstração

Senha para todos: `hpvision`

| E-mail | Papel / situação |
|---|---|
| `pesquisa@hpvision.local` | Pesquisador |
| `admin@hpvision.local` | Administrador |
| `consulta@hpvision.local` | Visualizador |
| `bloqueado@hpvision.local` | Acesso bloqueado |
| `indisponivel@hpvision.local` | Serviço indisponível |

O menu do usuário tem um seletor **"Visualizar como"** que troca o papel em tempo real, para
conferir o que cada perfil enxerga sem manter quatro contas.

## Dados

**Não há backend.** As chamadas de `/api` são atendidas pelo [MSW](https://mswjs.io) a partir
de `src/mocks/`. A camada de dados (`src/services/` + TanStack Query) é escrita como se a API
existisse; trocar para o backend real é configuração, não refatoração:

```bash
# .env.local
VITE_ENABLE_MOCKS=false
VITE_API_URL=https://api.exemplo/v1
```

### O que é real e o que é sintético

| Real | Sintético (demonstração) |
|---|---|
| Códigos IBGE, nomes de municípios, UF e região | Cobertura, predição, tendência, risco |
| Malha territorial de SP e dos estados (IBGE) | População-alvo, demografia, socioeconômicos |
| | Alertas, campanhas, conversas do Assistente |

Enquanto os mocks estiverem ligados, a interface exibe o selo **"Dados de demonstração"** ao
pé de todo gráfico e mapa. Os valores sintéticos são derivados do código IBGE por uma função
determinística, então não mudam entre recarregamentos.

⚠️ As **métricas do modelo preditivo** ficam deliberadamente vazias, mesmo no mock: elas
dependem de definição da equipe científica, e preenchê-las seria inventar desempenho.

### Cenários de teste

Qualquer rota aceita `?cenario=` para exercitar os estados de verdade:

```
/municipios?cenario=erro     → 500, cai no ErrorState
/municipios?cenario=vazio    → resposta vazia, cai no EmptyState
/dashboard?cenario=lento     → 3 s de latência, mostra os skeletons
```

## Estrutura

```
src/
├── app/           router, providers, guardas, contexto de página
├── components/
│   ├── ui/        Design System (shadcn/ui + Radix, retematizado)
│   ├── layout/    AppShell: sidebar, header, filtros, paleta de comandos
│   ├── charts/    ChartFrame + gráficos (Recharts)
│   ├── maps/      coroplético e legenda (Leaflet)
│   ├── data/      componentes científicos (MetricCard, RiskBadge, …)
│   ├── forms/     controles compostos
│   └── ai/        botão "Analisar com IA" e drawer do Assistente
├── features/      uma pasta por domínio (pages, components, hooks)
├── services/      cliente HTTP e serviços por domínio
├── mocks/         handlers e fixtures do MSW
├── stores/        Zustand (tema, sessão, filtros, UI, assistente)
├── constants/     navegação, permissões, escalas, glossário, cores
├── types/         tipos de domínio e de autenticação
└── styles/        tokens.css e globals.css
```

## Decisões que valem conhecer antes de mexer

**Ausência de dado nunca vira zero.** Toda medida opcional é `number | null`; os utilitários de
`utils/format.ts` traduzem `null` em "Dados insuficientes". `0` só aparece quando zero é o dado.

**Previsão nunca se mistura com observado.** Mesma cor (é a mesma entidade), traço tracejado e
selo `PREVISÃO`. A legenda de observado/previsto é fixa e não removível.

**Cor nunca é o único canal.** Risco, severidade e status carregam sempre ícone + rótulo. A
paleta de gráficos foi validada nos dois temas contra as superfícies reais da aplicação
(separação sob protanopia/deuteranopia, banda de luminosidade, piso de croma e contraste); a
rampa do mapa passa monotonicidade e contraste de ponta clara.

**Nenhum componente escreve hex.** Tudo vem de `styles/tokens.css`. O tema escuro redefine
apenas os tokens — nenhuma cor tem sua única definição lá dentro.

**`ChartFrame` exige os metadados.** Título, descrição, unidade, fonte, período, legenda e
descrição textual são props obrigatórias: esquecer qualquer uma é erro de compilação, não um
detalhe que escapa na revisão.

**Permissões são derivadas do papel**, nunca guardadas no estado nem persistidas. Item sem
permissão não é renderizado na sidebar *e* a rota direta cai no 403.

**Os filtros globais são a chave de cache.** Dashboard, mapa, cobertura e risco compartilham
`filterStore`; aplicar um filtro refaz o fetch de todas as telas que o usam, sem código de
sincronização. O rascunho só vira consulta ao clicar em **Aplicar**.

## Marca, favicon e título da aba

A marca (seringa sobre aglomerado celular, anéis abertos e trilha de pontos) existe uma vez só:

- **Geometria** em `src/assets/logos/geometry.json`.
- **Na aplicação**, `LogoMark` desenha a partir dela usando os tokens `--hpv-logo-*`, então a
  versão clara e a escura são a mesma marca — trocar o tema troca a logo, sem duas imagens.
- **Arquivos estáticos** (favicons e logos avulsas) saem de `npm run logos`, que lê a mesma
  geometria. Depois de mexer no desenho, rode o script.

O favicon segue o tema: `useFavicon` aponta para `favicon-light.svg` ou `favicon-dark.svg`
conforme a preferência do usuário. O `favicon.svg` do HTML cobre o carregamento inicial,
alternando sozinho pelo `prefers-color-scheme` antes de o JavaScript rodar.

O título da aba é `HPVISION | <página>` e sai de `handle.documentTitle` de cada rota
(`HPVISION | Dashboard`, `HPVISION | Mapa Epidemiológico`, …). Em telas de recurso o nome
carregado assume o lugar — o detalhe de um município vira `HPVISION | Orlândia`.

## Tipografia

Uma família para a interface inteira, com hierarquia por peso e tamanho:

| Onde | Família | Por quê |
|---|---|---|
| Toda a interface (títulos, navegação, tabelas e números) | **Manrope** | Legível em tamanhos pequenos e com numerais tabulares para alinhar colunas |

Manrope é self-hosted (`@fontsource-variable`), sem CDN. Os números usam
`tabular-nums` quando precisam alinhar em colunas.

## Movimento

`motion` (Framer Motion) está aplicado em toda a plataforma através de um conjunto pequeno de
primitivas em `components/motion/`, para que a animação seja a mesma em todo lugar e exista um
arquivo só onde ajustá-la:

| Primitiva | Onde aparece |
|---|---|
| `PageTransition` | troca de rota, com chave no caminho — trocar filtro não reanima a tela |
| `Stagger` / `StaggerItem` | grades de KPI, cards do município, landing, login |
| `Reveal` | seções longas, ao entrarem na viewport |
| `Lift` | elevação no hover de cards clicáveis |
| `AnimatedNumber` | contagem dos indicadores, com a mesma formatação pt-BR do valor final |
| `layoutId` | a barra do item ativo desliza entre itens do menu |

Regras que valem para tudo: só `opacity` e `transform` (o navegador compõe fora da thread
principal), durações entre 0,15 s e 0,4 s, e nada voa pela tela (item 89).

**Movimento reduzido é respeitado globalmente** por `<MotionConfig reducedMotion="user">`. Onde
a animação É o conteúdo — a contagem de um número — o componente também checa a preferência e
entrega o valor final direto. Há teste cobrindo exatamente isso: com movimento reduzido, o KPI
mostra `623`, nunca o `0` de onde a contagem partiria.

## Linguagem visual

O desenho segue duas referências indicadas para o projeto: a paleta e o ritmo tipográfico de um
template médico de HPV, e a estrutura de painel de um dashboard de gestão. Delas vieram:

- **Shell flutuante**: a aplicação inteira vive num painel arredondado sobre um plano mais frio;
  sidebar e conteúdo são regiões desse painel, não blocos soltos.
- **Sidebar com barra de item ativo**, seções em versalete e ícones esmaecidos nos inativos.
- **Busca em pílula** no cabeçalho, botões de ícone circulares.
- **Cards muito arredondados** (raio 1–1.5 rem), borda hairline, sombra quase ausente.
- **Números grandes** nos KPIs, com um único card-âncora em fundo sólido por tela.
- **Botões em pílula** e chips tonais.

O que **não** foi copiado é a paleta: as referências são coral e verde, e o HPVISION tem
identidade própria em azul-marinho — a mesma das logos. As cores continuam vindo de
`styles/tokens.css` e passando pela validação de contraste descrita acima.

## Layout

A aplicação ocupa a tela inteira e **não rola**: o shell é `fixed inset-0`, então a página em si
nunca ganha barra de rolagem. Existe uma região rolável só — o conteúdo — e as barras são
ocultas por CSS (roda, teclado e gesto seguem funcionando). A sidebar flutua como painel próprio
sobre o plano de fundo, com o controle de recolher aparecendo sobre a logo no hover.

## Pendências conhecidas

- **Marca provisória.** O desenho é uma reconstrução em SVG das logos fornecidas. Se houver
  arquivo vetorial original, substituí-lo dá um resultado melhor que qualquer redesenho.
- **Critérios de risco.** A classificação usada nos dados de demonstração é uma regra
  provisória documentada em `src/mocks/fixtures/`. A escala, os rótulos e o caminho de
  "não classificado" já existem na interface; falta a definição científica dos limiares.
- **Malha territorial.** Só São Paulo está em `public/geo/`. O mapa é agnóstico: aceita
  qualquer `FeatureCollection` cujas features tragam o código IBGE.
