/**
 * O SQL das telas do HPVISION (ver decisões/006).
 *
 * Três regras, as mesmas de `dados.ts`:
 *   - todo valor entra por parâmetro ligado (`?`); o único texto montado é a
 *     lista de `?` de um `IN (...)`, pelo TAMANHO da lista, nunca pelo valor;
 *   - nada é arredondado, truncado em 100% ou transformado em zero aqui — a
 *     camada devolve o que o banco tem, e a tela decide a apresentação;
 *   - todo recorte de território passa por `territorio()`, e só por ele.
 *
 * Toda consulta que junta a tabela de fatos com `municipio` usa o apelido `m`.
 */
import { META } from "../config.ts";
import { lacunaPorMunicipio, type Sexo } from "../dados.ts";
import { consultar, consultarUm } from "../db.ts";

/* -------------------------------------------------------------- recorte */

export type Territorio = { uf: string | null; municipio: number | null };

/** O trecho `AND ...` do território, com os parâmetros na ordem certa. */
function territorio(t: Territorio): { sql: string; params: unknown[] } {
  if (t.municipio !== null) return { sql: "AND m.cod_ibge = ?", params: [t.municipio] };
  if (t.uf !== null) return { sql: "AND m.uf = ?", params: [t.uf] };
  return { sql: "", params: [] };
}

const marcadores = (n: number) => new Array(n).fill("?").join(",");

/**
 * Guarda em memória o resultado das consultas pesadas.
 *
 * Seguro AQUI pelo mesmo motivo do cache de páginas em `db.ts`: o snapshot é
 * somente leitura e trocado por deploy, que reinicia o processo. Não existe
 * escrita que invalide o que foi guardado.
 *
 * O ganho é o mapa do país: a cobertura dos 5.570 municípios em dois anos
 * custava ~2 s por troca de indicador, sempre com a mesma resposta.
 *
 * Quem recebe o resultado NÃO pode alterá-lo — ele é compartilhado entre
 * requisições. Todas as telas copiam antes de ordenar ou filtrar.
 */
const MAXIMO_NO_CACHE = 400;
function guardado<A extends unknown[], R>(nome: string, consulta: (...args: A) => R): (...args: A) => R {
  const cache = new Map<string, R>();
  return (...args: A) => {
    const chave = JSON.stringify(args);
    const achado = cache.get(chave);
    if (achado !== undefined) {
      /* LRU de bolso: reler recoloca a chave no fim do `Map`, então a evicção
         abaixo preserva primeiro o que está quente (o aquecimento do boot custa
         ~19 s) e evapora o mais antigo. */
      cache.delete(chave);
      cache.set(chave, achado);
      return achado;
    }
    const resultado = consulta(...args);
    /* Teto MANTIDO com evicção FIFO, e não `clear()`: derrubar TUDO quando
       encheu era um botão que um adversário puxava em série — 400 chaves de
       município inexistente apagavam de uma vez as agregações caras do boot.
       Agora cada entrada nova evapora a mais antiga: o teto de memória é o
       mesmo, e o custo passa a ser o reprocesso de um item, não de todos. */
    while (cache.size >= MAXIMO_NO_CACHE) {
      cache.delete(cache.keys().next().value!);
    }
    cache.set(chave, resultado);
    void nome;
    return resultado;
  };
}

/**
 * `lacunaPorMunicipio` de `dados.ts`, com cache.
 *
 * `dados.ts` fica intocado (decisões/006); a versão com memória mora aqui e é
 * a que as telas usam. É a consulta mais cara do mapa do país: agrega 650 mil
 * linhas, e a primeira leitura, vinda de volume montado, levava ~18 s.
 */
export const lacunaPorMunicipioGuardada = guardado("lacunaPorMunicipio", lacunaPorMunicipio);

/* ----------------------------------------------------------- municípios */

export type LinhaMunicipioTela = {
  cod_ibge: number;
  nome: string;
  uf: string;
  pop_total: number | null;
  porte: string | null;
  regiao_imediata: string | null;
};

export const municipiosDoTerritorio = guardado(
  "municipiosDoTerritorio",
  (t: Territorio): LinhaMunicipioTela[] => {
    const f = territorio(t);
    return consultar<LinhaMunicipioTela>(
      `SELECT m.cod_ibge, m.nome, m.uf, m.pop_total, m.porte, m.regiao_imediata
         FROM municipio m
        WHERE 1 = 1 ${f.sql}
        ORDER BY m.nome`,
      f.params,
    );
  },
);

export function municipioDaTela(cod: number): LinhaMunicipioTela | null {
  return consultarUm<LinhaMunicipioTela>(
    `SELECT cod_ibge, nome, uf, pop_total, porte, regiao_imediata
       FROM municipio WHERE cod_ibge = ?`,
    [cod],
  );
}

/* ------------------------------------------ cobertura (2014 em diante) */

export type Soma = { doses: number | null; pop: number | null };

/**
 * De onde sai a cobertura de um ano (decisões/010).
 *
 * Até 2022, a série do TabNet (`cobertura`). De 2023 em diante, a contagem do
 * microdado da RNDS, que a base guarda na lacuna no nível de faixa — 9 a 14,
 * a mesma população-alvo da série antiga. As duas fontes respondem às mesmas
 * colunas sob o apelido `c`, e por isso as consultas abaixo servem para as duas.
 *
 * `tabela` e `doses` são nomes FIXOS, escritos aqui — nunca vindos de fora.
 * Por isso a interpolação é segura; o valor da faixa entra por parâmetro.
 */
type FonteDaCobertura = { tabela: string; doses: string; extra: string; params: unknown[] };

const TABNET: FonteDaCobertura = { tabela: "cobertura", doses: "c.doses_estimadas", extra: "", params: [] };
const MICRODADO: FonteDaCobertura = {
  tabela: "lacuna_vacinal",
  doses: "c.vacinados_est",
  // `coorte_nascimento IS NULL` é o nível de FAIXA; as linhas por coorte contariam cada pessoa duas vezes.
  extra: "AND c.faixa = ? AND c.coorte_nascimento IS NULL",
  params: ["9_14"],
};

const fonteDaCobertura = (ano: number): FonteDaCobertura => (ano <= META.anoMaximo ? TABNET : MICRODADO);

/** Os trechos de `[inicio, fim]` que cada fonte cobre, em ordem. */
function trechosDaCobertura(inicio: number, fim: number): Array<[number, number, FonteDaCobertura]> {
  const trechos: Array<[number, number, FonteDaCobertura]> = [
    [inicio, Math.min(fim, META.anoMaximo), TABNET],
    [Math.max(inicio, META.anoMaximo + 1), fim, MICRODADO],
  ];
  return trechos.filter(([a, b]) => a <= b);
}

/**
 * Doses e população por município num ano, somando os sexos pedidos.
 *
 * Soma de PESSOAS e de DOSES, nunca de percentual: a cobertura de "todos" é a
 * razão das somas, e não a média das duas coberturas.
 */
export const coberturaPorMunicipio = guardado(
  "coberturaPorMunicipio",
  (ano: number, sexos: Sexo[], t: Territorio): Map<number, Soma> => {
    const f = territorio(t);
    const s = fonteDaCobertura(ano);
    const linhas = consultar<{ cod_ibge: number } & Soma>(
      `SELECT c.cod_ibge, SUM(${s.doses}) AS doses, SUM(c.pop_alvo) AS pop
         FROM ${s.tabela} c JOIN municipio m ON m.cod_ibge = c.cod_ibge
        WHERE c.ano_referencia = ? ${s.extra} AND c.sexo IN (${marcadores(sexos.length)}) ${f.sql}
        GROUP BY c.cod_ibge`,
      [ano, ...s.params, ...sexos, ...f.params],
    );
    return new Map(linhas.map((l) => [l.cod_ibge, { doses: l.doses, pop: l.pop }]));
  },
);

/** A série anual do território (a curva do dashboard e da tela de cobertura). */
export function serieDeCobertura(
  inicio: number,
  fim: number,
  sexos: Sexo[],
  t: Territorio,
): Array<{ ano: number } & Soma> {
  const f = territorio(t);
  return trechosDaCobertura(inicio, fim).flatMap(([a, b, s]) =>
    consultar<{ ano: number } & Soma>(
      `SELECT c.ano_referencia AS ano, SUM(${s.doses}) AS doses, SUM(c.pop_alvo) AS pop
         FROM ${s.tabela} c JOIN municipio m ON m.cod_ibge = c.cod_ibge
        WHERE c.ano_referencia BETWEEN ? AND ? ${s.extra} AND c.sexo IN (${marcadores(sexos.length)}) ${f.sql}
        GROUP BY c.ano_referencia
        ORDER BY c.ano_referencia`,
      [a, b, ...s.params, ...sexos, ...f.params],
    ),
  );
}

/**
 * Por faixa do microdado (9 a 14 e 15 a 19), de 2023 em diante.
 *
 * É o que substitui a fatia por idade nesses anos: o microdado vem agrupado
 * por faixa, e não há idade simples para mostrar.
 */
export function coberturaPorFaixa(
  ano: number,
  sexos: Sexo[],
  t: Territorio,
): Array<{ faixa: string } & Soma> {
  const f = territorio(t);
  return consultar(
    `SELECT c.faixa, SUM(c.vacinados_est) AS doses, SUM(c.pop_alvo) AS pop
       FROM lacuna_vacinal c JOIN municipio m ON m.cod_ibge = c.cod_ibge
      WHERE c.ano_referencia = ? AND c.faixa IN (?, ?) AND c.coorte_nascimento IS NULL
            AND c.sexo IN (${marcadores(sexos.length)}) ${f.sql}
      GROUP BY c.faixa
      ORDER BY c.faixa = ? DESC`,
    [ano, "9_14", "15_19", ...sexos, ...f.params, "9_14"],
  );
}

/**
 * Uma fatia por idade (9 a 14) — e, junto, o ano de nascimento da coorte.
 *
 * Só TabNet (até 2022): o microdado não tem idade simples. Coortes e a aba
 * "Por idade" param ali.
 */
export function coberturaPorIdade(
  ano: number,
  sexos: Sexo[],
  t: Territorio,
): Array<{ idade: number; ano_nascimento: number } & Soma> {
  const f = territorio(t);
  return consultar(
    `SELECT c.idade_em_referencia AS idade, c.ano_nascimento,
            SUM(c.doses_estimadas) AS doses, SUM(c.pop_alvo) AS pop
       FROM cobertura c JOIN municipio m ON m.cod_ibge = c.cod_ibge
      WHERE c.ano_referencia = ? AND c.sexo IN (${marcadores(sexos.length)}) ${f.sql}
      GROUP BY c.idade_em_referencia, c.ano_nascimento
      ORDER BY c.idade_em_referencia`,
    [ano, ...sexos, ...f.params],
  );
}

export function coberturaPorSexo(ano: number, t: Territorio): Array<{ sexo: Sexo } & Soma> {
  const f = territorio(t);
  const s = fonteDaCobertura(ano);
  return consultar(
    `SELECT c.sexo, SUM(${s.doses}) AS doses, SUM(c.pop_alvo) AS pop
       FROM ${s.tabela} c JOIN municipio m ON m.cod_ibge = c.cod_ibge
      WHERE c.ano_referencia = ? ${s.extra} ${f.sql}
      GROUP BY c.sexo
      ORDER BY c.sexo`,
    [ano, ...s.params, ...f.params],
  );
}

/**
 * Por região imediata do IBGE dentro de uma UF; no país inteiro, por UF.
 *
 * Região imediata e não intermediária: é o recorte de planejamento regional da
 * saúde, e o que a tela chama de "região".
 */
export function coberturaPorRegiao(
  ano: number,
  sexos: Sexo[],
  uf: string | null,
): Array<{ rotulo: string } & Soma> {
  const agrupador = uf ? "m.regiao_imediata" : "m.uf";
  const s = fonteDaCobertura(ano);
  return consultar(
    `SELECT ${agrupador} AS rotulo, SUM(${s.doses}) AS doses, SUM(c.pop_alvo) AS pop
       FROM ${s.tabela} c JOIN municipio m ON m.cod_ibge = c.cod_ibge
      WHERE c.ano_referencia = ? ${s.extra} AND c.sexo IN (${marcadores(sexos.length)})
            ${uf ? "AND m.uf = ?" : ""}
      GROUP BY ${agrupador}
      ORDER BY rotulo`,
    uf ? [ano, ...s.params, ...sexos, uf] : [ano, ...s.params, ...sexos],
  );
}

/** Doses do ano civil na série do TabNet (1ª dose). Contagem, sem denominador. */
export function dosesDoAnoTabnet(ano: number, sexos: Sexo[], t: Territorio): number | null {
  const f = territorio(t);
  const imunos = sexos.map((s) => (s === "F" ? "HPV4_F" : "HPV4_M"));
  const l = consultarUm<{ doses: number | null }>(
    `SELECT SUM(d.quantidade) AS doses
       FROM doses_municipio_ano d JOIN municipio m ON m.cod_ibge = d.cod_ibge
      WHERE d.ano = ? AND d.imunobiologico IN (${marcadores(imunos.length)}) ${f.sql}`,
    [ano, ...imunos, ...f.params],
  );
  return l?.doses ?? null;
}

/* ------------------------------------------- microdado (2023 em diante) */

const SEXO_DO_MICRODADO = (sexos: Sexo[]) => sexos; // I (ignorado) nunca entra num filtro de sexo

/**
 * Doses por mês. `faixa = null` é TODAS as faixas: contagem de dose soma sem
 * problema entre faixas — ao contrário de cobertura, que só tem denominador
 * em 9 a 14 e 15 a 19.
 */
export function dosesPorMes(
  ano: number,
  faixa: string | null,
  sexos: Sexo[],
  t: Territorio,
): Array<{ mes: number; doses: number; pessoas: number }> {
  const f = territorio(t);
  const s = SEXO_DO_MICRODADO(sexos);
  return consultar(
    `SELECT d.mes, SUM(d.doses) AS doses, SUM(d.pessoas) AS pessoas
       FROM doses_por_mes d JOIN municipio m ON m.cod_ibge = d.cod_ibge
      WHERE d.ano = ? ${faixa ? "AND d.faixa = ?" : ""} AND d.sexo IN (${marcadores(s.length)}) ${f.sql}
      GROUP BY d.mes
      ORDER BY d.mes`,
    [ano, ...(faixa ? [faixa] : []), ...s, ...f.params],
  );
}

export type Esquema = { iniciaram: number; completaram: number; so_primeira: number; com_segunda: number };

export function esquemaDoTerritorio(ano: number, sexos: Sexo[], t: Territorio): Esquema | null {
  const f = territorio(t);
  const l = consultarUm<Esquema & { linhas: number }>(
    `SELECT COUNT(*) AS linhas,
            COALESCE(SUM(e.iniciaram), 0) AS iniciaram, COALESCE(SUM(e.completaram), 0) AS completaram,
            COALESCE(SUM(e.so_primeira), 0) AS so_primeira, COALESCE(SUM(e.com_segunda), 0) AS com_segunda
       FROM esquema_vacinal e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.sexo IN (${marcadores(sexos.length)}) ${f.sql}`,
    [ano, ...sexos, ...f.params],
  );
  // Sem linha nenhuma o recorte não tem microdado: é ausência, não zero.
  if (!l || l.linhas === 0) return null;
  return { iniciaram: l.iniciaram, completaram: l.completaram, so_primeira: l.so_primeira, com_segunda: l.com_segunda };
}

export function esquemaPorMunicipio(
  ano: number,
  sexos: Sexo[],
  t: Territorio,
): Array<{ cod_ibge: number; nome: string; uf: string } & Esquema> {
  const f = territorio(t);
  return consultar(
    `SELECT m.cod_ibge, m.nome, m.uf,
            SUM(e.iniciaram) AS iniciaram, SUM(e.completaram) AS completaram,
            SUM(e.so_primeira) AS so_primeira, SUM(e.com_segunda) AS com_segunda
       FROM esquema_vacinal e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.sexo IN (${marcadores(sexos.length)}) ${f.sql}
      GROUP BY m.cod_ibge`,
    [ano, ...sexos, ...f.params],
  );
}

export type EsquemaDaFaixa = Esquema & { faixa: string };

/**
 * Esquema por faixa etária (`9_14`, `15_19`), contado no microdado por pessoa. Devolve
 * `null` enquanto a base não tem a tabela `esquema_por_faixa`: ausência da medida, não
 * zero. A faixa é a da IDADE NA PRIMEIRA DOSE da pessoa.
 */
export function esquemaPorFaixa(ano: number, sexos: Sexo[], t: Territorio): EsquemaDaFaixa[] | null {
  const existe = consultarUm<{ n: number }>(
    "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'esquema_por_faixa'",
    [],
  );
  if (!existe || existe.n === 0) return null;
  const f = territorio(t);
  const linhas = consultar<EsquemaDaFaixa>(
    `SELECT e.faixa AS faixa,
            SUM(e.iniciaram) AS iniciaram, SUM(e.completaram) AS completaram,
            SUM(e.so_primeira) AS so_primeira, SUM(e.com_segunda) AS com_segunda
       FROM esquema_por_faixa e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.sexo IN (${marcadores(sexos.length)}) ${f.sql}
      GROUP BY e.faixa`,
    [ano, ...sexos, ...f.params],
  );
  return linhas.length > 0 ? linhas : null;
}

/**
 * População-alvo da faixa, pela tabela da lacuna — o denominador do microdado.
 *
 * `coorte_nascimento IS NULL` pega o nível de FAIXA; somar também as linhas por
 * coorte contaria cada pessoa duas vezes.
 */
export function popAlvoDaFaixa(
  ano: number,
  faixa: string,
  sexos: Sexo[],
  t: Territorio,
): number | null {
  const f = territorio(t);
  const l = consultarUm<{ pop: number | null }>(
    `SELECT SUM(l.pop_alvo) AS pop
       FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
      WHERE l.ano_referencia = ? AND l.faixa = ? AND l.coorte_nascimento IS NULL
            AND l.sexo IN (${marcadores(sexos.length)}) ${f.sql}`,
    [ano, faixa, ...sexos, ...f.params],
  );
  return l?.pop ?? null;
}

/** A lacuna somada do território: vacinados e população da faixa. */
export function lacunaDoTerritorio(
  ano: number,
  faixa: string,
  sexos: Sexo[],
  t: Territorio,
): { pop: number | null; vacinados: number | null } {
  const f = territorio(t);
  const l = consultarUm<{ pop: number | null; vacinados: number | null }>(
    `SELECT SUM(l.pop_alvo) AS pop, SUM(l.vacinados_est) AS vacinados
       FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
      WHERE l.ano_referencia = ? AND l.faixa = ? AND l.coorte_nascimento IS NULL
            AND l.sexo IN (${marcadores(sexos.length)}) ${f.sql}`,
    [ano, faixa, ...sexos, ...f.params],
  );
  return { pop: l?.pop ?? null, vacinados: l?.vacinados ?? null };
}

export function dosesPorFaixaDoTerritorio(
  ano: number,
  faixa: string,
  t: Territorio,
): Array<{ estrategia: string; sexo: string; doses: number; pessoas: number }> {
  const f = territorio(t);
  return consultar(
    `SELECT e.estrategia, e.sexo, SUM(e.doses) AS doses, SUM(e.pessoas) AS pessoas
       FROM doses_por_estrategia e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.faixa = ? ${f.sql}
      GROUP BY e.estrategia, e.sexo
      ORDER BY doses DESC`,
    [ano, faixa, ...f.params],
  );
}

/** Estratégias por município, SEM as que não são campanha (a rota escolhe). */
export function estrategiasDoTerritorio(
  ano: number,
  excluir: string[],
  t: Territorio,
  limite: number,
): Array<{ cod_ibge: number; nome: string; uf: string; estrategia: string; doses: number; pessoas: number }> {
  const f = territorio(t);
  return consultar(
    `SELECT m.cod_ibge, m.nome, m.uf, e.estrategia, SUM(e.doses) AS doses, SUM(e.pessoas) AS pessoas
       FROM doses_por_estrategia e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.estrategia NOT IN (${marcadores(excluir.length)}) ${f.sql}
      GROUP BY m.cod_ibge, e.estrategia
      ORDER BY doses DESC
      LIMIT ?`,
    [ano, ...excluir, ...f.params, limite],
  );
}

export type LinhaUnidade = {
  cnes: string;
  nome: string | null;
  cod_ibge: number;
  municipio: string;
  uf: string;
  tipo: string | null;
  natureza: string | null;
  doses_no_ano: number;
  pessoas_no_ano: number;
  ultimo_ano: number | null;
  fantasia: string | null;
  endereco: string | null;
  bairro: string | null;
  telefone: string | null;
};

/**
 * Toda unidade que aplicou HPV em algum ano da janela, com o que fez NO ANO.
 *
 * A unidade que parou aparece com zero no ano pedido e o último ano em que
 * registrou — é o que separa "sem registro" de "nunca existiu nesta base".
 */
export function unidadesDoTerritorio(
  anoInicial: number,
  ano: number,
  t: Territorio,
): LinhaUnidade[] {
  const f = territorio(t);
  /* O nome fantasia, o endereço e o telefone vêm do cadastro do CNES (etl/fontes/cnes_cadastro.py); sem a tabela, só a razão social. */
  const cad = consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'unidade_cadastro'")?.n === 1;
  return consultar<LinhaUnidade>(
    `SELECT u.cnes,
            ${cad ? "MAX(c.fantasia) AS fantasia, MAX(c.endereco) AS endereco, MAX(c.bairro) AS bairro, MAX(c.telefone) AS telefone," : "NULL AS fantasia, NULL AS endereco, NULL AS bairro, NULL AS telefone,"}
            MAX(CASE WHEN u.ano = ? THEN u.nome END) AS nome_no_ano,
            MAX(u.nome) AS nome,
            u.cod_ibge, m.nome AS municipio, m.uf,
            MAX(u.tipo) AS tipo, MAX(u.natureza) AS natureza,
            SUM(CASE WHEN u.ano = ? THEN u.doses ELSE 0 END)   AS doses_no_ano,
            SUM(CASE WHEN u.ano = ? THEN u.pessoas ELSE 0 END) AS pessoas_no_ano,
            MAX(u.ano) AS ultimo_ano
       FROM unidade_aplicadora u JOIN municipio m ON m.cod_ibge = u.cod_ibge
       ${cad ? "LEFT JOIN unidade_cadastro c ON c.cnes = u.cnes" : ""}
      WHERE u.ano BETWEEN ? AND ? ${f.sql}
      GROUP BY u.cnes, u.cod_ibge
      ORDER BY doses_no_ano DESC`,
    [ano, ano, ano, anoInicial, ano, ...f.params],
  );
}

export type LinhaAnomaliaTela = {
  cod_ibge: number | null;
  nome: string | null;
  ano: number;
  tipo: string;
  severidade: string;
  descricao: string;
  detectado_em: string;
};

/**
 * Anomalias até o ano, no território.
 *
 * A anomalia sem município (a de fonte incompleta, que vale para o estado)
 * continua aparecendo quando há município escolhido: ela afeta ele também.
 */
export function anomaliasDoTerritorio(ano: number, t: Territorio, limite: number): LinhaAnomaliaTela[] {
  const f = territorio(t);
  return consultar<LinhaAnomaliaTela>(
    `SELECT a.cod_ibge, m.nome, a.ano, a.tipo, a.severidade, a.descricao, a.detectado_em
       FROM anomalia a LEFT JOIN municipio m ON m.cod_ibge = a.cod_ibge
      WHERE a.ano <= ? AND (a.cod_ibge IS NULL OR (1 = 1 ${f.sql}))
      ORDER BY CASE a.severidade WHEN 'critica' THEN 0 WHEN 'elevada' THEN 1 ELSE 2 END,
               a.ano DESC, ABS(COALESCE(a.valor, 0)) DESC
      LIMIT ?`,
    [ano, ...f.params, limite],
  );
}

export function contarAnomaliasDoTerritorio(
  ano: number,
  t: Territorio,
): { total: number; criticas: number } {
  const f = territorio(t);
  const l = consultarUm<{ total: number; criticas: number | null }>(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN a.severidade = 'critica' THEN 1 ELSE 0 END) AS criticas
       FROM anomalia a LEFT JOIN municipio m ON m.cod_ibge = a.cod_ibge
      WHERE a.ano <= ? AND (a.cod_ibge IS NULL OR (1 = 1 ${f.sql}))`,
    [ano, ...f.params],
  );
  return { total: l?.total ?? 0, criticas: l?.criticas ?? 0 };
}

export function entradaDeForaDoTerritorio(
  ano: number,
  t: Territorio,
  minimoDeDoses: number,
): Array<{
  cod_ibge: number;
  nome: string;
  uf: string;
  doses_de_morador: number;
  doses_de_fora: number;
  doses_totais: number;
  fracao_de_fora: number | null;
}> {
  const f = territorio(t);
  // Com município escolhido, o piso sai do caminho: ele existia para o RANKING
  // não ser dominado por município de dez doses (mesma regra de `dados.ts`).
  const piso = t.municipio !== null ? 0 : minimoDeDoses;
  return consultar(
    `SELECT m.cod_ibge, m.nome, m.uf, e.doses_de_morador, e.doses_de_fora, e.doses_totais, e.fracao_de_fora
       FROM entrada_de_fora e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.doses_totais >= ? ${f.sql}
      ORDER BY e.fracao_de_fora DESC`,
    [ano, piso, ...f.params],
  );
}

/** A razão de registro do município, por sexo (ver `qualidade_registro`). */
export function qualidadeRegistroDoMunicipio(
  cod: number,
): Array<{ sexo: Sexo; razao_registro: number | null; classificacao: string | null }> {
  return consultar(
    "SELECT sexo, razao_registro, classificacao FROM qualidade_registro WHERE cod_ibge = ? ORDER BY sexo",
    [cod],
  );
}

/* ------------------------------------------------- população e procedência */

export function populacaoPorIdade(
  cod: number,
  ano: number,
  sexos: Sexo[],
): Array<{ idade: number; sexo: Sexo; quantidade: number }> {
  return consultar(
    `SELECT idade, sexo, SUM(quantidade) AS quantidade
       FROM populacao
      WHERE cod_ibge = ? AND ano = ? AND idade BETWEEN 9 AND 14 AND sexo IN (${marcadores(sexos.length)})
      GROUP BY idade, sexo
      ORDER BY idade`,
    [cod, ano, ...sexos],
  );
}

/** O ano mais recente com população para o município, até o pedido. */
export function anoDePopulacao(cod: number, ano: number): number | null {
  return (
    consultarUm<{ ano: number | null }>(
      "SELECT MAX(ano) AS ano FROM populacao WHERE cod_ibge = ? AND ano <= ?",
      [cod, ano],
    )?.ano ?? null
  );
}

export type LinhaProcedencia = {
  gerado_em: string;
  origem_do_insumo: string;
  ano_final: number;
  observacao: string;
};

export function procedenciaDaBase(): LinhaProcedencia | null {
  return consultarUm<LinhaProcedencia>(
    "SELECT gerado_em, origem_do_insumo, ano_final, observacao FROM procedencia LIMIT 1",
  );
}

/* ------------------------------------------------------------ relatórios */

export type LinhaCoorteDoRelatorio = {
  cod_ibge: number;
  nome: string;
  uf: string;
  ano_referencia: number;
  sexo: Sexo;
  ano_nascimento: number;
  idade_em_referencia: number;
  doses_estimadas: number;
  pop_alvo: number;
  cobertura_pct: number;
  acima_de_100: number;
  metodo_calculo: string;
};

/** Todas as coortes do território num ano — o corpo do CSV por coorte. */
export function coortesDoTerritorio(ano: number, uf: string | null): LinhaCoorteDoRelatorio[] {
  const f = territorio({ uf, municipio: null });
  return consultar<LinhaCoorteDoRelatorio>(
    `SELECT m.cod_ibge, m.nome, m.uf, c.ano_referencia, c.sexo, c.ano_nascimento,
            c.idade_em_referencia, c.doses_estimadas, c.pop_alvo, c.cobertura_pct,
            c.acima_de_100, c.metodo_calculo
       FROM cobertura c JOIN municipio m ON m.cod_ibge = c.cod_ibge
      WHERE c.ano_referencia = ? ${f.sql}
      ORDER BY m.uf, m.nome, c.sexo, c.idade_em_referencia`,
    [ano, ...f.params],
  );
}

/* ------------------------------------------------------------- qualidade */

export type ContagensDeQualidade = {
  total: number;
  acimaDe100: number;
  /** Recortes masculinos 2014–2016 que a fonte não tem (um por linha feminina). */
  masculinoAusente: number;
  /** Doses masculinas 2014–2016 descartadas por registrarem outro público. */
  dosesRejeitadas: number;
};

export function contagensDeQualidade(primeiroAnoMasculino: number): ContagensDeQualidade {
  const l = consultarUm<{ total: number; acima: number; ausente: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN cobertura_pct > 100 THEN 1 ELSE 0 END) AS acima,
            SUM(CASE WHEN sexo = 'F' AND ano_referencia < ? THEN 1 ELSE 0 END) AS ausente
       FROM cobertura`,
    [primeiroAnoMasculino],
  );
  const r = consultarUm<{ n: number }>(
    "SELECT COUNT(*) AS n FROM doses_municipio_ano WHERE imunobiologico = 'HPV4_M' AND ano < ?",
    [primeiroAnoMasculino],
  );
  return {
    total: l?.total ?? 0,
    acimaDe100: l?.acima ?? 0,
    masculinoAusente: l?.ausente ?? 0,
    dosesRejeitadas: r?.n ?? 0,
  };
}

/** Por ano: quantos recortes e quantos acima de 100% — a curva da qualidade. */
export function qualidadePorAno(): Array<{ ano: number; total: number; acima: number }> {
  return consultar(
    `SELECT ano_referencia AS ano, COUNT(*) AS total,
            SUM(CASE WHEN cobertura_pct > 100 THEN 1 ELSE 0 END) AS acima
       FROM cobertura GROUP BY ano_referencia ORDER BY ano_referencia`,
  );
}

/** Quantas linhas cada tabela-fonte tem — o "registros" da tela de fontes. */
export function registrosPorTabela(): Record<string, number> {
  const contar = (tabela: string) =>
    consultarUm<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabela}`)?.n ?? 0;
  // Nomes FIXOS, escritos aqui — nunca vindos de fora. Por isso a interpolação é segura.
  return {
    doses_municipio_ano: contar("doses_municipio_ano"),
    populacao: contar("populacao"),
    doses_por_mes: contar("doses_por_mes"),
    municipio: contar("municipio"),
  };
}


/**
 * Coortes de nascimento de 2023 em diante, contadas por pessoa no microdado (`esquema_por_coorte`).
 * Devolve `null` se a base ainda não tem a tabela. A população de cada coorte é a do denominador
 * (`populacao`, envelhecida do Censo 2022): a coorte nascida em A tem `ano - A` anos no ano de referência.
 * A coorte vem do microdado (idade − ano da dose) e tem ±1 ano de ambiguidade; "iniciaram" é um piso,
 * porque quem se vacinou antes de 2023 não tem identificador de pessoa e fica de fora.
 */
export function coortesDoMicrodado(
  ano: number,
  sexos: Sexo[],
  t: Territorio,
): Array<{
  coorte: number;
  idade: number;
  pop: number;
  iniciaram: number;
  completaram: number;
  so_primeira: number;
  com_segunda: number;
}> | null {
  const existe = consultarUm<{ n: number }>(
    "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'esquema_por_coorte'",
    [],
  );
  if (!existe || existe.n === 0) return null;
  const f = territorio(t);
  const pop = consultar<{ idade: number; pop: number }>(
    `SELECT p.idade AS idade, SUM(p.quantidade) AS pop
       FROM populacao p JOIN municipio m ON m.cod_ibge = p.cod_ibge
      WHERE p.ano = ? AND p.idade BETWEEN 9 AND 19 AND p.sexo IN (${marcadores(sexos.length)}) ${f.sql}
      GROUP BY p.idade`,
    [ano, ...sexos, ...f.params],
  );
  const esq = consultar<{
    coorte: number;
    iniciaram: number;
    completaram: number;
    so_primeira: number;
    com_segunda: number;
  }>(
    `SELECT e.coorte AS coorte, SUM(e.iniciaram) AS iniciaram, SUM(e.completaram) AS completaram,
            SUM(e.so_primeira) AS so_primeira, SUM(e.com_segunda) AS com_segunda
       FROM esquema_por_coorte e JOIN municipio m ON m.cod_ibge = e.cod_ibge
      WHERE e.ano = ? AND e.sexo IN (${marcadores(sexos.length)}) ${f.sql}
      GROUP BY e.coorte`,
    [ano, ...sexos, ...f.params],
  );
  const porCoorte = new Map(esq.map((e) => [e.coorte, e]));
  return pop
    .map((p) => {
      const coorte = ano - p.idade;
      const e = porCoorte.get(coorte);
      return {
        coorte,
        idade: p.idade,
        pop: p.pop,
        iniciaram: e?.iniciaram ?? 0,
        completaram: e?.completaram ?? 0,
        so_primeira: e?.so_primeira ?? 0,
        com_segunda: e?.com_segunda ?? 0,
      };
    })
    .sort((a, b) => a.coorte - b.coorte);
}
