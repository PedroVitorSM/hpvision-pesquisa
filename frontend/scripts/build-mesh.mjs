/*
 * Gera o asset do mapa de calor do Brasil usado na landing.
 *
 * ## Estados, e não municípios
 *
 * A landing desenha as 27 unidades da federação. O grão municipal — 5.570
 * polígonos — vive dentro do app, onde há zoom, filtro e painel para sustentá-lo.
 *
 * Não é só simplificação visual, é o que o dado permite afirmar. A intensidade
 * de vacinação é estável por estado e ruidosa por município: um município com
 * 40 adolescentes e 3 vacinados salta para 75 por mil por causa de três
 * pessoas. Pintar isso numa página pública seria vender ruído como achado.
 *
 * O custo também muda de ordem: 27 caminhos contra 5.570, e o asset cai de
 * 776 KB para a casa de dezenas de KB — a landing volta a caber no seu chunk
 * sem carga sob demanda.
 *
 * ## De onde vem a cor
 *
 * De `src/assets/geo/vacinacao-uf.json`, que `etl/vacinacao_por_uf.py` produz a
 * partir do microdado do PNI. É dado real dos 27 estados, não fixture.
 *
 * Rode com `npm run mesh` depois de reprocessar a vacinação ou trocar a malha.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Os cortes entre as cinco faixas saem de uma ÂNCORA INTERPRETÁVEL.
 *
 * O público-alvo tem seis idades — 9 a 14 —, então alcançar uma coorte inteira
 * por ano equivale a 1.000/6 = 166,7 por mil. É o ritmo em que ninguém
 * envelhece para fora da janela sem ter sido alcançado. Abaixo dele o estado
 * não acompanha nem quem está entrando.
 *
 * ## Por que não os quintis, que estavam aqui antes
 *
 * O argumento antigo era bom e continua verdadeiro: limiar redondo escolhido à
 * mão quase sempre erra — os do mapa do app jogavam 73% dos municípios numa
 * faixa só —, e o quintil garante cinco ou seis estados por faixa, que é o que
 * faz um mapa de calor ter calor.
 *
 * O problema não é a distribuição, é o que a cor AFIRMA. Quintil é ranking:
 * 20% dos estados saem verdes mesmo que o país inteiro despenque, e o leitor
 * que vê verde entende "está bem" quando o mapa disse "está entre os melhores".
 * São coisas diferentes, e nesta página a diferença importa mais que em outras.
 *
 * ## O que isso custa, e por que se aceita
 *
 * Com âncora as faixas ficam desiguais, e hoje a primeira tem um estado só —
 * o Amapá é o único que não chega a 90% de uma coorte. Faixa magra é
 * informação: o quintil poria cinco estados ali, e os outros quatro estariam
 * ali por posição, não por nível.
 *
 * ## Por que múltiplos da âncora, e não números redondos
 *
 * Porque a faixa real é estreita: de 0,89x a 1,59x da âncora. Cortes em 100 e
 * 133 por mil ficariam VAZIOS — exatamente o erro contra o qual o comentário
 * antigo advertia, só que cometido do outro lado.
 *
 * ## A aproximação que 1.000/6 carrega, medida
 *
 * Dividir por seis supõe que as seis idades tenham o mesmo tamanho. Não têm.
 * Nacionalmente em 2025, sobre 16,4 milhões de pessoas de 9 a 14:
 *
 *   9 anos 16,77% · 10 anos 17,13% · 11 anos 16,58%
 *  12 anos 16,73% · 13 anos 16,34% · 14 anos 16,44%
 *
 * A maior coorte é 1,048x a menor, e a âncora nacional exata seria 167,7 em
 * vez de 166,7 — um por mil, que não move estado nenhum de faixa.
 *
 * Estado a estado o desvio é maior: a âncora própria vai de 162,3 (SE) a
 * 172,8 (RR). Testados os 27 contra a âncora de cada um, DOIS mudam de faixa:
 * Sergipe (166,6 por mil) fica abaixo da linha uniforme e acima da própria, e
 * Mato Grosso (186,7) faz o inverso no corte de 1,1x. Tocantins empata na
 * terceira casa, o que é ruído de arredondamento.
 *
 * Ficou a linha uniforme mesmo assim, e por um motivo de leitura e não de
 * comodidade: com régua por estado, dois estados com a MESMA taxa cairiam em
 * cores diferentes. A cor voltaria a dizer posição em vez de nível, que é
 * justamente o defeito do quintil, e a legenda não teria número para imprimir
 * — seriam 27 escalas.
 *
 * A régua é aproximada. Este comentário é que não pode fingir que ela é exata.
 */
const ANCORA = 1000 / 6
const LIMIARES = [0.9, 1, 1.1, 1.25].map((m) => Math.round(m * ANCORA * 10) / 10)

/**
 * Largura do sistema de coordenadas de saída. A altura sai da proporção real.
 *
 * Era 1.000 quando a malha era São Paulo. Com 5.570 municípios num box de
 * 1.000 unidades o município mediano teria ~7 unidades de lado, e a tolerância
 * do Douglas-Peucker abaixo comeria 15% dele — os pequenos do agreste
 * desapareceriam. Dobrar a régua devolve a resolução sem custar arquivo: o que
 * pesa é a contagem de vértices, e ela não muda com a escala.
 */
const LARGURA = 1000

/**
 * Tolerância do Douglas-Peucker, em unidades do viewBox de saída.
 *
 * Medido nesta malha, variando só este número:
 *
 *     tol   arquivo   gzip    vértices   municípios perdidos
 *     0,5    961 KB   243 KB   111.852         0
 *     1,0    776 KB   204 KB    71.600         0
 *     1,5    695 KB   183 KB    53.808         2
 *     2,0    653 KB   171 KB    44.510         4
 *     3,0    610 KB   156 KB    34.923         6
 *
 * O corte não é de tamanho, é da última coluna. A partir de 1,5 há município
 * cujos anéis todos caem abaixo de três vértices e que some do arquivo — e uma
 * página cuja tese é "ausência de dado é informação, e nenhum território some
 * na média" não pode apagar seis municípios para economizar 166 KB.
 *
 * 1,0 é o maior valor que preserva os 5.570.
 */
const TOLERANCIA = 0.6

// ---------------------------------------------------------------- geometria

/** Distância perpendicular de um ponto ao segmento a—b. */
function distanciaAoSegmento([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  if (dx === 0 && dy === 0) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Douglas-Peucker iterativo — a versão recursiva estoura a pilha nos anéis longos. */
function simplificar(pontos, tolerancia) {
  if (pontos.length <= 3) return pontos
  const manter = new Uint8Array(pontos.length)
  manter[0] = 1
  manter[pontos.length - 1] = 1

  const pilha = [[0, pontos.length - 1]]
  while (pilha.length > 0) {
    const [inicio, fim] = pilha.pop()
    let maior = 0
    let indice = -1
    for (let i = inicio + 1; i < fim; i += 1) {
      const d = distanciaAoSegmento(pontos[i], pontos[inicio], pontos[fim])
      if (d > maior) {
        maior = d
        indice = i
      }
    }
    if (maior > tolerancia && indice !== -1) {
      manter[indice] = 1
      pilha.push([inicio, indice], [indice, fim])
    }
  }

  return pontos.filter((_, i) => manter[i] === 1)
}

/** Anéis de um Polygon ou MultiPolygon, sem distinguir ilha de buraco. */
function aneis(geometria) {
  if (geometria.type === 'Polygon') return geometria.coordinates
  if (geometria.type === 'MultiPolygon') return geometria.coordinates.flat()
  return []
}

// -------------------------------------------------------------------- dados

const malha = JSON.parse(readFileSync(resolve(raiz, 'public/geo/estados-br.geojson'), 'utf8'))
const vacinacao = JSON.parse(
  readFileSync(resolve(raiz, 'src/assets/geo/vacinacao-uf.json'), 'utf8')
)

const porCodigo = new Map(vacinacao.unidades.map((u) => [u.codigo, u]))

const TAXAS = vacinacao.unidades.map((u) => u.porMil).filter((v) => v !== null)

/** Índice da faixa (0–4) ou -1 sem medida. Ausência é categoria própria, não zero. */
function faixa(taxa) {
  if (taxa === null || taxa === undefined) return -1
  let indice = 0
  for (const limiar of LIMIARES) if (taxa >= limiar) indice += 1
  return Math.min(indice, 4)
}

/*
 * Projeção de Mercator esférica.
 *
 * A versão anterior era equirretangular com correção de cosseno na latitude
 * média, e funcionava porque São Paulo cobre ~5° de latitude. O Brasil cobre
 * 39°, de Uiramutã ao Chuí: um fator único deixaria o Sul 15% largo demais
 * contra o Norte, e isso se vê a olho nu no contorno do Rio Grande do Sul.
 *
 * Mercator, e não uma cônica de igual área, porque o Leaflet do mapa
 * autenticado projeta em Web Mercator. Com a mesma projeção nos dois lugares, a
 * forma que a pessoa vê na landing é a forma que ela encontra dentro do
 * produto. Uma cônica seria mais fiel em área e faria a landing desenhar um
 * Brasil que o app não desenha.
 */
const mercatorY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

let oesteMax = Infinity
let lesteMax = -Infinity
let sulMax = Infinity
let norteMax = -Infinity
for (const feature of malha.features) {
  for (const anel of aneis(feature.geometry)) {
    for (const [lon, lat] of anel) {
      if (lon < oesteMax) oesteMax = lon
      if (lon > lesteMax) lesteMax = lon
      if (lat < sulMax) sulMax = lat
      if (lat > norteMax) norteMax = lat
    }
  }
}

const yNorte = mercatorY(norteMax)
const ySul = mercatorY(sulMax)
const escala = LARGURA / ((lesteMax - oesteMax) * (Math.PI / 180))
const ALTURA = Math.round((yNorte - ySul) * escala * 10) / 10

const projetar = ([lon, lat]) => [
  (lon - oesteMax) * (Math.PI / 180) * escala,
  (yNorte - mercatorY(lat)) * escala,
]

// ------------------------------------------------------------------- saída

const arredonda = (v) => Math.round(v * 10) / 10

/*
 * Codifica um anel como `M` absoluto seguido de `l` relativos, tudo em inteiro.
 *
 * Duas economias sobre o `M…L…` decimal: o delta entre vértices vizinhos cabe
 * em um ou dois dígitos, contra os quatro de uma coordenada absoluta, e o
 * inteiro dispensa o ponto decimal. No viewBox de 2000 unidades, um inteiro
 * vale 1/2000 da largura do país — abaixo de um pixel no tamanho em que o
 * hero desenha, então a perda é invisível.
 *
 * Vértices que colapsam no mesmo inteiro são descartados: repetir `l0 0` só
 * engorda o arquivo.
 */
function codificar(pontos) {
  let x = Math.round(pontos[0][0])
  let y = Math.round(pontos[0][1])
  let d = `M${x} ${y}`
  let emitidos = 1

  for (let i = 1; i < pontos.length; i += 1) {
    const px = Math.round(pontos[i][0])
    const py = Math.round(pontos[i][1])
    const dx = px - x
    const dy = py - y
    if (dx === 0 && dy === 0) continue
    d += `l${dx} ${dy}`
    x = px
    y = py
    emitidos += 1
  }

  return emitidos < 3 ? null : `${d}Z`
}

const features = []
for (const feature of malha.features) {
  const codigo = feature.properties?.codarea
  if (!codigo) continue

  const partes = []
  let somaX = 0
  let somaY = 0
  let totalPontos = 0

  for (const anel of aneis(feature.geometry)) {
    const projetado = anel.map(projetar)
    const simplificado = simplificar(projetado, TOLERANCIA)
    // Um anel com menos de 3 vértices não fecha área; descartar é melhor que
    // desenhar uma agulha.
    if (simplificado.length < 3) continue

    const d = codificar(simplificado)
    if (d === null) continue

    for (const [x, y] of simplificado) {
      somaX += x
      somaY += y
      totalPontos += 1
    }

    partes.push(d)
  }

  if (partes.length === 0) continue

  const dados = porCodigo.get(codigo)
  features.push({
    id: codigo,
    uf: dados?.uf ?? null,
    porMil: dados?.porMil ?? null,
    pessoas: dados?.pessoas ?? null,
    b: faixa(dados?.porMil ?? null),
    cx: arredonda(somaX / totalPontos),
    cy: arredonda(somaY / totalPontos),
    d: partes.join(''),
  })
}

/*
 * Ordem de varredura diagonal, de noroeste para sudeste.
 *
 * O hero usa o índice do array como atraso da cascata. Ordenar por (cx + cy)
 * faz o mapa se preencher como uma frente que atravessa o país, em vez de
 * piscar em ordem de código IBGE — que é a ordem em que o IBGE entrega e não
 * significa nada visualmente.
 */
features.sort((a, b) => a.cx + a.cy - (b.cx + b.cy))

const comMedida = features.filter((f) => f.b !== -1)
const ordenadas = [...comMedida].sort((a, b) => b.porMil - a.porMil)

/*
 * Os números que a landing cita saem daqui, do MESMO arquivo que pinta o mapa.
 * Uma constante escrita à mão envelheceria no primeiro reprocessamento, e a
 * página passaria a afirmar um número que o próprio mapa desmente.
 */
const resumo = {
  total: features.length,
  comMedida: comMedida.length,
  semMedida: features.length - comMedida.length,
  ano: vacinacao.ano,
  meses: vacinacao.meses,
  medida: vacinacao.medida,
  naoEhCobertura: vacinacao.naoEhCobertura,
  fonte: vacinacao.fonte,
  mediana: vacinacao.mediana,
  ancora: Math.round(ANCORA * 10) / 10,
  ancoraPorQue:
    'uma coorte inteira por ano — o alvo tem seis idades, 9 a 14, e 1.000/6 = 166,7 por mil',
  abaixoDaAncora: TAXAS.filter((t) => t < ANCORA).length,
  pessoasTotal: comMedida.reduce((n, f) => n + f.pessoas, 0),
  maior: ordenadas[0] ? { uf: ordenadas[0].uf, porMil: ordenadas[0].porMil } : null,
  menor: ordenadas.at(-1) ? { uf: ordenadas.at(-1).uf, porMil: ordenadas.at(-1).porMil } : null,
}

/**
 * A unidade do capítulo de recorte: a que MENOS vacina.
 *
 * Antes era um município fixo por código. Aqui o protagonista é escolhido pelo
 * dado, e é sempre a ponta ruim da escala — que é o território sobre o qual a
 * plataforma tem algo a dizer. Escolher pelo número, e não pelo nome, também
 * significa que a página não precisa ser reescrita quando o retrato mudar.
 */
const alvo = ordenadas.at(-1)
if (!alvo) {
  throw new Error(
    'Nenhuma unidade da federação com medida. Rode `python etl/vacinacao_por_uf.py` antes.'
  )
}

const destaque = {
  uf: alvo.uf,
  porMil: alvo.porMil,
  pessoas: alvo.pessoas,
  posicao: ordenadas.length,
  de: ordenadas.length,
  d: alvo.d,
  cx: alvo.cx,
  cy: alvo.cy,
}

const saida = {
  _: 'Gerado por scripts/build-mesh.mjs — não editar à mão. Rode `npm run mesh`.',
  viewBox: `0 0 ${LARGURA} ${ALTURA}`,
  limiares: LIMIARES,
  resumo,
  destaque,
  features,
}

const destino = resolve(raiz, 'src/assets/geo/br-mesh.json')
mkdirSync(dirname(destino), { recursive: true })
writeFileSync(destino, JSON.stringify(saida))

const vertices = features.reduce((n, f) => n + (f.d.match(/[Ml]/g)?.length ?? 0), 0)
console.log(
  `[mesh] ${features.length} unidades da federação (${resumo.comMedida} com medida), ` +
    `${vertices.toLocaleString('pt-BR')} vértices, ` +
    `${(JSON.stringify(saida).length / 1024).toFixed(1)} KB → src/assets/geo/br-mesh.json`
)
console.log(
  `[mesh] faixas (por mil): ${LIMIARES.join(' · ')} — âncora ${resumo.ancora}, ` +
    `${resumo.abaixoDaAncora} de ${resumo.comMedida} abaixo dela`
)
