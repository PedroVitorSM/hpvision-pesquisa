/**
 * Textos dos tooltips científicos (item 72).
 *
 * Ficam centralizados aqui para que a mesma definição não seja reescrita de
 * três formas diferentes em três telas — e para que a revisão científica
 * aconteça num arquivo só.
 */
export const GLOSSARY = {
  coberturaAtual:
    'Proporção da população-alvo que recebeu o esquema vacinal no período selecionado, a partir dos registros de imunização.',
  coberturaPrevista:
    'Valor estimado pelo modelo para o período selecionado. Não representa um dado observado.',
  faltamVacinar:
    'Pessoas da população-alvo sem registro de dose no período. Vem com margem: ' +
    'faltam_min e faltam_max derivam da tolerância de 10% de erro de denominador ' +
    'adotada pelo classificador de registro — é convenção declarada, não intervalo ' +
    'estatístico. Municípios em que registro de não residente e denominador ' +
    'subestimado não podem ser separados ficam FORA do total, nunca como zero.',
  imputacaoInstavel:
    'A cobertura desta coorte passa de 100%, e neste grão o número não é confiável. ' +
    'Até 2022 a dose municipal é repartida entre as idades pela proporção etária do ' +
    'ESTADO — aplicada a poucas pessoas, essa imputação produz valores absurdos (o pior ' +
    'medido foi 852%). Quanto menor o município, pior. O valor por FAIXA etária continua ' +
    'firme, porque somando as idades o erro de repartição se cancela. Da série de 2023 em ' +
    'diante o problema não existe: a idade vem em cada dose.',
  meta: 'Valor de referência adotado para a cobertura vacinal contra o HPV na população-alvo.',
  municipiosAnalisados:
    'Municípios com dados suficientes para entrar na análise sob os filtros ativos.',
  abaixoDaReferencia: 'Municípios cuja cobertura observada está abaixo do valor de referência.',
  riscoElevado: 'Municípios classificados nos níveis mais altos da escala de risco epidemiológico.',
  populacaoAlvo: 'População elegível à vacinação contra o HPV segundo a faixa etária selecionada.',
  variacao:
    'Diferença em pontos percentuais (p.p.) entre o período selecionado e o período anterior.',
  tendencia: 'Direção da cobertura ao longo dos períodos analisados.',
  risco:
    'Classificação do território em uma escala ordenada, combinando cobertura, tendência e indicadores do município.',
  coberturaAcimaDeCem:
    'Foram registradas mais doses do que a população-alvo estimada para o território. ' +
    'Não é erro de cálculo nem cobertura completa: acontece quando pessoas de outros ' +
    'municípios se vacinam aqui, quando o denominador populacional está defasado, ou ' +
    'quando o registro atribui a dose ao município do posto e não ao de residência. ' +
    'O valor não é truncado em 100% porque a diferença é a informação.',
  primeiraDose: 'Cobertura considerando apenas a aplicação da primeira dose.',
  segundaDose: 'Cobertura considerando a aplicação da segunda dose.',
  horizonte: 'Número de períodos à frente para os quais o modelo gera estimativa.',
  modelo: 'Modelo preditivo em uso, com a versão e o período de dados utilizados no treinamento.',
  esquemaCompleto:
    'Proporção de quem INICIOU o esquema e também o completou, contada pessoa a pessoa no microdado. Desde 2024 o calendário é de dose única: quem tem uma dose registrada como "Única" está completo.',
  dosesAplicadas:
    'Doses de HPV aplicadas no período, contadas uma a uma no microdado individual. Não é o mesmo que pessoas: quem tomou duas doses aparece duas vezes.',
  unidadesAtivas:
    'Unidades que aplicaram ao menos uma dose de HPV no ano. Não é cadastro do CNES nem estado de funcionamento: uma unidade aberta que não vacinou contra HPV não aparece.',
  dadosDemonstracao:
    'Esta instalação está usando dados de demonstração. Os valores exibidos servem apenas para avaliar a interface e não representam informação epidemiológica real.',
} as const

export type GlossaryKey = keyof typeof GLOSSARY
