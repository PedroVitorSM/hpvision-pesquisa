/**
 * Proveniência dos dados — exigida para reprodutibilidade científica.
 *
 * O que está aqui é transcrição de FONTES-DE-DADOS.txt e dos relatórios de
 * validação. Nenhum campo é inventado: se algo não foi medido, o valor é
 * `null` com o motivo escrito, nunca um número herdado de outro recorte.
 */

export const EXTRAIDO_EM = {
  /** CSVs do TabNet usados por etl/build_cobertura.py */
  tabnet: "2026-08-13",
  /** JSONs do SIDRA re-baixados e conferidos na Fase 0 */
  ibgeSidra: "2026-08-20",
  /** Malha municipal (GeoJSON) */
  ibgeMalhas: "2026-08-13",
} as const;

/**
 * Margem de erro do cálculo NO NÍVEL MUNICIPAL: desconhecida.
 *
 * Foi validada apenas no nível ESTADUAL, onde a proporção etária usada na
 * alocação é o próprio dado — ou seja, onde o método é quase exato por
 * construção. Herdar essa margem para município seria publicar uma precisão
 * que ninguém mediu. Fica `null` até o Gate 2 (5 municípios de portes
 * diferentes contra o painel oficial) ser coletado.
 *
 * Ver: investigacao-api-vacinacao-ms/docs/gate2-coleta-painel.md
 */
export const MARGEM_ERRO_MUNICIPAL_PP: number | null = null;

export const FONTES = [
  {
    nome: "TABNET",
    descricao:
      "TabNet/PNI (DATASUS) — doses de HPV aplicadas por município e ano. " +
      "Códigos 93 (feminino) e 94 (masculino), filtro de 1ª dose para ambos os sexos.",
    url_origem: "http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def",
    periodo_coberto: "2014-2022",
    extraido_em: EXTRAIDO_EM.tabnet,
    limitacoes: [
      "A dose é contada no município ONDE FOI APLICADA, não onde a pessoa mora (manual oficial do PNI). Cidade de divisa aparece com cobertura inflada e a vizinha, deflacionada.",
      "Não existe doses por município × idade: o servidor trava. A idade é alocada pela proporção etária do ESTADO no ano da dose — é aproximação, e é o que `metodo_calculo` declara.",
      "Código 94 (masculino) só registra o público-alvo a partir de 2017. Antes disso a faixa dominante é '27 anos e mais'. Ausência é NULL, nunca zero.",
      "Código 84 ('HPV genérico') descartado: não identifica sexo e vai de 1 a mais de 60 anos.",
      "Código 93 foi reciclado — identificava outra vacina antes de 2013. Série cortada em 2014.",
      "2023 em diante não existe nesta fonte: o dado migrou para outro sistema.",
      "O servidor ignora o filtro de UF se o POST não for enviado em ISO-8859-1, e devolve o Brasil inteiro sem dar erro.",
    ],
  },
  {
    nome: "IBGE_SIDRA",
    descricao:
      "API SIDRA (IBGE) — população por município, sexo e idade individual. " +
      "Denominador de toda cobertura calculada.",
    url_origem: "https://apisidra.ibge.gov.br/values/",
    periodo_coberto: "2014-2022 (Censos 2010 e 2022 + estimativas anuais)",
    extraido_em: EXTRAIDO_EM.ibgeSidra,
    limitacoes: [
      "Só 2022 é contagem direta do censo. Os demais anos são estimativa dupla: a população total anual já é projeção, e sobre ela interpolamos a proporção etária entre os censos de 2010 e 2022.",
      "A tabela oficial de população do DATASUS está com bug no servidor deles; este é o fallback documentado.",
      "A API aceita código de categoria inexistente e soma tudo sem dar erro (pedimos Franca e vieram 2.122.614 pessoas em vez de 352.536). Por isso etl/download_ibge.py recusa resposta cujo recorte não confere.",
    ],
  },
  {
    /*
     * Esta fonte FALTAVA no catalogo, e ja era a metade nova da base.
     *
     * Quando o catalogo foi escrito, a serie ia ate 2022 e vinha toda do
     * TabNet. Depois entraram lacuna, esquema vacinal e unidades — todos do
     * microdado individual da RNDS — e a tela de procedencia continuou
     * listando quatro fontes que nao explicavam de onde vinha metade dos
     * numeros. Nao ha nada mais caro numa plataforma que existe para declarar
     * origem do que uma origem nao declarada.
     */
    nome: "RNDS_MICRODADO",
    descricao:
      "Microdado individual de vacinacao (RNDS/PNI), publicado em arquivo mensal. " +
      "E dele que saem a lacuna, o esquema vacinal (1a, 2a e dose unica) e a " +
      "unidade que aplicou cada dose — nada disso existe no agregado do TabNet.",
    url_origem: "https://opendatasus.saude.gov.br/dataset/imunizacoes-vacinacao",
    periodo_coberto: "2023-2026",
    extraido_em: EXTRAIDO_EM.tabnet,
    limitacoes: [
      "Arquivo mensal de ~1,7 GB comprimido: o filtro (HPV, residencia em SP) acontece em fluxo, e so o que sobra toca o disco.",
      "Um mes pode sair curto NA ORIGEM. Nao e falha de download — e detectado comparando cada mes com a mediana da serie, e declarado como anomalia.",
      "A fonte reescreve o passado: jul/2024 foi republicado completo em 28/08/2026, e out/2025 encolheu 20.905 linhas entre duas baixas. Por isso nenhum mes fica marcado a mao como incompleto.",
      "O codigo do municipio vem sem o digito verificador; a reconstrucao usa a propria tabela de municipios.",
    ],
  },
  {
    nome: "IBGE_MALHAS",
    descricao: "Malhas territoriais do IBGE — contorno geográfico dos 5.570 municípios do país.",
    url_origem: "https://servicodados.ibge.gov.br/api/v3/malhas/estados/35",
    periodo_coberto: "malha vigente",
    extraido_em: EXTRAIDO_EM.ibgeMalhas,
    limitacoes: ["Ligação com o resto do dado pelo código IBGE de 7 dígitos."],
  },
  {
    nome: "PAINEL_MS",
    descricao:
      "Painel de Vacinação HPV do Ministério da Saúde. NÃO é fonte de dado — é onde " +
      "conferimos se nossos números batem com o oficial.",
    url_origem:
      "https://infoms.saude.gov.br/extensions/SEIDIGI_DEMAS_VACINACAO_HPV/SEIDIGI_DEMAS_VACINACAO_HPV.html",
    periodo_coberto: "2014-2022",
    extraido_em: EXTRAIDO_EM.tabnet,
    limitacoes: [
      "Feito em Qlik: os números são desenhados por JavaScript e não podem ser baixados por script. A conferência é manual, por captura de tela.",
      "Validado até aqui apenas no nível ESTADUAL (erro de 0,12pp no agregado masculino de SP em 2022). Nenhum município foi validado — ver docs/correcao-validacao-2026-08-20.md.",
    ],
  },
] as const;

/**
 * O endereco publico de cada fonte, para a tela poder LEVAR ate ela.
 *
 * A procedencia era um paragrafo ao pe do grafico, e paragrafo nao se confere:
 * quem quisesse ver o dado original tinha de sair da plataforma e procurar. Com
 * o endereco no proprio recorte, o rodape vira um botao que abre a origem.
 *
 * A escolha e por SERIE, nao por rota: tudo que e cobertura ate 2022 aponta o
 * TabNet; tudo que e de 2023 em diante aponta o microdado. E a mesma fronteira
 * de metodo que o resto do produto declara.
 */
export const URL_DA_FONTE = {
  /*
   * `https`, e nao `http` — conferido: o TabNet responde 200 nos dois.
   *
   * O link sai de uma pagina servida por HTTPS. O Chrome do Android, com o modo
   * "sempre usar conexoes seguras", intercepta a navegacao para `http` e mostra
   * um aviso em vez da pagina — do lado de quem tocou, o botao "Fonte" nao
   * levou a lugar nenhum.
   */
  tabnet: "https://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def",
  microdado: "https://opendatasus.saude.gov.br/dataset/imunizacoes-vacinacao",
  ibge: "https://apisidra.ibge.gov.br/values/",
} as const;

export const METODOLOGIA = {
  calculo:
    "Cobertura por COORTE DE NASCIMENTO: soma das 1ªs doses que uma geração recebeu " +
    "entre 9 e 14 anos, de 2014 até o ano de referência, dividida pela população dessa " +
    "geração no ano de referência. Não é doses do ano ÷ população do ano — essa conta " +
    "dá 21,1% onde o oficial dá 81,85%.",
  margem_erro_municipal_pp: MARGEM_ERRO_MUNICIPAL_PP,
  margem_erro_municipal_motivo:
    "Não medida. A validação existente é estadual, nível em que o método é quase exato " +
    "por construção. Pendente do Gate 2 (5 municípios de portes diferentes).",
  cobertura_acima_de_100:
    "É resultado válido e não é truncado. Denuncia dose aplicada em não residente ou " +
    "erro de denominador — truncar esconderia o problema. Ver qualidade_registro.",
  reproducao: [
    "python3 etl/download_ibge.py",
    "python3 etl/build_populacao.py",
    "python3 etl/build_cobertura.py",
  ],
} as const;
