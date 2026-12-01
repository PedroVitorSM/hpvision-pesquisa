# Arte oficial da marca

Esta pasta recebe os arquivos oficiais. O código já aponta para eles; enquanto
não existirem, cada componente cai no desenho vetorial equivalente e nada
quebra.

| Arquivo | Onde aparece | Estado |
|---|---|---|
| `bacteria-loading.webp` | `HPVisionLoading` — o organismo no centro | aguardando |
| `capsideo-loading.webp` | `CapsideoLoading` — o capsídeo que gira | **publicado** |
| `logo-claro.webp` | marca no tema claro | aguardando |
| `logo-escuro.webp` | marca no tema escuro | aguardando |

## O que importa no arquivo

**Fundo transparente.** As artes de referência vieram com o fundo chapado
(branco numa, azul-marinho noutra). Coladas sobre a barra lateral ou o
cabeçalho, elas aparecem como um retângulo de cor diferente em volta da marca.
Se a exportação com transparência não estiver à mão, `node scripts/recortar-marca.mjs`
remove o fundo chapado a partir da cor dos cantos.

**Quadrado.** A composição é centrada num quadrado; proporção diferente faz o
anel sair do eixo em relação ao organismo.

**Pelo menos 1024×1024.** A marca é usada de 24px (favicon) a 380px (loader).

WebP ou PNG. O código procura `.webp`; para usar PNG, ajuste o caminho em
`src/components/loading/HPVisionLoading.tsx` (`ARTE`).

## O capsídeo

`capsideo-loading.webp` é o render do capsídeo viral — a esfera de capsômeros.
Vale para ele tudo que está acima, e o fundo merece atenção redobrada: o render
de referência veio sobre azul-marinho chapado, e ele **gira**. Um fundo opaco
que gira junto denuncia o retângulo a cada volta, o que um fundo estático
esconderia.

O arquivo publicado saiu de um render 1254×1254 sobre azul-marinho. O
`recortar-marca.mjs` **não** serviu: ele exige que os quatro cantos concordem, e
os do render iam de `#1d283c` a `#212a3f` — o fundo era um degradê, não uma cor
chapada, e o script para em vez de adivinhar (corretamente).

O recorte foi feito por máscara circular: a esfera está em (625, 599) com raio
375, e o alfa cai em `smoothstep` entre 355 e 373. A penumbra larga existe por
um motivo visível: a esfera tem o rim sombreado, e um corte seco deixava um aro
escuro em volta que, sobre fundo transparente, lia como sujeira.

Se for reexportar, o caminho mais curto é pedir o render **já com alfa** — aí
nada disto é necessário.
