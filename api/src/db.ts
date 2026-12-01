/**
 * Acesso ao snapshot `hpvision.sqlite` gerado por `etl/build_cobertura.py`.
 *
 * Duas decisões deliberadas:
 *
 * 1. O banco é aberto SOMENTE LEITURA. A API não tem como escrever nem por
 *    acidente nem por injeção — o processo não detém essa permissão.
 * 2. Na abertura, o schema é CONFERIDO (tabelas, views e contagens esperadas).
 *    "Falha silenciosa é o inimigo": um banco truncado responderia números
 *    plausíveis e errados. Melhor recusar na inicialização, alto e claro.
 */
import { DatabaseSync } from "node:sqlite";
import { config } from "./config.ts";
import { ErroApi } from "./erros.ts";

type Linha = Record<string, unknown>;

const TABELAS_ESPERADAS = [
  "municipio",
  "populacao",
  "doses_municipio_ano",
  "doses_uf_ano_idade",
  "cobertura",
  "qualidade_registro",
] as const;

const VIEWS_ESPERADAS = ["cobertura_9_14", "ranking_vacinacao"] as const;

const MUNICIPIOS_SP = 645;

let banco: DatabaseSync | null = null;
let motivoIndisponivel: string | null = null;

export function abrirBanco(): void {
  try {
    const db = new DatabaseSync(config.caminhoBanco, { readOnly: true });
    aquecerCache(db);
    conferirSchema(db);
    banco = db;
    motivoIndisponivel = null;
  } catch (e) {
    banco = null;
    motivoIndisponivel = e instanceof Error ? e.message : String(e);
    console.error(`[banco] indisponível: ${motivoIndisponivel}`);
  }
}

/**
 * Tamanho do cache de paginas do SQLite, em KiB (o sinal negativo diz "KiB",
 * e nao "paginas"). 256 MiB cobre o snapshot inteiro com folga.
 */
const CACHE_KIB = 256 * 1024;

/**
 * Poe a base na MEMORIA do processo, em vez de reler o disco a cada consulta.
 *
 * ## O que estava acontecendo
 *
 * A serie anual do pais — uma agregacao sobre 58.050 linhas, coisa de
 * milissegundos — levava **2.400 ms**, medidos e repetidos. Nao era a consulta:
 * era I/O. O plano usa `idx_cob_ano_sexo`, entao cada linha encontrada no
 * indice vira uma busca por rowid na tabela, e sao dezenas de milhares de
 * leituras de pagina espalhadas pelo arquivo. Com o cache padrao do SQLite (2
 * MiB) quase nenhuma delas e reaproveitada, e o arquivo e relido do zero a cada
 * chamada.
 *
 * O custo por leitura muda MUITO com onde o arquivo esta. A mesma consulta,
 * mesmo arquivo, medida no mesmo conteiner:
 *
 * | de onde | tempo |
 * |---|---|
 * | volume montado do host (Windows/Docker Desktop) | 2.400 ms |
 * | disco do proprio conteiner | 20 ms |
 * | volume montado, com este cache, apos a 1a consulta | 13 ms |
 *
 * ## Por que isto e seguro aqui, e nao seria em outro banco
 *
 * A base e um snapshot SOMENTE LEITURA, trocado por deploy — e deploy reinicia
 * o processo. Nao existe escrita para invalidar pagina em cache, nem o caso de
 * o dado mudar por baixo de uma pagina guardada. E os 58 MiB do arquivo cabem
 * inteiros no limite, entao o pior caso e a memoria do processo subir uma vez
 * e nunca mais.
 *
 * O `mmap_size` faz o mesmo trabalho por outro caminho, deixando o kernel
 * paginar o arquivo; ele nao substitui este cache porque num volume montado o
 * mapeamento cai de volta em leitura comum.
 */
function aquecerCache(db: DatabaseSync): void {
  db.exec(`PRAGMA cache_size = -${CACHE_KIB}`);
  /*
   * O `temp_store` na memoria e para as agregacoes: `GROUP BY` sobre coluna sem
   * indice util materializa em tabela temporaria, e escrever ESSA tabela no
   * mesmo volume lento anularia metade do ganho.
   */
  db.exec("PRAGMA temp_store = MEMORY");

  /*
   * Uma varredura de verdade, no boot, para NINGUEM pagar a primeira vez.
   *
   * O cache so ajuda a partir da segunda leitura da mesma pagina: sem isto, a
   * primeira pessoa a abrir o painel depois de um deploy ainda esperava os 2,4
   * s inteiros, e so a segunda via os 13 ms. Enchendo o cache aqui, o custo sai
   * do carregamento de uma tela e vai para a subida do processo, onde ninguem
   * esta esperando.
   *
   * `SUM` sobre coluna sem indice obriga a varredura da tabela inteira, que e
   * exatamente o que se quer: nao interessa o resultado, interessa que as
   * paginas fiquem em memoria. `cobertura` e a maior e a mais consultada;
   * `municipio` entra junto porque toda listagem faz junção com ela.
   */
  const inicio = performance.now();
  db.exec("SELECT SUM(doses_estimadas), SUM(pop_alvo) FROM cobertura");
  db.exec("SELECT COUNT(nome) FROM municipio");
  console.log(`[banco] cache aquecido em ${Math.round(performance.now() - inicio)} ms`);
}

function conferirSchema(db: DatabaseSync): void {
  const objetos = db
    .prepare("SELECT name, type FROM sqlite_master WHERE type IN ('table','view')")
    .all() as Array<{ name: string; type: string }>;

  const nomes = new Set(objetos.map((o) => o.name));
  const faltando = [...TABELAS_ESPERADAS, ...VIEWS_ESPERADAS].filter((t) => !nomes.has(t));
  if (faltando.length > 0) {
    throw new Error(`schema incompleto — faltam: ${faltando.join(", ")}. Rode etl/build_cobertura.py`);
  }

  /*
   * A guarda passou a conferir SAO PAULO, nao a tabela.
   *
   * Ela exigia 645 linhas em `municipio` e derrubou a API inteira quando a base
   * ganhou os 5.571 do Brasil — a premissa "a tabela e SP" deixou de valer no
   * dia em que a base virou nacional.
   *
   * O que continua valendo, e por isso continua sendo conferido: SP tem 645
   * municipios, e essa e a UF de onde vem a serie inteira. Se esse numero
   * mudar, alguma coisa se perdeu na carga.
   */
  const { n } = db
    .prepare("SELECT COUNT(*) AS n FROM municipio WHERE uf = 'SP'")
    .get() as { n: number };
  if (n !== MUNICIPIOS_SP) {
    throw new Error(`esperados ${MUNICIPIOS_SP} municípios de SP, encontrados ${n}`);
  }

  const { c } = db.prepare("SELECT COUNT(*) AS c FROM cobertura").get() as { c: number };
  if (c === 0) throw new Error("tabela cobertura está vazia");
}

export function bancoDisponivel(): boolean {
  return banco !== null;
}

export function estadoDoBanco(): "ok" | "indisponivel" {
  if (banco === null) return "indisponivel";
  try {
    banco.prepare("SELECT 1").get();
    return "ok";
  } catch {
    return "indisponivel";
  }
}

function exigirBanco(): DatabaseSync {
  if (banco === null) {
    throw new ErroApi(503, "BANCO_INDISPONIVEL", "Base de dados temporariamente indisponível");
  }
  return banco;
}

/** Toda consulta passa por aqui — sempre parametrizada, nunca string concatenada. */
export function consultar<T extends Linha>(sql: string, params: unknown[] = []): T[] {
  return exigirBanco().prepare(sql).all(...(params as never[])) as T[];
}

export function consultarUm<T extends Linha>(sql: string, params: unknown[] = []): T | null {
  const linha = exigirBanco().prepare(sql).get(...(params as never[]));
  return (linha as T | undefined) ?? null;
}

export function fecharBanco(): void {
  banco?.close();
  banco = null;
}
