/**
 * Os endpoints no contrato do frontend HPVISION (`/api`).
 *
 * O que estes testes protegem, acima de tudo: que um recorte SEM dado devolva
 * `null` com o motivo escrito em `source` — nunca `0`, nunca um número
 * deslocado. É o inverso do mock do frontend, que aplica deltas fixos
 * (`primeira: +7`, `segunda: -8`) porque é placeholder assumido.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

const { criarApp } = await import("../src/app.ts");
const { abrirBanco, bancoDisponivel, fecharBanco } = await import("../src/db.ts");

let servidor: Server;
let base: string;

before(() => {
  abrirBanco();
  assert.ok(bancoDisponivel(), "rode `python3 etl/build_cobertura.py` antes dos testes");
  servidor = criarApp().listen(0);
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
after(() => {
  servidor.close();
  fecharBanco();
});

const pegar = async (caminho: string) => {
  const r = await fetch(`${base}${caminho}`);
  return { status: r.status, corpo: (await r.json()) as any };
};

/** O filtro que o frontend manda ao abrir, sem ninguém tocar em nada. */
const PADRAO = "periodo=2018-2025&uf=SP&faixaEtaria=todas&sexo=todos&dose=todas";
const FRANCA = "3516200";

describe("Erro no formato que o apiClient do frontend lê", () => {
  it("é { message, code } — não { erro, codigo }", async () => {
    const { status, corpo } = await pegar("/api/municipios/9999999?" + PADRAO);
    assert.equal(status, 404);
    assert.equal(typeof corpo.message, "string");
    assert.equal(typeof corpo.code, "string");
    assert.equal(corpo.erro, undefined);
  });

  it("a mensagem explicativa chega em `message`, onde o cliente a lê", async () => {
    const { corpo } = await pegar("/v1/municipios/3516200/cobertura?ano=2015&sexo=M");
    assert.equal(corpo.code, "DADO_INDISPONIVEL");
    assert.match(corpo.message, /não é cobertura zero/);
  });
});

describe("Filtro padrão do frontend (2018-2025, todos, todas)", () => {
  /*
   * Até 28/09/2026 a cobertura parava em 2022 e este teste cobrava o recorte.
   * A decisões/010 emendou o microdado da RNDS de 2023 em diante: o período
   * pedido cabe inteiro, e o que a resposta tem de DIZER passa a ser a troca
   * de método no meio da série.
   */
  it("cobre o período inteiro e diz que a fonte muda em 2023", async () => {
    const { status, corpo } = await pegar(`/api/cobertura?${PADRAO}`);
    assert.equal(status, 200);
    assert.equal(corpo.period, "2018 – 2025");
    assert.match(corpo.source, /TabNet\/PNI \(DATASUS\) até 2022 e microdado/);
    assert.match(corpo.source, /troca de método/);
    assert.deepEqual(
      corpo.history.map((p: any) => p.year),
      [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
    );
  });

  it("não extrapola: só observado, nada além do pedido", async () => {
    const { corpo } = await pegar(`/api/cobertura?${PADRAO}`);
    assert.ok(corpo.history.every((p: any) => p.year <= 2025 && p.predicted === false));
    assert.ok(corpo.history.every((p: any) => p.value !== null), "todo ano da janela tem numerador");
  });

  it("os anos antigos não mudam com a emenda (SP/2022 continua igual)", async () => {
    const { corpo: so2022 } = await pegar("/api/cobertura?periodo=2022-2022&uf=SP");
    const { corpo: comEmenda } = await pegar(`/api/cobertura?${PADRAO}`);
    const ponto = comEmenda.history.find((p: any) => p.year === 2022);
    assert.equal(ponto.value, so2022.coverage);
  });

  it("no país, 2026 existe (extrato nacional) — e é parcial", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2026-2026&uf=todos");
    assert.equal(corpo.period, "Até 2026");
    assert.ok(corpo.coverage !== null);
    assert.match(corpo.source, /parcial/);
  });

  it("em SP, 2026 existe — e é parcial", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2026-2026&uf=SP");
    assert.equal(corpo.period, "Até 2026");
    assert.ok(corpo.coverage !== null);
    assert.match(corpo.source, /parcial/);
  });
});

describe("Recorte sem dado devolve null com o motivo — nunca zero", () => {
  it("as tres faixas do calendario existem, e cada uma responde diferente", async () => {
    /*
     * O calendario tem tres publicos, e eles NAO sao o mesmo tipo de coisa:
     *
     * - 9 a 14: rotina. Cobertura calculavel.
     * - 15 a 19: campanha de resgate, de 2023 em diante. Cobertura calculavel.
     * - 20 a 45: grupos especiais (HIV, transplante, oncologia). Doses existem
     *   — 426.895 so em SP — e cobertura NAO e calculavel, porque o denominador
     *   seria o numero de pessoas com a condicao clinica.
     *
     * Este teste afirmava que 15-19 "nao existe na base". Deixou de ser verdade
     * quando o microdado da RNDS entrou, e enquanto ele afirmou isso a tela
     * apagava sobre um dado que existia.
     */
    const { corpo: resgate } = await pegar(
      "/api/lacuna?periodo=2026-2026&uf=SP&sexo=todos&faixaEtaria=15-19",
    );
    assert.equal(resgate.summary.faixa, "15_19");
    assert.ok(resgate.summary.faltam > 0, "a campanha de resgate tem lacuna calculavel");

    const { corpo: rotina } = await pegar(
      "/api/lacuna?periodo=2026-2026&uf=SP&sexo=todos&faixaEtaria=9-14",
    );
    assert.equal(rotina.summary.faixa, "9_14");
    assert.notEqual(rotina.summary.faltam, resgate.summary.faltam, "as faixas tem de diferir");

    // 20 a 45 devolve CONTAGEM, e diz explicitamente que nao ha cobertura.
    const { corpo: especial } = await pegar(
      "/api/doses-por-faixa?periodo=2026-2026&uf=SP&sexo=todos&faixaEtaria=20-45",
    );
    assert.ok(especial.doses > 0, "ha doses de 20 a 45 anos");
    assert.equal(especial.cobertura, null, "cobertura null EXPLICITO, nao ausente");
    assert.match(especial.source, /nao existe estimativa publica/);
  });

  it("2ª dose nunca foi extraída", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2018-2022&uf=SP&dose=segunda");
    assert.equal(corpo.coverage, null);
    assert.match(corpo.source, /2ª dose não foi extraída/);
  });

  it("recorte sem dado vem com `aviso` para a tela mostrar — e sem ele quando há dado", async () => {
    const { corpo: segunda } = await pegar("/api/cobertura?periodo=2025-2025&uf=todos&dose=segunda");
    assert.match(segunda.aviso, /1ª dose/);
    const { corpo: faixa } = await pegar("/api/cobertura?periodo=2025-2025&uf=todos&faixaEtaria=15-19");
    assert.match(faixa.aviso, /9 a 14 anos/);
    const { corpo: normal } = await pegar(`/api/cobertura?${PADRAO}`);
    assert.equal(normal.aviso, null);
  });

  it("masculino antes de 2017 não existe", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2014-2016&uf=SP&sexo=masculino");
    assert.equal(corpo.coverage, null);
    assert.match(corpo.source, /ausência de registro não é cobertura zero/);
  });

  it('"todos os sexos" antes de 2017 é só o feminino — e avisa', async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2015-2015&uf=SP&sexo=todos");
    assert.ok(corpo.coverage !== null);
    assert.match(corpo.source, /corresponde apenas ao feminino/);
  });

  it("UF sem dose diz o que tem e o que falta, em vez de 'fora do escopo'", async () => {
    /*
     * O exemplo era "Minas em 2022", e deixou de ser: em 18/09/2026 a serie
     * 2014-2022 virou nacional e Minas passou a ter 70,7% ali. O ano sem dose
     * fora de SP e DESCOBERTO, pelo mesmo motivo do teste de alcance abaixo —
     * um ano fixo e uma afirmacao sobre a base, e ela muda a cada download.
     *
     * E a lacuna, nao a cobertura: a serie da cobertura para em 2022, e ate
     * 2022 toda UF tem dose. No dia em que nenhum ano for estadual, nao ha UF
     * sem dose para testar — e isso nao e falha.
     */
    let estadual: number | null = null;
    for (const ano of [2023, 2024, 2025, 2026]) {
      const { corpo: v1 } = await pegar(`/v1/lacuna?ano=${ano}`);
      if (v1.metadados.ufs_alcancadas === 1) {
        estadual = ano;
        break;
      }
    }
    if (estadual === null) return;

    const { corpo } = await pegar(`/api/lacuna?periodo=${estadual}-${estadual}&uf=MG`);
    assert.equal(corpo.items.length, 0, "MG sem numerador nao devolve municipio de outra UF");
    assert.equal(corpo.summary, null, "sem municipio, sem resumo — nunca 'faltam 0'");

    // A mensagem era "o escopo do projeto e Sao Paulo". Virou falsa quando a
    // base ganhou os 5.571 municipios do Brasil com populacao do Censo: Minas
    // TEM municipio e denominador aqui. O que falta e DOSE — e, em 2022, os
    // extratos do microdado ainda sao so de SP.
    //
    // A diferenca nao e de redacao: "nao ha dado para MG" encerra o assunto,
    // "o denominador existe e o numerador nao" diz o que fazer para fechar.
    //
    // A frase agora carrega o ANO, e isso tambem e contrato: a ressalva deixou
    // de ser sobre a base e passou a ser sobre o recorte pedido.
    assert.match(corpo.source, new RegExp(`doses de ${estadual} ainda nao foram ingeridas`));
    assert.match(corpo.source, /denominador existe/);
  });

  it("a lacuna das telas devolve so a UF pedida", async () => {
    /*
     * `/api/lacuna` recebia a UF e nao repassava: com a lacuna nacional, "MG"
     * na barra devolvia os 5.570 municipios e o resumo do Brasil com o rotulo
     * de Minas. Medido em 19/09/2026.
     */
    const { corpo: minas } = await pegar("/api/lacuna?periodo=2025-2025&uf=MG");
    assert.ok(minas.items.length > 0, "MG tem lacuna em 2025");
    assert.ok(minas.items.every((m: any) => m.uf === "MG"), "so municipios de MG");

    const { corpo: pais } = await pegar("/api/lacuna?periodo=2025-2025&uf=todos");
    assert.ok(pais.items.length > minas.items.length, "'todos' continua sendo o pais");
  });

  it("o alcance do numerador muda com o ANO, e a resposta diz qual e", async () => {
    /*
     * A razao de a ressalva ser calculada em vez de escrita.
     *
     * Em 14/09/2026 o extrato nacional de 2025 entrou na base: aquele ano tem
     * numerador nos 27 estados, e 2023, 2024 e 2026 continuam sendo de Sao
     * Paulo. Uma frase em texto fixo — e havia tres delas — passaria a dizer
     * "o microdado foi ingerido so para Sao Paulo" sobre um ano em que nao foi.
     *
     * A cobertura nao serve para este teste: a serie dela para em 2022 por
     * construcao (`META.anoMaximo`), e pedir 2025 la devolve o recorte
     * truncado. Quem alcanca 2023-2026 e a lacuna, que tem outra fonte.
     *
     * E e a lacuna de `/v1`, nao a de `/api`: as duas existem e respondem
     * coisas diferentes. `/api/lacuna` e a das telas, que fala em `periodo` e
     * devolve `summary`; `/v1/lacuna` e a cientifica, que fala em `ano` e
     * devolve `metadados`. Os dois routers estao montados em `/api`, e o do
     * HPVISION vem primeiro — entao `/api/lacuna` NUNCA chega no cientifico.
     *
     * Este teste quebra no dia em que alguem voltar a declarar o alcance em vez
     * de derivar — que e o unico jeito de a plataforma nao afirmar hoje o que
     * era verdade ontem.
     */
    /*
     * E o teste cometia o proprio defeito que denuncia.
     *
     * Ele fixava "2024 ainda e so Sao Paulo". Em 15/09/2026 o extrato nacional
     * de 2024 entrou, e a assercao quebrou com `'BR' !== 'SP'` — nao porque a
     * API errou, mas porque o teste tinha DECLARADO o alcance de um ano em vez
     * de derivar, que e o mesmo pecado das tres frases fixas que este teste
     * existe para impedir.
     *
     * Agora ele verifica a RELACAO, que nao muda quando um ano e ingerido:
     * `uf` e "BR" exatamente quando o ano alcanca mais de uma UF. Um ano so
     * fica pinado, 2025, porque nacional nao volta a ser estadual.
     */
    for (const ano of [2023, 2024, 2025, 2026]) {
      const { corpo } = await pegar(`/v1/lacuna?ano=${ano}`);
      const { uf, ufs_alcancadas } = corpo.metadados;
      assert.equal(
        uf,
        ufs_alcancadas > 1 ? "BR" : "SP",
        `${ano} alcanca ${ufs_alcancadas} UF(s) e se declara ${uf}`,
      );
    }

    const { corpo: nacional } = await pegar("/v1/lacuna?ano=2025");
    assert.equal(nacional.metadados.uf, "BR", "2025 tem numerador no pais inteiro");
    assert.ok(
      nacional.metadados.ufs_alcancadas > 1,
      `esperava mais de uma UF em 2025, veio ${nacional.metadados.ufs_alcancadas}`,
    );

    /*
     * Mais UF alcancada tem de significar mais municipio com numerador.
     *
     * O ano estadual e DESCOBERTO, nao escrito. Ele ja foi o literal 2023 — e em
     * 18/09/2026 2023 virou nacional e este teste quebrou com `27 !== 1`, o
     * mesmo defeito que o bloco de cima tinha cometido com 2024. Um ano fixo
     * aqui e uma afirmacao sobre o estado da base, e ela muda a cada download.
     *
     * No dia em que nenhum ano for estadual, nao ha o que comparar — e isso nao
     * e falha.
     */
    let estadual: any = null;
    for (const ano of [2023, 2024, 2025, 2026]) {
      const { corpo } = await pegar(`/v1/lacuna?ano=${ano}`);
      if (corpo.metadados.ufs_alcancadas === 1) {
        estadual = corpo;
        break;
      }
    }
    if (estadual) {
      assert.ok(
        nacional.metadados.municipios_com_numerador >
          estadual.metadados.municipios_com_numerador,
        "o ano nacional alcanca mais municipios que o estadual",
      );
    }
  });

  it("o mapa da tela pinta os anos nacionais, e diz o alcance do ano pintado", async () => {
    /*
     * O `/api/mapa` lia todo pedido na janela da cobertura, que acaba em 2022.
     * "Faltam vacinar" e o indicador padrao da tela, e a lacuna vai ate 2026:
     * pedir 2024 ou 2025 voltava com ZERO municipios pintados, nos unicos anos
     * em que o pais inteiro tem numero. A API cientifica respondia 5.570.
     *
     * Sem ano fixo: os anos nacionais vem da propria resposta.
     */
    const { corpo: padrao } = await pegar("/api/mapa?periodo=2014-2026&uf=todos&indicador=lacuna");
    const { anosNacionais } = padrao.alcance;
    assert.ok(anosNacionais.length > 0, "a base tem ao menos um ano nacional");

    for (const ano of anosNacionais) {
      const { corpo } = await pegar(`/api/mapa?periodo=${ano}-${ano}&uf=todos&indicador=lacuna`);
      const pintadas = new Set(
        corpo.items.filter((i: any) => i.value !== null).map((i: any) => i.uf),
      );
      assert.ok(pintadas.size > 1, `${ano} e nacional e o mapa pintou ${pintadas.size} UF(s)`);
      assert.equal(corpo.alcance.ano, ano);
      assert.equal(corpo.alcance.nacional, true);
    }

    /*
     * O alcance fala do ano PINTADO, e as siglas dizem quais estados.
     *
     * A relacao vale para QUALQUER ano, nacional ou nao — por isso e conferida
     * em todos os que tem lacuna. O ano estadual ja foi o literal 2023, e deixou
     * de ser em 18/09/2026: agora ele e descoberto pela lista de anos nacionais
     * que a propria resposta traz.
     */
    for (const ano of [2023, 2024, 2025, 2026]) {
      const { corpo } = await pegar(`/api/mapa?periodo=${ano}-${ano}&uf=todos&indicador=lacuna`);
      assert.deepEqual(
        corpo.alcance.siglas,
        [...new Set(corpo.items.filter((i: any) => i.value !== null).map((i: any) => i.uf))].sort(),
        `${ano}: as siglas declaradas sao exatamente as UFs pintadas`,
      );
      assert.equal(
        corpo.alcance.nacional,
        anosNacionais.includes(ano),
        `${ano}: 'nacional' concorda com a lista de anos nacionais`,
      );
    }

    // A cobertura do país vai até o último ano nacional (decisões/010), e a resposta diz até onde vai.
    const { corpo: cobertura } = await pegar("/api/mapa?periodo=2014-2026&uf=todos&indicador=cobertura-atual");
    assert.equal(cobertura.alcance.ultimoAnoDoIndicador, 2026);
    assert.equal(cobertura.alcance.ano, 2026);
    assert.ok(cobertura.alcance.municipios > 5000, "2026 (parcial) pinta o país inteiro");
  });

  it("a fonte do numerador tambem e derivada, e nao carimbada", async () => {
    /*
     * O campo `fonte` de `/v1/lacuna` era o literal "TABNET" — irmao do `uf`
     * que era o literal "SP", na mesma funcao de metadados.
     *
     * Para 2014-2022 era verdade. De 2023 em diante a lacuna vem do microdado
     * da RNDS, e o TabNet esta FORA DO AR desde antes (reconferido em
     * 10/09/2026): a plataforma nomeava como procedencia uma fonte que nunca
     * teve aquele dado, no endpoint cujo proposito e dizer de onde vem cada
     * numero.
     *
     * O nome devolvido e o mesmo do catalogo de `/v1/metadados/fontes`, para
     * que seja possivel procurar a fonte a partir do metadado.
     */
    const { corpo: antigo } = await pegar("/v1/lacuna?ano=2022");
    assert.equal(antigo.metadados.fonte, "TABNET", "ate 2022 a serie e do snapshot do TabNet");

    const { corpo: novo } = await pegar("/v1/lacuna?ano=2024");
    assert.equal(novo.metadados.fonte, "RNDS_MICRODADO", "2023+ vem do microdado do PNI");

    // O nome tem de existir no catalogo — metadado que aponta para fonte
    // inexistente e tao ruim quanto metadado errado.
    const { corpo: catalogo } = await pegar("/v1/metadados/fontes");
    const nomes = catalogo.fontes.map((f: any) => f.nome);
    for (const ano of [2022, 2023, 2024, 2025, 2026]) {
      const { corpo } = await pegar(`/v1/lacuna?ano=${ano}`);
      assert.ok(
        nomes.includes(corpo.metadados.fonte),
        `${ano} declara fonte '${corpo.metadados.fonte}', que nao esta no catalogo`,
      );
    }
  });
});

describe("Cobertura — números conferidos", () => {
  it("SP/2022 por sexo reproduz o que o banco tem", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2022-2022&uf=SP&sexo=todos");
    const porSexo = Object.fromEntries(corpo.bySex.map((s: any) => [s.label, s.coverage]));
    assert.equal(porSexo.Feminino, 85.4);
    assert.equal(porSexo.Masculino, 47.3); // painel oficial: 47,37% — erro de 0,12pp
  });

  it("agrega por região imediata do IBGE (53 em SP)", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2022-2022&uf=SP&sexo=feminino");
    assert.equal(corpo.byRegion.length, 53);
    assert.ok(corpo.byRegion.every((r: any) => r.target === 90));
  });

  it("por idade, uma fatia para cada ano de 9 a 14 (até 2022, no TabNet)", async () => {
    const { corpo } = await pegar("/api/cobertura?periodo=2018-2022&uf=SP");
    assert.deepEqual(
      corpo.byAgeGroup.map((f: any) => f.label),
      ["9 anos", "10 anos", "11 anos", "12 anos", "13 anos", "14 anos"],
    );
  });

  it("de 2023 em diante, por faixa do microdado — e diz por quê", async () => {
    const { corpo } = await pegar(`/api/cobertura?${PADRAO}`);
    assert.deepEqual(
      corpo.byAgeGroup.map((f: any) => f.label),
      ["9 a 14 anos", "15 a 19 anos"],
    );
    assert.ok(corpo.byAgeGroup.every((f: any) => f.coverage !== null));
    assert.match(corpo.source, /agrupado por faixa/);
  });
});

describe("Municípios", () => {
  it("a UF filtra de verdade, e sem UF o padrao e Sao Paulo", async () => {
    // Enquanto a base era so SP, `uf` nao precisava restringir nada — nao havia
    // o que restringir. Com o Brasil dentro, a mesma consulta passou a devolver
    // 5.571 para quem pediu um estado. Filtro que nao filtra e pior que filtro
    // ausente.
    // `PADRAO` ja traz `uf=SP`; acrescentar outro `uf` deixaria DOIS na query e
    // `params.get` devolve o primeiro — foi assim que a primeira versao deste
    // teste "provou" que Minas tem 645 municipios.
    const SEM_UF = "periodo=2018-2025&faixaEtaria=todas&sexo=todos&dose=todas";

    const { corpo: sp } = await pegar(`/api/municipios?${SEM_UF}&uf=SP&tamanho=20`);
    assert.equal(sp.total, 645);
    assert.equal(sp.items.length, 20);
    assert.equal(sp.page, 1);

    const { corpo: mg } = await pegar(`/api/municipios?${SEM_UF}&uf=MG&tamanho=1`);
    assert.equal(mg.total, 853, "Minas tem 853 municipios");

    // Ausente cai em SP: e a unica UF com dose levantada, e abrir no Brasil
    // inteiro mostraria 4.926 municipios sem numerador.
    const { corpo: padrao } = await pegar(`/api/municipios?${SEM_UF}&tamanho=1`);
    assert.equal(padrao.total, 645);

    // `todos` e EXPLICITO e desliga o filtro — sem essa distincao nao havia
    // como pedir o pais.
    const { corpo: todos } = await pegar(`/api/municipios?${SEM_UF}&uf=todos&tamanho=1`);
    assert.equal(todos.total, 5571);
  });

  it("id é string de 7 dígitos — a chave de junção com o GeoJSON", async () => {
    const { corpo } = await pegar(`/api/municipios?${PADRAO}&tamanho=1`);
    assert.match(corpo.items[0].id, /^\d{7}$/);
  });

  it("traz a região imediata do IBGE", async () => {
    const { corpo } = await pegar(`/api/municipios/${FRANCA}?${PADRAO}`);
    assert.equal(corpo.immediateRegion, "Franca");
    assert.equal(corpo.ufName, "São Paulo");
  });

  it("Franca com sexo=feminino bate com o valor validado no Gate 2", async () => {
    const { corpo } = await pegar(`/api/municipios/${FRANCA}?periodo=2022-2022&uf=SP&sexo=feminino`);
    assert.equal(corpo.coverage, 69.6); // 69,57 arredondado à casa que a tela exibe
    assert.equal(corpo.targetPopulation, 12456);
  });

  it("risco e classificado pela regua da meta, e previsao continua fora da lista", async () => {
    const { corpo } = await pegar(`/api/municipios/${FRANCA}?${PADRAO}`);

    // Risco DEIXOU de ser null: a regua vive em `config.ts`, ancorada na meta
    // de 90% do PNI. Este teste afirmava o contrario porque, quando foi
    // escrito, nao havia onde ancorar.
    assert.ok(["baixo", "moderado", "elevado", "critico", null].includes(corpo.risk));
    if (corpo.coverage !== null && corpo.coverage <= 100) {
      assert.notEqual(corpo.risk, null, "cobertura valida tem de receber classificacao");
    }

    // A previsao continua fora da LISTA de municipios: ela e uma chamada ao
    // servico de inferencia por municipio, e paga-la 645 vezes para montar uma
    // pagina seria trocar a tela por uma espera.
    assert.equal(corpo.prediction, null);
  });

  it("busca por nome ignora acento", async () => {
    const { corpo } = await pegar(`/api/municipios/busca?${PADRAO}&termo=sao bernardo`);
    assert.ok(corpo.some((m: any) => m.name === "São Bernardo do Campo"));
  });

  it("município inexistente é 404 no formato do frontend", async () => {
    const { status, corpo } = await pegar(`/api/municipios/9999999?${PADRAO}`);
    assert.equal(status, 404);
    assert.equal(corpo.code, "MUNICIPIO_NAO_ENCONTRADO");
  });

  it("ordenação por cobertura joga município sem dado para o fim", async () => {
    const { corpo } = await pegar("/api/municipios?periodo=2016-2016&uf=SP&sexo=masculino&tamanho=645");
    // Em 2016 não há masculino: todos sem dado, nenhum vira 0.
    assert.ok(corpo.items.every((m: any) => m.coverage === null));
  });
});

describe("Coortes — o produto da Fase 2 exposto", () => {
  it("seis coortes, medidas na mesma idade", async () => {
    const { corpo } = await pegar(`/api/coortes?periodo=2022-2022&uf=SP&sexo=feminino&municipio=${FRANCA}`);
    assert.equal(corpo.cohorts.length, 6);
    assert.equal(corpo.referenceCoverage, 90);
    const c2008 = corpo.cohorts.find((c: any) => c.birthYear === 2008);
    assert.equal(c2008.firstDose, 76.5); // 76,46 na casa da tela
    assert.equal(c2008.status, "encerrada");
  });

  it("coorte ainda dentro da janela fica em-vacinacao", async () => {
    const { corpo } = await pegar(`/api/coortes?periodo=2022-2022&uf=SP&sexo=feminino&municipio=${FRANCA}`);
    assert.equal(corpo.cohorts.find((c: any) => c.birthYear === 2013).status, "em-vacinacao");
  });

  it("até 2022 a 2ª dose é null em todas (o TabNet nunca a trouxe)", async () => {
    const { corpo } = await pegar(`/api/coortes?periodo=2022-2022&uf=SP`);
    assert.ok(corpo.cohorts.length > 0);
    assert.ok(corpo.cohorts.every((c: any) => c.secondDose === null));
  });

  it("de 2023 em diante cada coorte traz 1ª dose, 2ª dose, esquema completo e só 1ª dose", async () => {
    const { corpo } = await pegar(`/api/coortes?periodo=2025-2025&uf=todos`);
    assert.ok(corpo.cohorts.length >= 6, "ao menos as seis coortes de 9 a 14 anos");
    for (const c of corpo.cohorts) {
      assert.ok(typeof c.firstDose === "number", `${c.birthYear}: 1ª dose`);
      assert.ok(typeof c.secondDose === "number", `${c.birthYear}: 2ª dose`);
      assert.ok(typeof c.completeSchedule === "number", `${c.birthYear}: esquema completo`);
      assert.ok(typeof c.onlyFirstDose === "number", `${c.birthYear}: só a 1ª dose`);
      assert.ok(c.targetPopulation > 0, `${c.birthYear}: população`);
    }
    assert.match(corpo.source, /±1 ano/);
  });

  it("a completude diz até que mês o país está completo, e o recorte fica entre 2014 e 2026", async () => {
    const { corpo } = await pegar(`/api/dados/completude`);
    assert.equal(corpo.anoInicial, 2014);
    assert.equal(corpo.anoFinal, 2026);
    assert.ok(corpo.ultimoMesComDado.ano >= 2026);
    assert.ok(Array.isArray(corpo.lacunas));
    const { corpo: fora } = await pegar(`/api/cobertura?periodo=1999-2040&uf=todos`);
    assert.match(fora.period, /2014|2026/);
  });
});

describe("Mapa e risco", () => {
  it("mapa devolve os 645 de SP com os limiares do indicador", async () => {
    const { corpo } = await pegar(`/api/mapa?${PADRAO}&indicador=cobertura-atual`);
    assert.equal(corpo.items.length, 645);
    assert.deepEqual(corpo.thresholds, [50, 65, 75, 85]);
  });

  it("indicadores que dependem de modelo devolvem valor null", async () => {
    for (const ind of ["cobertura-prevista", "risco", "variacao"]) {
      const { corpo } = await pegar(`/api/mapa?${PADRAO}&indicador=${ind}`);
      assert.ok(corpo.items.every((i: any) => i.value === null), ind);
    }
  });

  it("a distribuicao de risco fecha com o total de municipios", async () => {
    const { corpo } = await pegar(`/api/risco?${PADRAO}`);

    assert.ok(Array.isArray(corpo.distribution));
    const classificados = corpo.distribution.reduce(
      (t: number, f: any) => t + f.municipalities,
      0,
    );

    // Municipio sem classificacao e contado A PARTE, nunca distribuido entre as
    // faixas nem omitido. Distribuir inventaria classificacao; omitir faria a
    // soma nao fechar, e ninguem perceberia qual dos dois aconteceu.
    assert.equal(
      classificados + corpo.unclassified,
      corpo.total,
      "faixas + sem classificacao tem de dar o total",
    );
    assert.ok(corpo.unclassified > 0, "ha municipios acima de 100% que nao se classifica");
  });

  it("o ranking devolve TODOS os municipios, nao os 20 piores", async () => {
    const { corpo } = await pegar(`/api/risco?${PADRAO}`);

    // O corte em 20 era decisao da API sobre o que a tela pode mostrar — e ela
    // ja pagina. Pior: quem filtrava por um municipio fora do top 20 recebia
    // lista vazia, e o filtro parecia quebrado quando era o limite.
    assert.ok(corpo.ranking.length > 100);
    assert.ok(corpo.ranking[0].coverage <= corpo.ranking.at(-1).coverage);
  });

  it("cobertura acima de 100% NAO recebe risco", async () => {
    const { corpo } = await pegar(`/api/risco?${PADRAO}`);

    // Chamar cobertura inflada de "risco baixo" premiaria o erro de registro:
    // ali o numerador nao descreve a populacao daquele municipio.
    for (const m of corpo.ranking) {
      if (m.coverage !== null && m.coverage > 100) assert.equal(m.risk, null);
    }
  });
});

describe("Doses — a tela que depende da 2ª dose", () => {
  it("a 2a dose deixou de ser null, e 'abandono' continua sendo", async () => {
    const { corpo } = await pegar("/api/doses?periodo=2026-2026&uf=SP&sexo=todos&dose=todas");

    // A serie do TabNet nunca extraiu a 2a dose, e por isso este bloco
    // respondia `null`. O microdado da RNDS tem 672.187 doses de 2a em 9-14.
    assert.ok(corpo.firstDose !== null);
    assert.ok(corpo.secondDose !== null, "a 2a dose existe no microdado");
    assert.ok(corpo.completeSchedule !== null, "esquema completo e contavel");
    assert.ok(corpo.pessoasQueIniciaram > 0);
    assert.ok(corpo.pessoasQueCompletaram > 0);

    /*
     * `dropout` continua null DE PROPOSITO, e este teste protege isso.
     *
     * O campo pede "abandono entre doses". Ate 2023 era 1a menos 2a; em 2024 o
     * calendario virou DOSE UNICA, e quem tem uma dose registrada como `Unica`
     * esta COMPLETO. Preencher `dropout` com "so tomou a primeira" chamaria de
     * abandono quem esta em dia — inventaria um problema no ano da campanha.
     *
     * O numero bruto continua disponivel, com o rotulo que o descreve.
     */
    assert.equal(corpo.dropout, null);
    assert.ok(corpo.apenasPrimeiraDose !== null);
    assert.match(corpo.source, /DOSE UNICA/);
  });
});

describe("Proveniência e qualidade", () => {
  it("as cinco fontes, com limitações no texto", async () => {
    /*
     * Eram quatro, e faltava a que sustenta metade da base.
     *
     * `RNDS_MICRODADO` entrou porque lacuna, esquema vacinal e unidades saem
     * dele — e a tela de procedência listava quatro fontes que não explicavam
     * de onde vinham esses números. Numa plataforma que existe para declarar
     * origem, origem não declarada é o defeito mais caro que há.
     */
    const { corpo } = await pegar("/api/dados/fontes");
    assert.equal(corpo.length, 5);
    assert.deepEqual(
      corpo.map((f: any) => f.name),
      ["TABNET", "IBGE_SIDRA", "RNDS_MICRODADO", "IBGE_MALHAS", "PAINEL_MS"],
    );
    assert.ok(corpo.every((f: any) => f.description.includes("Limitações conhecidas")));
  });

  it("a base declara a própria cadeia de custódia, e a bandeira segue o rótulo", async () => {
    /*
     * Este teste já travou a afirmação CONTRÁRIA, e por três semanas.
     *
     * Ele exigia `origin: "SNAPSHOT_EXISTENTE"` e `isPrimaryDownload: false`,
     * porque o projeto acreditava que a série 2014-2022 não tinha vindo da
     * fonte primária. Em 18/09/2026 a consulta foi REFEITA no TabNet e voltou
     * com os mesmos números (ver `nosso/evidencia/tabnet-2026-09-18/`): o dado
     * sempre veio de download, e quem estava fora do ar era o caminho antigo.
     *
     * O que se trava agora não é o rótulo do dia, é a RELAÇÃO: a bandeira que a
     * tela lê tem de concordar com o rótulo gravado. Um `true` solto esconderia
     * a ressalva sem quebrar nada — e um `false` solto acusaria de não-primário
     * um dado que foi baixado e conferido.
     */
    const { corpo } = await pegar("/api/dados/procedencia");
    assert.ok(corpo.origin, "sem rótulo não há procedência");
    assert.equal(corpo.isPrimaryDownload, corpo.origin.startsWith("DOWNLOAD_"));
    assert.equal(corpo.finalYear, 2022);
    assert.ok(corpo.generatedAt, "sem data de geração a procedência não é rastreável");

    // A observação é o que a tela imprime palavra por palavra: precisa dizer de
    // onde veio e quando, não só nomear o rótulo.
    assert.match(corpo.note, /TabNet/);
    assert.match(corpo.note, /\d{2}\/\d{2}\/\d{4}/);
  });

  it("todo recorte diz o ENDEREÇO da fonte, e ele acompanha a série", async () => {
    /*
     * O rodapé do gráfico deixou de ser um parágrafo e virou um botão que abre
     * a origem. Para isso a resposta precisa carregar o endereço — e ele muda
     * com a série, na mesma fronteira de método que o resto do produto declara:
     * até 2022 o agregado do TabNet, de 2023 em diante o microdado.
     */
    const { corpo: ate2022 } = await pegar("/api/dashboard?periodo=2022-2022");
    assert.match(ate2022.sourceUrl, /tabnet\.datasus/);

    const { corpo: depois } = await pegar("/api/lacuna?periodo=2026-2026");
    assert.match(depois.sourceUrl, /opendatasus/);
  });

  it("qualidade conta o que é contável e declara o que não é", async () => {
    /*
     * Os numeros sao do PAIS desde 18/09/2026, quando a serie 2014-2022 virou
     * nacional. Os de Sao Paulo (58.050 / 12.392 / 11.610) continuam cobrados
     * em `etl/validacao.py`, recortados por codigo IBGE — e continuam iguais.
     */
    const { corpo } = await pegar("/api/dados/qualidade");
    assert.equal(corpo.total, 500907);
    assert.equal(corpo.inconsistent, 111098); // cobertura > 100%, medido
    assert.equal(corpo.missing, 100170); // masculino 2014-2016: 5.565 municipios x 6 idades x 3 anos
    assert.equal(corpo.rejected, 16710); // doses HPV4_M 2014-2016: 5.570 municipios x 3 anos
    assert.equal(corpo.duplicated, 0); // impossível pela chave primária
    assert.ok(corpo.issues.some((i: any) => i.field === "rejected"));
  });

  it("margem de erro municipal segue null até o Gate 2", async () => {
    const { corpo } = await pegar("/api/dados/margem-erro");
    assert.equal(corpo.municipal_pp, null);
    assert.match(corpo.motivo, /Gate 2/);
  });
});

describe("Sem modelo treinado", () => {
  it("/modelos/ativo declara ausência em vez de inventar métricas", async () => {
    const { corpo } = await pegar("/api/modelos/ativo");
    assert.deepEqual(corpo.metrics, []);
    assert.equal(corpo.updatedAt, null);
  });

  it("/predicoes projeta tendência epidemiológica com IC 95% quando sem modelo de ML", async () => {
    const { corpo } = await pegar(`/api/predicoes?${PADRAO}&municipio=${FRANCA}`);
    assert.ok(corpo.predicted !== null);
    assert.ok(corpo.delta !== null);
    assert.ok(corpo.current !== null);
    assert.ok(corpo.series.some((p: any) => p.predicted === true));
  });
});

describe("Endpoints sem fonte levantada", () => {
  /*
   * A lista encolheu, e é isso que se está afirmando.
   *
   * `/campanhas`, `/cenarios` e `/anomalias` ESTAVAM aqui. O microdado do PNI
   * destravou os três, e o teste passou a cobrar o contrário: que eles tragam
   * dado. Deixá-los na lista antiga faria a suíte proteger uma ausência que
   * deixou de ser verdade.
   *
   * `/unidades` SAIU: os 44 meses foram reingeridos com o CNES, e a tela passou
   * a ter dado. O teste virou o contrario — ele agora cobra que a unidade
   * exista e que a fonte diga o que "ativa" significa.
   *
   * `/relatorios` fica porque relatório é funcionalidade, não recorte de dado.
   */
  it("a rede de unidades vem do microdado, com o alcance declarado", async () => {
    const { corpo } = await pegar("/api/unidades?periodo=2026-2026");

    assert.ok(corpo.units.length > 1000, `unidades: ${corpo.units.length}`);
    assert.ok(corpo.dosesInPeriod > 0);

    // Toda unidade tem CNES, tipo traduzido e o texto original do cadastro —
    // e o texto original que permite conferir a traducao.
    for (const unidade of corpo.units.slice(0, 50)) {
      assert.ok(unidade.id.length > 0);
      assert.ok(unidade.kindLabel.length > 0);
      assert.ok(unidade.dosesInPeriod >= 0);
      // Pessoas nunca passam de doses: a mesma pessoa pode tomar duas.
      assert.ok(unidade.peopleInPeriod <= unidade.dosesInPeriod);
    }

    /*
     * "Ativa" aqui e sobre a DOSE, nao sobre o cadastro. A fonte tem de dizer
     * isso, senao quem le conclui que a plataforma sabe quais unidades estao
     * abertas — e ela nao sabe.
     */
    assert.match(corpo.source, /aplicou dose de HPV no ano/);

    /*
     * O ano pedido manda no estado. Em 2023, primeiro ano da serie, ninguem
     * pode ter parado ANTES — entao "sem registro" tem de ser zero. Foi assim
     * que o defeito apareceu: a versao anterior comparava o ultimo ano da
     * serie com o ano pedido e chamava de inativa quem estava vacinando.
     */
    const { corpo: primeiro } = await pegar("/api/unidades?periodo=2023-2023");
    assert.equal(primeiro.withoutRecords, 0);
    assert.ok(primeiro.active > 1000, `ativas em 2023: ${primeiro.active}`);
  });
});

describe("Relatorios produzem arquivo, nao aviso", () => {
  it("o catalogo lista so o formato que a API entrega", async () => {
    const { corpo } = await pegar("/api/relatorios");
    assert.ok(corpo.length > 0);

    // A tela oferecia PDF, XLSX e CSV, e o botao mostrava "o arquivo nao e
    // produzido". Tres formatos prometidos, nenhum entregue. Listar formato que
    // nao baixa e a mesma promessa vazia — o contrato so pode citar o que existe.
    for (const d of corpo) {
      assert.deepEqual(d.formats, ["csv"]);
      assert.ok(d.anoMaximo >= 2022, "todo relatorio declara ate onde vai");
      assert.equal(d.lastGeneratedAt, null, "nao ha historico; inventar data seria decoracao");
    }
  });

  it("gera CSV com procedencia dentro do arquivo", async () => {
    const resposta = await fetch(`${base}/api/relatorios/lacuna-por-municipio/arquivo?ano=2026`);
    assert.equal(resposta.status, 200);
    assert.match(resposta.headers.get("content-type") ?? "", /text\/csv/);
    assert.match(resposta.headers.get("content-disposition") ?? "", /attachment; filename=/);

    const texto = await resposta.text();
    const linhas = texto.split("\n");

    // Uma planilha sobrevive ao contexto em que foi baixada: vai por e-mail, e
    // aberta seis meses depois, e anexada a um oficio. Sem procedencia no corpo,
    // o numero chega sozinho e sem defesa.
    assert.match(linhas[0] ?? "", /HPVISION/);
    assert.ok(linhas.some((l) => l.startsWith("# Recorte:")));
    assert.ok(linhas.some((l) => l.startsWith("# Metodo:")));
    assert.ok(linhas.some((l) => /NUNCA zero/.test(l)));

    // BOM na frente: sem ele o Excel no Windows abre em ANSI e "Sao Paulo" vira
    // "SÃ£o Paulo".
    //
    // Conferido nos BYTES, nao no texto: `response.text()` decodifica como
    // UTF-8, e a especificacao manda REMOVER o BOM inicial nessa decodificacao.
    // Testar pelo texto dava falso negativo com o arquivo correto \u2014 foi o que
    // aconteceu na primeira versao deste teste.
    const cru = await fetch(`${base}/api/relatorios/lacuna-por-municipio/arquivo?ano=2026`);
    const bytes = new Uint8Array(await cru.arrayBuffer());
    assert.deepEqual([bytes[0], bytes[1], bytes[2]], [0xef, 0xbb, 0xbf]);

    const cabecalho = linhas.find((l) => l.startsWith("cod_ibge;"));
    assert.ok(cabecalho, "faltou a linha de cabecalho das colunas");
    assert.ok(linhas.length > 100, "deveria haver uma linha por municipio e recorte");
  });

  it("nunca escreve zero onde a medida nao existe", async () => {
    const resposta = await fetch(`${base}/api/relatorios/lacuna-por-municipio/arquivo?ano=2026`);
    const linhas = (await resposta.text()).split("\n");
    const inicio = linhas.findIndex((l) => l.startsWith("cod_ibge;"));
    const colunas = linhas[inicio]!.split(";");
    const iFaltam = colunas.indexOf("faltam");
    const iConf = colunas.indexOf("confiabilidade");

    // Onde a confiabilidade e INDETERMINADA, `faltam` tem de vir VAZIO — nao
    // zero. Zero numa planilha diz "nao falta ninguem", e alguem vai somar a
    // coluna sem ninguem por perto para explicar.
    const indeterminadas = linhas
      .slice(inicio + 1)
      .map((l) => l.split(";"))
      .filter((c) => c[iConf] === "INDETERMINADA");

    assert.ok(indeterminadas.length > 0, "deveria haver linhas indeterminadas em 2026");
    for (const c of indeterminadas) {
      assert.equal(c[iFaltam], "", "INDETERMINADA com numero e o defeito que o produto combate");
    }
  });

  it("nunca devolve arquivo de um ano que o recorte nao cobre", async () => {
    // A serie de coorte acaba em 2022. Pedir 2026 nao pode devolver planilha
    // vazia: arquivo vazio parece resposta.
    const resposta = await fetch(`${base}/api/relatorios/cobertura-por-coorte/arquivo?ano=2026`);
    assert.equal(resposta.status, 200);
    const texto = await resposta.text();
    assert.match(texto, /ano de referencia 2022/);
  });
});

describe("O que o microdado do PNI destravou", () => {
  it("/anomalias traz achado com causa nomeada, não alerta vazio", async () => {
    const { corpo } = await pegar(`/api/anomalias?${PADRAO}`);
    assert.ok(corpo.open > 0, "deveria haver anomalias detectadas");
    assert.ok(corpo.anomalies.length > 0);

    // Todo achado precisa dizer ONDE, DE QUE TIPO e POR QUÊ. Um alerta sem
    // causa nomeada é ruído com aparência de informação.
    for (const a of corpo.anomalies) {
      assert.ok(a.kind, "sem tipo");
      assert.ok(a.description.length > 40, "descrição curta demais para explicar a causa");
      assert.ok(a.severity, "sem severidade");
    }

    // Cobertura acima de 100% sozinha NÃO é anomalia nesta base: é a norma, e
    // são milhares de recortes. Só entra o excesso que a entrada de fora não
    // explica.
    const tipos = new Set(corpo.anomalies.map((a: any) => a.kind));
    assert.ok(!tipos.has("cobertura-acima-de-100"));
  });

  it("/campanhas separa ação dirigida de rotina", async () => {
    const { corpo } = await pegar(`/api/campanhas?${PADRAO}`);
    // A rota passou a devolver ENVELOPE, como todas as outras do recorte: a
    // procedência acompanha o dado em vez de faltar só aqui.
    assert.ok(Array.isArray(corpo.items));
    assert.ok(corpo.items.length > 0, "deveria haver campanhas");
    assert.equal(typeof corpo.source, "string");
    assert.equal(typeof corpo.period, "string");

    // Rotina é o calendário correndo, e serviço privado é alcance que o
    // município não produziu. Chamar qualquer um dos dois de campanha
    // esvaziaria a palavra.
    const titulos = new Set(corpo.items.map((c: any) => c.title));
    assert.ok(!titulos.has("Rotina"));
    assert.ok(!titulos.has("Serviço Privado"));
  });

  it("/cenarios declara premissa em vez de disfarçar previsão", async () => {
    const { corpo } = await pegar(`/api/cenarios?${PADRAO}`);
    assert.ok(corpo.series.length > 1);
    assert.ok(corpo.baselineCoverage !== null);

    // As três curvas partem do MESMO ponto observado: o que muda daí em diante
    // é premissa, não medida.
    const inicio = corpo.series[0];
    assert.equal(inicio.base, inicio.moderado);
    assert.equal(inicio.moderado, inicio.intensivo);

    // E a resposta precisa dizer que não é previsão — previsão com modelo,
    // versão e intervalo vive em /predicoes.
    assert.match(corpo.source, /NÃO são previsão/);
    assert.equal(corpo.assumptions.length, 3);
  });

  it("/entrada-de-fora conta residência contra aplicação", async () => {
    const { corpo } = await pegar(`/api/entrada-de-fora?${PADRAO}`);
    assert.ok(corpo.dosesTotais > 0);
    assert.ok(corpo.dosesDeFora > 0, "SP tem dose em não morador; zero seria suspeito");
    assert.ok(corpo.fracaoDeFora > 0 && corpo.fracaoDeFora < 1);

    for (const m of corpo.municipios) {
      assert.equal(
        m.dosesDeMorador + m.dosesDeFora,
        m.dosesTotais,
        "as duas parcelas precisam fechar o total",
      );
    }
  });
});
