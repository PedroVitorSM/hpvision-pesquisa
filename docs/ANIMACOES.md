# Mapa das animações do HPVISION

Levantamento de 04/11/2026, com as medições antes e depois da otimização.

## O que existe

| Tipo | Onde | Custo |
|---|---|---|
| Entrada das páginas | `globals.css` `@keyframes hpv-entra` em `.hpv-page > *` (esmaecer + zoom 0,985) e `PageTransition` (framer-motion, esmaecer + zoom) | uma vez por tela; só `opacity` e `transform` |
| Marca da Íris | `components/ai/IrisMark.tsx` (anéis giram, pupila respira) | contínua; **era a causa dos engasgos** |
| Carregamento | `globals.css` `hpv-orb-*`, `hpv-respirar`, `hpv-ondular`, `hpv-varrer`, `hpv-arco-pulsar` (spinner de página) | só enquanto carrega |
| Esqueletos | `components/ui/skeleton.tsx` (`animate-pulse`) | só enquanto carrega |
| Spinners de botão | `animate-spin` | pontual |
| Popups, dialogs e sheets | Radix + framer-motion (`opacity`, `y` curto) | pontual |
| Mapas | Leaflet (SVG por território); hover repinta um polígono | por interação |
| Mapa de calor | canvas único, redesenhado por quadro durante pan/zoom | por interação |
| Aviso de alerta | `toast.custom` do Sonner | pontual |

## O que estava errado (medição com 3,5 s de rolagem, Chromium sem GPU)

| Tela | Animações simultâneas | FPS |
|---|---:|---:|
| /alertas | 3.448 | 26,8 |
| /municipios | 1.119 | 43,6 |
| /dashboard | 436 | 60 |

Cada botão "Analisar com a Íris" carregava um ícone com ~57 animações contínuas (uma por ponto, mais
anéis e pupila com `filter: drop-shadow`). Uma tela com 60 alertas tinha 60 destes.

## O que mudou

- `IrisMark`: removida a animação de brilho **por ponto** e o `drop-shadow` animado da pupila.
- `SparkIcon` e `IrisLogo` pequenos agora são **estáticos** por padrão; só as marcas grandes (`lg`, `xl`) animam.
- Overlays de dialog, sheet e popover sem `backdrop-filter: blur` em tela cheia (era repintado a cada quadro).
- `.hpv-lista-longa` (`content-visibility: auto`): alertas e lista de quem chamar pintam só o que está na tela.

## Depois

| Tela | Animações simultâneas | FPS |
|---|---:|---:|
| /alertas | 3 | 60 |
| /municipios | 6 | 60 |
| /dashboard | 12 | 60 |

O teto de 60 é do navegador de teste (sem tela real). Nada no código limita a taxa: com tela de 120 ou
144 Hz o navegador entrega os quadros na taxa da tela, desde que cada quadro seja barato, que é o que
a mudança garante (só `transform` e `opacity`, sem animar layout).

## Regras para novas animações

1. Animar só `transform` e `opacity`. Nunca `width`, `height`, `top`, `filter` nem `box-shadow`.
2. Nada de animação contínua em elemento que se repete (linhas, cartões, botões).
3. Sem `backdrop-filter` em superfícies grandes.
4. Lista com mais de ~20 itens usa `.hpv-lista-longa`.
5. Respeitar `prefers-reduced-motion`.
