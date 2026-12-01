/**
 * Camada de consulta. Nenhuma rota fala SQL direto — tudo passa por aqui,
 * sempre com parâmetros ligados (`?`), nunca com string montada.
 *
 * O que este arquivo NÃO faz: arredondar para baixo, truncar em 100% ou
 * inventar zero onde falta dado. Isso é decisão de domínio e está documentado
 * em `etl/build_cobertura.py` — a API só transporta.
 */
import { consultar, consultarUm } from "./db.ts";
import { META } from "./config.ts";

export type Sexo = "F" | "M";

export type LinhaMunicipio = {
  cod_ibge: number;
  nome: string;
  uf: string;
  pop_total: number | null;
  porte: string;
};

export type LinhaCoorte = {
  ano_nascimento: number;
  idade_em_referencia: number;
  doses_estimadas: number;
  pop_alvo: number;
  cobertura_pct: number;
  acima_de_100: number;
  fonte: string;
  regime: string;
  metodo_calculo: string;
  porte: string;
};

export type LinhaAgregada = {
  cod_ibge: number;
  nome: string;
  uf: string;
  ano_referencia: number;
  sexo: Sexo;
  doses_estimadas: number;
  pop_alvo: number;
  cobertura_pct: number;
  fonte: string;
  regime: string;
  metodo_calculo: string;
  porte: string;
  razao_registro: number | null;
  classificacao_registro: string | null;
};

export function buscarMunicipio(codIbge: number): LinhaMunicipio | null {
  return consultarUm<LinhaMunicipio>(
    "SELECT cod_ibge, nome, uf, pop_total, porte FROM municipio WHERE cod_ibge = ?",
    [codIbge],
  );
}

/** As 6 coortes (9 a 14 anos) de um município num ano de referência. */
export function coortesDoMunicipio(codIbge: number, ano: number, sexo: Sexo): LinhaCoorte[] {
  return consultar<LinhaCoorte>(
    `SELECT ano_nascimento, idade_em_referencia, doses_estimadas, pop_alvo,
            cobertura_pct, acima_de_100, fonte, regime, metodo_calculo, porte
       FROM cobertura
      WHERE cod_ibge = ? AND ano_referencia = ? AND sexo = ?
      ORDER BY idade_em_referencia`,
    [codIbge, ano, sexo],
  );
}

const SELECT_AGREGADO = `
  SELECT c.cod_ibge, m.nome, m.uf, c.ano_referencia, c.sexo,
         c.doses_estimadas, c.pop_alvo, c.cobertura_pct,
         c.fonte, c.regime, c.metodo_calculo, c.porte,
         q.razao_registro, q.classificacao AS classificacao_registro
    FROM cobertura_9_14 c
    JOIN municipio m ON m.cod_ibge = c.cod_ibge
    LEFT JOIN qualidade_registro q
           ON q.cod_ibge = c.cod_ibge AND q.sexo = c.sexo
`;

/**
 * Lista o indicador oficial (faixa 9-14 agregada) de todos os municípios.
 *
 * Municípios com `classificacao_registro = 'ENTRADA_DE_FORA'` CONTINUAM na
 * lista: o dado é real e esconder um número acima de 100% esconderia o
 * problema de denominador que ele denuncia. O que vai junto é o indicador de
 * qualidade, para o consumidor decidir (ver view `ranking_vacinacao`).
 */
export function listarCobertura(
  ano: number,
  sexo: Sexo | undefined,
  abaixoDaMeta: boolean | undefined,
  uf: string,
): LinhaAgregada[] {
  /*
   * A UF e validada na entrada e era ignorada aqui — o mesmo defeito que a
   * lacuna teve em 14/09, adormecido enquanto a cobertura era so de Sao Paulo:
   * pedir SP e receber a tabela inteira dava no mesmo. Com a serie 2014-2022
   * nacional (18/09/2026), `uf=SP` passou a devolver 5.570 municipios, e
   * `uf=MG`, o pais inteiro com o rotulo de Minas.
   */
  const condicoes = ["c.ano_referencia = ?", "m.uf = ?"];
  const params: unknown[] = [ano, uf];

  if (sexo !== undefined) {
    condicoes.push("c.sexo = ?");
    params.push(sexo);
  }
  if (abaixoDaMeta === true) {
    condicoes.push("c.cobertura_pct < ?");
    params.push(META.metaPercentual);
  } else if (abaixoDaMeta === false) {
    condicoes.push("c.cobertura_pct >= ?");
    params.push(META.metaPercentual);
  }

  return consultar<LinhaAgregada>(
    `${SELECT_AGREGADO} WHERE ${condicoes.join(" AND ")}
     ORDER BY c.cobertura_pct DESC, m.nome ASC, c.sexo ASC`,
    params,
  );
}

export function agregadoDoMunicipio(
  codIbge: number,
  ano: number,
  sexo: Sexo,
): LinhaAgregada | null {
  return consultarUm<LinhaAgregada>(
    `${SELECT_AGREGADO} WHERE c.cod_ibge = ? AND c.ano_referencia = ? AND c.sexo = ?`,
    [codIbge, ano, sexo],
  );
}

/** Série (c) do contrato: indicador oficial 9-14 por ano de referência. */
export function serieIndicadorOficial(
  codIbge: number,
  sexo: Sexo,
  inicio: number,
  fim: number,
): Array<{ ano_referencia: number; cobertura_pct: number; doses_estimadas: number; pop_alvo: number }> {
  return consultar(
    `SELECT ano_referencia, cobertura_pct, doses_estimadas, pop_alvo
       FROM cobertura_9_14
      WHERE cod_ibge = ? AND sexo = ? AND ano_referencia BETWEEN ? AND ?
      ORDER BY ano_referencia`,
    [codIbge, sexo, inicio, fim],
  );
}

/**
 * Série (b) do contrato: cobertura de cada coorte medida SEMPRE na mesma idade.
 * É a única comparável entre coortes — cada ponto teve o mesmo tempo de
 * oportunidade de se vacinar.
 *
 * A série é censurada dos DOIS lados, e as duas censuras vão explícitas:
 *
 *   - à direita: a coorte ainda não chegou à idade de referência. Sai com
 *     `completa = false` e a idade em que foi de fato medida.
 *   - à esquerda: a coorte já tinha passado parte da janela 9-14 antes de o
 *     programa existir para ela (2014 no feminino, 2017 no masculino). Aqui a
 *     censura não é falta de dado, é falta de vacina: a coorte de 2000 fez 9
 *     anos em 2009, quando não havia HPV no calendário, e só teve UM dos seus
 *     6 anos de janela com vacina disponível. Ler os 0,49% dela como "quase
 *     ninguém se vacinou" é erro de leitura — daí
 *     `anos_de_oportunidade_observados`.
 */
export function serieCoorteIdadeFixa(
  codIbge: number,
  sexo: Sexo,
  inicio: number,
  fim: number,
  idadeReferencia: number,
): Array<{
  ano_nascimento: number;
  ano_referencia: number;
  idade_medida: number;
  cobertura_pct: number;
  completa: boolean;
  anos_de_oportunidade_observados: number;
  anos_de_oportunidade_totais: number;
  janela_observada_completa: boolean;
}> {
  const linhas = consultar<{
    ano_nascimento: number;
    ano_referencia: number;
    idade_em_referencia: number;
    cobertura_pct: number;
  }>(
    `SELECT ano_nascimento, ano_referencia, idade_em_referencia, cobertura_pct
       FROM cobertura
      WHERE cod_ibge = ? AND sexo = ? AND ano_referencia BETWEEN ? AND ?
        AND (idade_em_referencia = ? OR ano_referencia = ?)
      ORDER BY ano_nascimento, ano_referencia`,
    [codIbge, sexo, inicio, fim, idadeReferencia, fim],
  );

  // Por coorte: a medição na idade de referência, se existir na janela.
  // Senão, a última disponível — que sai marcada como incompleta.
  const porCoorte = new Map<number, (typeof linhas)[number]>();
  for (const l of linhas) {
    const escolhida = porCoorte.get(l.ano_nascimento);
    if (escolhida !== undefined && escolhida.idade_em_referencia === idadeReferencia) continue;
    if (
      escolhida === undefined ||
      l.idade_em_referencia === idadeReferencia ||
      l.ano_referencia > escolhida.ano_referencia
    ) {
      porCoorte.set(l.ano_nascimento, l);
    }
  }

  // Primeiro ano em que a fonte registra o público-alvo deste sexo. Tudo que a
  // coorte tomou antes disso não está contado em lugar nenhum.
  const primeiroAnoObservado = sexo === "M" ? META.primeiroAnoMasculino : META.anoMinimo;

  return [...porCoorte.values()]
    .sort((a, b) => a.ano_nascimento - b.ano_nascimento)
    .map((l) => {
      const primeiroAnoDaJanela = l.ano_nascimento + META.idadeMinima; // faz 9 anos
      const ultimoAnoDaJanela = l.ano_nascimento + META.idadeMaxima; // faz 14 anos
      const inicioObservado = Math.max(primeiroAnoDaJanela, primeiroAnoObservado);
      const fimObservado = Math.min(ultimoAnoDaJanela, l.ano_referencia);

      return {
        ano_nascimento: l.ano_nascimento,
        ano_referencia: l.ano_referencia,
        idade_medida: l.idade_em_referencia,
        cobertura_pct: l.cobertura_pct,
        completa: l.idade_em_referencia === idadeReferencia,
        anos_de_oportunidade_observados: Math.max(0, fimObservado - inicioObservado + 1),
        anos_de_oportunidade_totais: META.idadeMaxima - META.idadeMinima + 1,
        janela_observada_completa:
          inicioObservado === primeiroAnoDaJanela && fimObservado === ultimoAnoDaJanela,
      };
    });
}

/**
 * Série (a) do contrato: doses aplicadas no ano civil. NÃO é cobertura e não
 * se compara com a meta de 90%.
 *
 * Os anos masculinos anteriores a 2017 vêm marcados: o código 94 existe na
 * fonte, mas registra outro público (faixa dominante "27 anos e mais"). O
 * número real fica visível e rotulado — apagá-lo esconderia a ruptura de série
 * que ele documenta.
 */
export function serieDosesPorAno(
  codIbge: number,
  sexo: Sexo,
  inicio: number,
  fim: number,
): Array<{ ano: number; doses: number; fora_do_publico_alvo: boolean }> {
  const imuno = sexo === "F" ? "HPV4_F" : "HPV4_M";
  const linhas = consultar<{ ano: number; quantidade: number }>(
    `SELECT ano, quantidade
       FROM doses_municipio_ano
      WHERE cod_ibge = ? AND imunobiologico = ? AND ano BETWEEN ? AND ?
      ORDER BY ano`,
    [codIbge, imuno, inicio, fim],
  );

  return linhas.map((l) => ({
    ano: l.ano,
    doses: l.quantidade,
    fora_do_publico_alvo: sexo === "M" && l.ano < META.primeiroAnoMasculino,
  }));
}

/**
 * Até onde o numerador alcança num ano — derivado, nunca declarado.
 *
 * A plataforma passou meses afirmando "o microdado do PNI foi ingerido só para
 * São Paulo" em texto fixo, espalhado por três arquivos. A frase era verdade
 * quando foi escrita e deixou de ser em 14/09/2026, quando o extrato nacional
 * de 2025 entrou na base — e uma afirmação dessas, errada, é o defeito mais
 * caro que este produto pode ter: ele existe para dizer de onde vem cada
 * número.
 *
 * Por isso a resposta é CALCULADA a cada pergunta, e por ANO: hoje 2025 é
 * nacional e 2023, 2024 e 2026 são de São Paulo. Amanhã, quando 2024 for
 * ingerido, nenhuma frase precisa ser reescrita.
 *
 * A união das duas tabelas é proposital: até 2022 o numerador mora em
 * `cobertura` (série do TabNet) e de 2023 em diante em `lacuna_vacinal`
 * (microdado da RNDS). Quem pergunta quer saber do ANO, não de qual tabela.
 */
export type AlcanceDoNumerador = {
  /** Municípios com numerador neste ano. */
  municipios: number;
  /** UFs distintas alcançadas. */
  ufs: number;
  /** Mais de uma UF — o mapa do país tem o que pintar. */
  nacional: boolean;
  /**
   * AS UFs alcançadas, em ordem alfabética.
   *
   * Sem isto, quem precisa escrever "só São Paulo tem dado em 2023" escreve
   * "São Paulo" de cor — e o dia em que um segundo estado for baixado sozinho
   * a frase mente de novo.
   */
  siglas: string[];
};

export function alcanceDoNumerador(ano: number, uf: string | null = null): AlcanceDoNumerador {
  const recorte = uf ? "WHERE m.uf = ?" : "";
  const linha = consultar<{ municipios: number; ufs: number; siglas: string | null }>(
    `SELECT COUNT(DISTINCT cod_ibge) AS municipios, COUNT(DISTINCT uf) AS ufs,
            GROUP_CONCAT(DISTINCT uf) AS siglas FROM (
        SELECT m.cod_ibge, m.uf
          FROM cobertura c JOIN municipio m ON m.cod_ibge = c.cod_ibge
         WHERE c.ano_referencia = ?
        UNION
        SELECT m.cod_ibge, m.uf
          FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
         WHERE l.ano_referencia = ?
     ) m ${recorte}`,
    uf ? [ano, ano, uf] : [ano, ano],
  )[0];
  return {
    municipios: linha?.municipios ?? 0,
    ufs: linha?.ufs ?? 0,
    nacional: (linha?.ufs ?? 0) > 1,
    siglas: (linha?.siglas ?? "").split(",").filter(Boolean).sort(),
  };
}

/**
 * De onde veio o numerador daquele ano — derivado, nunca declarado.
 *
 * Mesmo defeito do campo `uf`, e no mesmo lugar: `metadados()` de `/lacuna`
 * carimbava `fonte: "TABNET"` em toda resposta. Para 2014-2022 é verdade; de
 * 2023 em diante é falso, e ficou mais falso em 15/09/2026, quando 2024 virou
 * nacional — o TabNet foi retirado do ar (reconferido em 10/09) e não produziu
 * nenhum desses anos. Quem lesse a procedência do mapa de 2024 leria o nome de
 * uma fonte que nunca teve aquele dado.
 *
 * A base já sabe responder: `lacuna_vacinal.metodo_calculo` vale
 * `CONTAGEM_INDIVIDUAL_RNDS_1.0.0` nos anos de microdado e
 * `LACUNA_FAIXA_COM_SEPARACAO_DE_REGISTRO_1.0.0` nos anos do snapshot. O nome
 * devolvido é o mesmo que `/v1/metadados/fontes` publica, para que quem lê o
 * metadado consiga procurar a fonte no catálogo.
 *
 * Ano sem lacuna calculada devolve `null`: ausência de medida se declara pela
 * ausência do valor, não por um nome de fonte plausível.
 */
export function fonteDoNumerador(ano: number): string | null {
  const metodos = consultar<{ metodo_calculo: string }>(
    "SELECT DISTINCT metodo_calculo FROM lacuna_vacinal WHERE ano_referencia = ?",
    [ano],
  ).map((l) => l.metodo_calculo);
  if (metodos.length === 0) return null;
  const nomes = [
    ...new Set(metodos.map((m) => (m.startsWith("CONTAGEM_INDIVIDUAL_RNDS") ? "RNDS_MICRODADO" : "TABNET"))),
  ];
  // Um ano com as duas procedências existiria se o microdado emendasse na série
  // antiga. Não acontece hoje, e no dia em que acontecer a resposta tem de
  // dizer as duas — silenciar uma seria escolher qual mentir.
  return nomes.sort().join("+");
}

/**
 * Os anos em que o numerador alcança o país, e não um estado.
 *
 * Existe para a tela poder dizer ONDE ir: "2023 só tem São Paulo" deixa a
 * pessoa sem saída; "2023 só tem São Paulo — o país inteiro está em 2024 e
 * 2025" diz o que escolher. Uma consulta só, e não `alcanceDoNumerador` ano a
 * ano: são treze anos, e treze uniões por requisição do mapa seria pagar caro
 * por uma lista que muda só quando o ETL roda.
 *
 * Derivada pelo mesmo motivo de todo o resto: a lista era [2025] em 14/09 e
 * virou [2024, 2025] em 15/09, e nenhuma frase precisou ser reescrita.
 */
export function anosComNumeradorNacional(): number[] {
  return consultar<{ ano: number }>(
    `SELECT ano FROM (
        SELECT c.ano_referencia AS ano, m.uf
          FROM cobertura c JOIN municipio m ON m.cod_ibge = c.cod_ibge
        UNION
        SELECT l.ano_referencia AS ano, m.uf
          FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
     )
     GROUP BY ano
     HAVING COUNT(DISTINCT uf) > 1
     ORDER BY ano`,
  ).map((l) => l.ano);
}

export type LinhaMapa = LinhaAgregada & { geometria: string | null };

/**
 * A malha pintada de um estado.
 *
 * `uf` deixou de ser decorativo. Com os 5.570 poligonos na base, a consulta sem
 * recorte devolveria o pais inteiro para quem pediu um estado — e a geometria e
 * o que pesa nesta resposta, nao a medida.
 */
export function mapaCobertura(ano: number, sexo: Sexo, uf: string | null = null): LinhaMapa[] {
  return consultar<LinhaMapa>(
    `SELECT c.cod_ibge, m.nome, m.uf, c.ano_referencia, c.sexo,
            c.doses_estimadas, c.pop_alvo, c.cobertura_pct,
            c.fonte, c.regime, c.metodo_calculo, c.porte,
            q.razao_registro, q.classificacao AS classificacao_registro,
            m.geometria
       FROM cobertura_9_14 c
       JOIN municipio m ON m.cod_ibge = c.cod_ibge
       LEFT JOIN qualidade_registro q
              ON q.cod_ibge = c.cod_ibge AND q.sexo = c.sexo
      WHERE c.ano_referencia = ? AND c.sexo = ?${uf ? " AND m.uf = ?" : ""}
      ORDER BY m.nome`,
    uf ? [ano, sexo, uf] : [ano, sexo],
  );
}

export function anosDisponiveis(sexo: Sexo): number[] {
  return consultar<{ ano_referencia: number }>(
    "SELECT DISTINCT ano_referencia FROM cobertura WHERE sexo = ? ORDER BY ano_referencia",
    [sexo],
  ).map((l) => l.ano_referencia);
}

/* ------------------------------------------------------------------------- *
 * Lacuna vacinal — quantas pessoas faltam, não qual o percentual.
 * ------------------------------------------------------------------------- */

export type LinhaLacuna = {
  cod_ibge: number;
  /** Só vem preenchido na consulta por coorte; nas de faixa é ausente. */
  coorte_nascimento?: number;
  nome: string;
  uf: string;
  ano_referencia: number;
  sexo: Sexo | "ambos";
  faixa: string;
  pop_alvo: number | null;
  vacinados_est: number | null;
  faltam_est: number | null;
  faltam_min: number | null;
  faltam_max: number | null;
  excesso_registro: number | null;
  confiabilidade: string;
  metodo_calculo: string;
};

/*
 * A ordem de pior confiabilidade vence numa soma.
 *
 * Somar F e M dá um número de PESSOAS, e headcount soma limpo — ao contrário
 * de percentual, que misturaria uma série que começa em 2014 com outra que
 * começa em 2017. Mas a confiança não soma: se um dos sexos é
 * `INDETERMINADA`, o total também é, porque uma das parcelas não tem valor.
 */
const PIOR_CONFIABILIDADE = `
  CASE MAX(
    CASE confiabilidade
      WHEN 'ALTA' THEN 0 WHEN 'MEDIA' THEN 1
      WHEN 'BAIXA' THEN 2 ELSE 3 END)
    WHEN 0 THEN 'ALTA' WHEN 1 THEN 'MEDIA'
    WHEN 2 THEN 'BAIXA' ELSE 'INDETERMINADA' END`;

/*
 * `SUM` do SQLite ignora NULL, e é justamente isso que não pode acontecer aqui:
 * F com 1.200 faltando e M indeterminado somaria 1.200 e apresentaria um total
 * parcial como se fosse completo. O `CASE` força o total inteiro a NULL quando
 * qualquer parcela é NULL.
 */
const SOMA_ESTRITA = (coluna: string) =>
  `CASE WHEN COUNT(*) = COUNT(${coluna}) THEN SUM(${coluna}) ELSE NULL END`;

/** A lacuna por município, no nível de FAIXA (o número que o produto mostra). */
export function lacunaPorMunicipio(
  ano: number,
  sexo?: Sexo,
  faixa = "9_14",
  codIbge?: number | null,
  uf?: string | null,
): LinhaLacuna[] {
  const filtroSexo = sexo ? "AND l.sexo = ?" : "";
  // O filtro de municipio das telas chegava ate aqui e era IGNORADO: a rota
  // devolvia os 645 com "Campinas" selecionado. Filtro que nao filtra e pior
  // que filtro ausente — a pessoa acredita que esta vendo um recorte.
  const filtroMunicipio = codIbge ? "AND l.cod_ibge = ?" : "";
  /*
   * E `uf` era o mesmo defeito, adormecido.
   *
   * `queryLacuna` EXIGE a sigla — quem nao manda leva 422 — e a rota nunca a
   * repassava. Enquanto a lacuna era so de Sao Paulo isso nao aparecia: pedir
   * SP e receber tudo dava no mesmo. Com 2025 nacional, pedir SP passou a
   * devolver 5.525 municipios rotulados como Sao Paulo, que e afirmacao falsa
   * — exatamente o que esta plataforma existe para nao fazer.
   */
  const filtroUf = uf ? "AND m.uf = ?" : "";
  const parametros: (number | string)[] = [ano, faixa];
  if (sexo) parametros.push(sexo);
  if (codIbge) parametros.push(codIbge);
  if (uf) parametros.push(uf);

  return consultar<LinhaLacuna>(
    `SELECT l.cod_ibge, m.nome, m.uf, l.ano_referencia,
            ${sexo ? "l.sexo" : "'ambos'"} AS sexo,
            l.faixa,
            ${SOMA_ESTRITA("l.pop_alvo")}      AS pop_alvo,
            ${SOMA_ESTRITA("l.vacinados_est")} AS vacinados_est,
            ${SOMA_ESTRITA("l.faltam_est")}    AS faltam_est,
            ${SOMA_ESTRITA("l.faltam_min")}    AS faltam_min,
            ${SOMA_ESTRITA("l.faltam_max")}    AS faltam_max,
            SUM(l.excesso_registro)            AS excesso_registro,
            ${PIOR_CONFIABILIDADE}             AS confiabilidade,
            MIN(l.metodo_calculo)              AS metodo_calculo
       FROM lacuna_vacinal l
       JOIN municipio m ON m.cod_ibge = l.cod_ibge
      WHERE l.ano_referencia = ? AND l.faixa = ? AND l.coorte_nascimento IS NULL
            ${filtroSexo} ${filtroMunicipio} ${filtroUf}
      GROUP BY l.cod_ibge, l.ano_referencia, l.faixa
      ORDER BY faltam_est DESC NULLS LAST, m.nome`,
    parametros,
  );
}

export type LinhaLacunaMapa = LinhaLacuna & { geometria: string | null };

/** O mesmo, com a malha — para o mapa de calor. */
export function lacunaMapa(
  ano: number,
  sexo?: Sexo,
  faixa = "9_14",
  codIbge?: number | null,
  uf?: string | null,
): LinhaLacunaMapa[] {
  const filtroSexo = sexo ? "AND l.sexo = ?" : "";
  // O mapa NAO filtra por municipio nem quando pedido: um coropletico de um
  // poligono so nao e mapa. O parametro entra na assinatura para a rota poder
  // DESTACAR o selecionado, nao para esconder o resto.
  void codIbge;
  // A UF, ao contrario, recorta de verdade: um mapa de Minas e um mapa. E com
  // 2025 nacional, nao recortar devolveria o pais inteiro para quem pediu um
  // estado — ver a nota em `lacunaPorMunicipio`.
  const filtroUf = uf ? "AND m.uf = ?" : "";
  const parametros: (number | string)[] = sexo ? [ano, faixa, sexo] : [ano, faixa];
  if (uf) parametros.push(uf);

  return consultar<LinhaLacunaMapa>(
    `SELECT l.cod_ibge, m.nome, m.uf, l.ano_referencia,
            ${sexo ? "l.sexo" : "'ambos'"} AS sexo,
            l.faixa,
            ${SOMA_ESTRITA("l.pop_alvo")}      AS pop_alvo,
            ${SOMA_ESTRITA("l.vacinados_est")} AS vacinados_est,
            ${SOMA_ESTRITA("l.faltam_est")}    AS faltam_est,
            ${SOMA_ESTRITA("l.faltam_min")}    AS faltam_min,
            ${SOMA_ESTRITA("l.faltam_max")}    AS faltam_max,
            SUM(l.excesso_registro)            AS excesso_registro,
            ${PIOR_CONFIABILIDADE}             AS confiabilidade,
            MIN(l.metodo_calculo)              AS metodo_calculo,
            m.geometria
       FROM lacuna_vacinal l
       JOIN municipio m ON m.cod_ibge = l.cod_ibge
      WHERE l.ano_referencia = ? AND l.faixa = ? AND l.coorte_nascimento IS NULL
            ${filtroSexo} ${filtroUf}
      GROUP BY l.cod_ibge, l.ano_referencia, l.faixa
      ORDER BY m.nome`,
    parametros,
  );
}

/** As coortes de um município — para quem for planejar por série escolar. */
export function lacunaDoMunicipio(codIbge: number, ano: number, sexo: Sexo): LinhaLacuna[] {
  return consultar<LinhaLacuna>(
    `SELECT l.cod_ibge, m.nome, m.uf, l.ano_referencia, l.sexo, l.faixa,
            l.coorte_nascimento, l.pop_alvo, l.vacinados_est,
            l.faltam_est, l.faltam_min, l.faltam_max, l.excesso_registro,
            l.confiabilidade, l.metodo_calculo
       FROM lacuna_vacinal l
       JOIN municipio m ON m.cod_ibge = l.cod_ibge
      WHERE l.cod_ibge = ? AND l.ano_referencia = ? AND l.sexo = ?
        AND l.coorte_nascimento IS NOT NULL
      ORDER BY l.coorte_nascimento DESC`,
    [codIbge, ano, sexo],
  );
}


/* ------------------------------------------------------------------------- *
 * Anomalias, campanhas e entrada de fora — o que o microdado destravou.
 * ------------------------------------------------------------------------- */

export type LinhaAnomalia = {
  cod_ibge: number | null;
  nome: string | null;
  ano: number;
  tipo: string;
  severidade: string;
  valor: number | null;
  descricao: string;
  detectado_em: string;
};

/**
 * Achados sobre o proprio dado, nao alertas operacionais.
 *
 * A distincao importa: "faltou vacina no posto" exigiria dado que o projeto nao
 * tem. O que ha aqui e outra coisa — lugares onde o numero publicado nao pode
 * ser lido pelo valor de face, com a causa nomeada.
 */
export function listarAnomalias(
  ano: number,
  limite = 200,
  codIbge?: number | null,
): LinhaAnomalia[] {
  // Com municipio escolhido, a anomalia do ESTADO (fonte incompleta) continua
  // valendo — ela afeta aquele municipio tambem. Por isso `IS NULL OR`.
  const filtro = codIbge ? "AND (a.cod_ibge = ? OR a.cod_ibge IS NULL)" : "";
  const parametros: (number | string)[] = codIbge ? [ano, codIbge, limite] : [ano, limite];
  return consultar<LinhaAnomalia>(
    `SELECT a.cod_ibge, m.nome, a.ano, a.tipo, a.severidade, a.valor,
            a.descricao, a.detectado_em
       FROM anomalia a
       LEFT JOIN municipio m ON m.cod_ibge = a.cod_ibge
      WHERE a.ano <= ? ${filtro}
      ORDER BY CASE a.severidade WHEN 'critica' THEN 0 WHEN 'elevada' THEN 1 ELSE 2 END,
               a.ano DESC, ABS(COALESCE(a.valor, 0)) DESC
      LIMIT ?`,
    parametros,
  );
}

export function contarAnomalias(
  ano: number,
  codIbge?: number | null,
): { total: number; criticas: number } {
  const filtro = codIbge ? "AND (cod_ibge = ? OR cod_ibge IS NULL)" : "";
  const l = consultarUm<{ total: number; criticas: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN severidade = 'critica' THEN 1 ELSE 0 END) AS criticas
       FROM anomalia WHERE ano <= ? ${filtro}`,
    codIbge ? [ano, codIbge] : [ano],
  );
  return { total: l?.total ?? 0, criticas: l?.criticas ?? 0 };
}

export type LinhaEstrategia = {
  cod_ibge: number;
  nome: string;
  ano: number;
  estrategia: string;
  doses: number;
  pessoas: number;
  idade_min: number | null;
  idade_max: number | null;
};

/**
 * Doses por estrategia de vacinacao — o que sustenta a tela de Campanhas.
 *
 * `Rotina` e `Servico Privado` NAO sao campanha: a primeira e o calendario
 * correndo, a segunda e alcance que o municipio nao produziu. O filtro fica na
 * ROTA e nao aqui, para quem consultar poder ver o total tambem.
 */
export function dosesPorEstrategia(
  ano: number,
  estrategias?: string[],
  codIbge?: number | null,
  faixa?: string | null,
): LinhaEstrategia[] {
  const filtroFaixa = faixa ? "AND e.faixa = ?" : "";
  const filtro = estrategias?.length
    ? `AND e.estrategia IN (${estrategias.map(() => "?").join(",")})`
    : "";
  const filtroMunicipio = codIbge ? "AND e.cod_ibge = ?" : "";
  return consultar<LinhaEstrategia>(
    `SELECT e.cod_ibge, m.nome, e.ano, e.estrategia,
            SUM(e.doses) AS doses, SUM(e.pessoas) AS pessoas,
            MIN(e.idade_min) AS idade_min, MAX(e.idade_max) AS idade_max
       FROM doses_por_estrategia e
       JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? ${filtro} ${filtroMunicipio} ${filtroFaixa}
      GROUP BY e.cod_ibge, e.ano, e.estrategia
      ORDER BY doses DESC`,
    [
      ano,
      ...(estrategias ?? []),
      ...(codIbge ? [codIbge] : []),
      ...(faixa ? [faixa] : []),
    ],
  );
}

export type LinhaEntradaDeFora = {
  cod_ibge: number;
  nome: string;
  ano: number;
  doses_de_morador: number;
  doses_de_fora: number;
  doses_totais: number;
  fracao_de_fora: number | null;
};

export function entradaDeFora(
  ano: number,
  minimoDeDoses = 100,
  codIbge?: number | null,
): LinhaEntradaDeFora[] {
  // Com municipio escolhido, o minimo de doses sai do caminho: o filtro ja
  // reduziu a uma linha, e o piso existia so para o RANKING nao ser dominado
  // por municipio de dez doses.
  const filtro = codIbge ? "AND e.cod_ibge = ?" : "";
  const piso = codIbge ? 0 : minimoDeDoses;
  return consultar<LinhaEntradaDeFora>(
    `SELECT e.cod_ibge, m.nome, e.ano, e.doses_de_morador, e.doses_de_fora,
            e.doses_totais, e.fracao_de_fora
       FROM entrada_de_fora e
       JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.doses_totais >= ? ${filtro}
      ORDER BY e.fracao_de_fora DESC`,
    codIbge ? [ano, piso, codIbge] : [ano, piso],
  );
}


export type LinhaDosesPorFaixa = {
  faixa: string;
  estrategia: string;
  sexo: string;
  doses: number;
  pessoas: number;
};

/**
 * Doses por faixa etaria e estrategia — o recorte que NAO tem denominador.
 *
 * A faixa de 20 a 45 anos e de grupos especiais: pessoas vivendo com HIV,
 * transplantadas, em tratamento oncologico. Sao 426.895 doses so em Sao Paulo,
 * 12% do total — e cobertura ali NAO e calculavel, porque o denominador seria
 * o numero de pessoas com essas condicoes e nao existe estimativa publica.
 *
 * Entao a resposta e contagem, nunca percentual. Dividir por uma populacao
 * geral de 20 a 45 anos produziria uma "cobertura" perto de zero que nao
 * descreve nada — o denominador errado e pior que denominador nenhum.
 */
export function dosesPorFaixa(
  ano: number,
  faixa: string,
  codIbge?: number | null,
): LinhaDosesPorFaixa[] {
  const filtroMunicipio = codIbge ? "AND cod_ibge = ?" : "";
  return consultar<LinhaDosesPorFaixa>(
    `SELECT faixa, estrategia, sexo, SUM(doses) AS doses, SUM(pessoas) AS pessoas
       FROM doses_por_estrategia
      WHERE ano = ? AND faixa = ? ${filtroMunicipio}
      GROUP BY faixa, estrategia, sexo
      ORDER BY doses DESC`,
    codIbge ? [ano, faixa, codIbge] : [ano, faixa],
  );
}

export type LinhaEsquema = {
  iniciaram: number;
  completaram: number;
  so_primeira: number;
  com_segunda: number;
};

/**
 * Quantas pessoas iniciaram e quantas completaram o esquema vacinal.
 *
 * A tela de Doses mostrava 2a dose, esquema completo e abandono como `null`
 * porque o TabNet nunca extraiu a 2a dose. O microdado da RNDS tem: 672.187
 * doses de 2a dose em 9 a 14 anos.
 *
 * ## Por que NAO existe um campo "abandono" aqui
 *
 * "Quem tomou a 1a e nao tomou a 2a abandonou" era verdade ate 2023. Em 2024 o
 * calendario virou DOSE UNICA, e desde entao quem tem so uma dose registrada
 * como `Unica` esta completo. Chamar isso de abandono inventaria um problema
 * inexistente, e justamente no ano da campanha.
 *
 * Entao a camada devolve os grupos e deixa a leitura para quem sabe o regime:
 * `completaram` inclui quem tem `Unica`; `so_primeira` e quem tem 1a sem 2a e
 * sem `Unica` — que sob o regime antigo E abandono, e sob o novo pode ser
 * apenas registro com rotulo antigo.
 */
export function esquemaVacinal(
  ano: number,
  sexos: Sexo[],
  codIbge?: number | null,
): LinhaEsquema | null {
  const marcadores = sexos.map(() => "?").join(",");
  const filtro = codIbge ? "AND cod_ibge = ?" : "";
  const linha = consultarUm<LinhaEsquema>(
    `SELECT COALESCE(SUM(iniciaram), 0)   AS iniciaram,
            COALESCE(SUM(completaram), 0) AS completaram,
            COALESCE(SUM(so_primeira), 0) AS so_primeira,
            COALESCE(SUM(com_segunda), 0) AS com_segunda
       FROM esquema_vacinal
      WHERE ano = ? AND sexo IN (${marcadores}) ${filtro}`,
    codIbge ? [ano, ...sexos, codIbge] : [ano, ...sexos],
  );
  return linha && linha.iniciaram > 0 ? linha : null;
}
