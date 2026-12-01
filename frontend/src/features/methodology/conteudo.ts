import type { GlossaryKey } from '@/constants/scientificGlossary'

/** O conteúdo da Metodologia: capítulos e os termos do glossário, separados da apresentação. */

export const TERMOS_DO_GLOSSARIO: { key: GlossaryKey; label: string }[] = [
  { key: 'faltamVacinar', label: 'Faltam vacinar' },
  { key: 'coberturaAtual', label: 'Cobertura atual' },
  { key: 'coberturaPrevista', label: 'Cobertura prevista' },
  { key: 'meta', label: 'Meta de referência' },
  { key: 'populacaoAlvo', label: 'População-alvo' },
  { key: 'primeiraDose', label: 'Primeira dose' },
  { key: 'segundaDose', label: 'Segunda dose' },
  { key: 'variacao', label: 'Variação' },
  { key: 'tendencia', label: 'Tendência' },
  { key: 'risco', label: 'Risco' },
  { key: 'municipiosAnalisados', label: 'Municípios analisados' },
  { key: 'horizonte', label: 'Horizonte de previsão' },
  { key: 'modelo', label: 'Modelo preditivo' },
]

export interface Capitulo {
  id: string
  titulo: string
  chamada: string
  itens: { termo: string; texto: string }[]
}

export const CAPITULOS: Capitulo[] = [
  {
    id: 'o-que-conta',
    titulo: 'O que esta plataforma conta',
    chamada:
      'A pergunta não é "qual é a cobertura". É quantos adolescentes ainda faltam vacinar neste município, com margem declarada, separando erro de registro de pessoa realmente não vacinada.',
    itens: [
      {
        termo: 'Pessoas, não percentual',
        texto:
          'Percentual não vira plano de campanha. “35,4% de cobertura” não diz quantas doses comprar nem quantos adolescentes procurar; “faltam 1.746 em Orlândia” diz. A cobertura continua na tela porque é a medida que todo mundo conhece — mas deixou de ser a manchete.',
      },
      {
        termo: 'Faixa antes de coorte',
        texto:
          'O número que a plataforma mostra é o da faixa etária inteira (9 a 14, ou 15 a 19 na campanha de resgate), não o de uma coorte isolada. Somando as idades, o erro de repartição entre elas se cancela. A linha por coorte existe para quem planeja por série escolar, e carrega confiabilidade menor por isso.',
      },
    ],
  },
  {
    id: 'duas-series',
    titulo: 'Duas séries, dois métodos',
    chamada:
      'A base tem duas metades com procedências diferentes, e elas não podem carregar o mesmo rótulo. O campo metodo_calculo distingue as duas em cada linha.',
    itens: [
      {
        termo: '2014 – 2022 · imputado',
        texto:
          'Vem do TabNet/DATASUS, que publica doses por município e ano, sem idade. Para chegar à coorte, a dose municipal é repartida entre as idades usando a proporção etária do estado inteiro. É uma imputação, e é a maior fonte de incerteza desta metade: assume que um município de três mil habitantes reparte doses como a capital.',
      },
      {
        termo: '2023 – 2026 · contado',
        texto:
          'Vem do microdado do PNI na Rede Nacional de Dados em Saúde, onde cada dose traz idade, sexo, município de residência e um identificador de pessoa. A coorte deixa de ser estimada e passa a ser contada, e a imputação etária desaparece. São 3.369.717 doses de HPV em São Paulo, de 44 meses.',
      },
      {
        termo: 'Pessoas, não doses',
        texto:
          'O identificador de paciente é um hash estável, então quem tomou primeira e segunda dose conta uma vez. Sem isso, o regime de duas doses — vigente até 2023 — inflaria o numerador em quase o dobro contra o de dose única.',
      },
      {
        termo: 'A emenda entre as duas',
        texto:
          'A janela do microdado começa em 2023. Contar “toda pessoa com alguma dose na janela” faria quem se vacinou em 2019 aparecer como não vacinado. Das 2.820.029 pessoas na janela, 2.205.875 (78,2%) estreiam com dose única ou primeira dose — essas iniciaram o esquema ali. As demais já vinham vacinadas, e é a série antiga que as conta. As duas parcelas somam sem se sobrepor.',
      },
    ],
  },
  {
    id: 'entrada-de-fora',
    titulo: 'Cobertura acima de 100%',
    chamada:
      'É fisicamente impossível, e os painéis oficiais publicam esses percentuais sem dizer por quê. Há duas causas, e elas pedem respostas opostas.',
    itens: [
      {
        termo: 'Registro em não residente',
        texto:
          'O município aplicou e registrou a dose de alguém que mora em outro lugar. Não falta ninguém ali; o denominador é que não conta quem se vacinou sem morar no município. De 2023 em diante isso é medido dose a dose — residência contra aplicação. Em janeiro de 2025, São Caetano do Sul registrou 45,4% das doses em não moradores; Praia Grande, 38,1%.',
      },
      {
        termo: 'Denominador subestimado',
        texto:
          'A projeção populacional erra para menos. Aí a cobertura real é menor que a publicada, e pode faltar gente. É a explicação que sobra quando não há registro em não residente.',
      },
      {
        termo: 'Quando não dá para separar',
        texto:
          'Cobertura acima de 100% junto com registro em não residente: as duas causas empurram para lados opostos e nenhuma domina. A plataforma responde ausência declarada, não um ponto central — escolher uma hipótese e apresentá-la como fato seria o defeito que ela existe para combater.',
      },
    ],
  },
  {
    id: 'denominador',
    titulo: 'O denominador',
    chamada: 'Quem é a população-alvo, e o que acontece depois que o último censo acaba.',
    itens: [
      {
        termo: 'Até 2022',
        texto:
          '2022 é o Censo do IBGE por município, sexo e idade simples, a única contagem direta. De 2014 a 2021 a população é estimada em duas partes: a estimativa anual do IBGE para o município inteiro, multiplicada pela fatia de cada sexo e idade, que muda em linha reta entre os censos de 2010 e 2022. Exemplo: Adamantina (SP) em 2017 tinha 35.139 habitantes estimados, e os meninos de 9 anos eram 0,557% deles, ou cerca de 196.',
      },
      {
        termo: '2023 – 2026',
        texto:
          'Não existe censo depois de 2022. O denominador sai do Censo 2022 por envelhecimento de coorte — quem tinha 9 anos em 2022 tem 13 em 2026. Nesta faixa a mortalidade é desprezível; o que sobra é migração.',
      },
      {
        termo: 'Por que não reescalonamos',
        texto:
          'Ajustar cada coorte pela estimativa municipal do ano foi considerado e recusado. A série de estimativas do IBGE não cobre 2022 nem 2023, então o ajuste criaria degraus artificiais. E o tamanho do problema foi medido: a deriva populacional mediana dos 645 municípios é de +0,138% ao ano — cerca de +0,55% em quatro anos, com apenas dois municípios capazes de estourar a tolerância já declarada.',
      },
    ],
  },
  {
    id: 'margem',
    titulo: 'A margem, e o que ela não é',
    chamada:
      'Todo número de lacuna viaja com um piso e um teto. Eles não saem de um modelo estatístico.',
    itens: [
      {
        termo: 'Convenção declarada',
        texto:
          'A margem é a tolerância de 10% de erro de denominador que o próprio classificador de registro adota. Não é intervalo de confiança: não há amostra de onde estimar um. Um intervalo com aparência estatística e sem amostra atrás seria número inventado com cara de rigor.',
      },
      {
        termo: 'Coorte com um ano de folga',
        texto:
          'O microdado não traz data de nascimento, só idade na data da dose. Quem tinha 9 anos em janeiro nasceu num ano ou no anterior, conforme o aniversário. O erro não escapa da faixa: quem escorrega de uma coorte cai na vizinha e continua entre 9 e 14.',
      },
    ],
  },
  {
    id: 'ausencias',
    titulo: 'Onde o número não existe',
    chamada: 'Ausência de dado nunca vira zero. Zero só aparece quando zero é a medida.',
    itens: [
      {
        termo: 'Ano em curso',
        texto:
          'O último ano da série tem 8 dos 12 meses publicados. A cobertura dele aparece mais baixa que a do ano anterior, e isso não é queda: são doses que ainda vão ser aplicadas e registradas. A tela declara “em curso” ao lado do número.',
      },
      {
        termo: 'Mês curto na origem',
        texto:
          'Julho de 2024 foi publicado com 22 MiB, contra 3.086 de junho e 1.601 de agosto. O download está completo e conferido por tamanho declarado — quem está incompleto é o arquivo oficial. A lacuna daquele mês reflete ausência de registro na origem, não queda de vacinação.',
      },
      {
        termo: 'Modelo preditivo',
        texto:
          'A previsão é mínimos quadrados sobre a série de rotina, com intervalo de 95%, e vem sempre acompanhada da versão do modelo. Anos de campanha de intensificação ficam fora do ajuste, porque projetar o fim de uma campanha como tendência produziria uma queda que não existe.',
      },
    ],
  },
  {
    id: 'rede-e-vacinas',
    titulo: 'Rede de saúde e outras vacinas',
    chamada: 'Duas camadas além da cobertura do HPV: onde vacinar (cadastro) e quanto se aplicou de outras vacinas (doses).',
    itens: [
      {
        termo: 'Estabelecimentos de saúde',
        texto:
          'Hospitais, UPAs e pronto atendimento, UBS e postos, centros de imunização, unidades móveis e especializadas vêm do cadastro CNES dos dados abertos do Ministério da Saúde. É cadastro, não vacinação: um estabelecimento listado pode nunca ter aplicado HPV. O selo "Aplica HPV" vem do cruzamento por CNES com o microdado da RNDS.',
      },
      {
        termo: 'Outras vacinas',
        texto:
          'Para vacinas além do HPV (influenza, hepatites, poliomielite, meningites, febre amarela e outras) a plataforma guarda doses aplicadas em 2025, agregadas por município, faixa etária, sexo e dose, a partir da RNDS. Sem população-alvo por doença, não há cobertura nem lacuna: só contagem de doses. Siglas que não conseguimos associar a uma doença com segurança ficam sem doença, em vez de rotuladas por palpite.',
      },
    ],
  },
]
