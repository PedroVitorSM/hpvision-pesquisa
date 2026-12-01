/**
 * Gate 3: as perguntas 1, 2 e 3 respondidas por HTTP real, com status code de
 * verdade e `fonte` em toda resposta de dado.
 *
 * Os números conferidos aqui são os mesmos do Gate 2 (Franca/2022 = 69,57% F e
 * 34,68% M). Se um refactor mudar a cobertura sem querer, o teste quebra —
 * que é o ponto: neste domínio o erro não estoura, ele devolve outro número
 * plausível.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

process.env.JWT_SECRET ??= "segredo-de-teste";

const { criarApp } = await import("../src/app.ts");
const { abrirBanco, bancoDisponivel, fecharBanco } = await import("../src/db.ts");

let servidor: Server;
let base: string;

before(() => {
  abrirBanco();
  assert.ok(
    bancoDisponivel(),
    "hpvision.sqlite não abriu — rode `python3 etl/build_cobertura.py` antes dos testes",
  );
  servidor = criarApp().listen(0);
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

after(() => {
  servidor.close();
  fecharBanco();
});

const pegar = async (caminho: string, init?: RequestInit) => {
  const r = await fetch(`${base}${caminho}`, init);
  const corpo = r.headers.get("content-type")?.includes("json") ? await r.json() : await r.text();
  return { status: r.status, corpo: corpo as any };
};

const FRANCA = 3516200;

describe("Pergunta 1 — cobertura de um município num ano", () => {
  it("Franca/2022 feminino bate com o valor validado no Gate 2", async () => {
    const { status, corpo } = await pegar(`/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=F`);
    assert.equal(status, 200);
    assert.equal(corpo.cobertura_percentual, 69.57);
    assert.equal(corpo.municipio.nome, "Franca");
    assert.equal(corpo.meta_percentual, 90);
  });

  it("Franca/2022 masculino bate com o valor validado no Gate 2", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=M`);
    assert.equal(corpo.cobertura_percentual, 34.68);
  });

  it("toda resposta de dado carrega fonte e método de cálculo", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=F`);
    assert.equal(corpo.fonte, "TABNET");
    assert.equal(corpo.metodo_calculo, "ALOCACAO_PROPORCAO_ESTADUAL_1A_DOSE");
    assert.equal(corpo.extraido_em, "2026-08-13");
  });

  it("margem de erro municipal é null enquanto o Gate 2 não for coletado", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=F`);
    assert.equal(corpo.margem_erro_estimada_pp, null);
  });

  it("detalhar_por_idade devolve as 6 coortes", async () => {
    const { corpo } = await pegar(
      `/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=F&detalhar_por_idade=true`,
    );
    assert.equal(corpo.detalhamento_por_idade.length, 6);
    assert.deepEqual(
      corpo.detalhamento_por_idade.map((d: any) => d.idade),
      [9, 10, 11, 12, 13, 14],
    );
  });

  it("cobertura acima de 100% NÃO é truncada", async () => {
    // Igarapava (divisa com MG) registra 1ªs doses em não residentes.
    const { corpo } = await pegar("/v1/municipios/3520103/cobertura?ano=2022&sexo=F");
    assert.ok(corpo.cobertura_percentual > 100, `esperado > 100, veio ${corpo.cobertura_percentual}`);
    assert.equal(corpo.qualidade_registro.entrada_de_nao_residentes, true);
  });

  it("masculino antes de 2017 é 404 explicado, nunca zero", async () => {
    const { status, corpo } = await pegar(`/v1/municipios/${FRANCA}/cobertura?ano=2015&sexo=M`);
    assert.equal(status, 404);
    assert.equal(corpo.code, "DADO_INDISPONIVEL");
    assert.match(corpo.message, /2017/);
  });

  it("município inexistente é 404", async () => {
    const { status, corpo } = await pegar("/v1/municipios/9999999/cobertura?ano=2022&sexo=F");
    assert.equal(status, 404);
    assert.equal(corpo.code, "MUNICIPIO_NAO_ENCONTRADO");
  });

  it("parâmetro fora do intervalo é 422, não 200 com erro no corpo", async () => {
    for (const url of [
      `/v1/municipios/${FRANCA}/cobertura?ano=2030&sexo=F`,
      `/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=X`,
      `/v1/municipios/${FRANCA}/cobertura?ano=2022`,
      "/v1/municipios/351620/cobertura?ano=2022&sexo=F",
    ]) {
      const { status, corpo } = await pegar(url);
      assert.equal(status, 422, url);
      assert.equal(corpo.code, "PARAMETRO_INVALIDO", url);
    }
  });
});

describe("Pergunta 2 — todos os municípios num ano", () => {
  it("devolve os 645 municípios de SP", async () => {
    const { status, corpo } = await pegar("/v1/cobertura?uf=SP&ano=2022&sexo=F");
    assert.equal(status, 200);
    assert.equal(corpo.total_municipios, 645);
    assert.equal(corpo.resultados.length, 645);
  });

  it("sem sexo, devolve os dois — 1.290 linhas para 645 municípios", async () => {
    const { corpo } = await pegar("/v1/cobertura?uf=SP&ano=2022");
    assert.equal(corpo.total_municipios, 645);
    assert.equal(corpo.resultados.length, 1290);
  });

  it("abaixo_da_meta filtra pelos que não chegaram a 90%", async () => {
    const { corpo } = await pegar("/v1/cobertura?uf=SP&ano=2022&sexo=F&abaixo_da_meta=true");
    assert.ok(corpo.resultados.every((r: any) => r.cobertura_percentual < 90));
    assert.ok(corpo.total_municipios < 645);
  });

  it("cada resultado leva o indicador de qualidade do registro junto", async () => {
    const { corpo } = await pegar("/v1/cobertura?uf=SP&ano=2022&sexo=F");
    const inflados = corpo.resultados.filter(
      (r: any) => r.qualidade_registro?.entrada_de_nao_residentes === true,
    );
    assert.ok(inflados.length > 0, "esperado ao menos um município com entrada comprovada");
    assert.ok(corpo.aviso_ranking.length > 0);
  });

  /*
   * Este teste afirmava que `uf=MG` era 422, com a mensagem "o escopo do
   * projeto e Sao Paulo". O escopo deixou de ser: a base tem os 5.571
   * municipios, com populacao-alvo do Censo 2022 e malha para todos.
   *
   * Recusar o parametro nunca foi a forma de dizer o que falta. 422 significa
   * "esse valor nao existe", e Minas existe — o que ela nao tem e DOSE. A
   * ressalva vai no corpo, junto do numero que ela qualifica; ver
   * `UF sem dose diz o que tem e o que falta` em hpvision.test.ts.
   *
   * O que continua sendo 422 e sigla que nao e unidade da federacao.
   */
  it("UF do Brasil é aceita; sigla inexistente é 422", async () => {
    const minas = await pegar("/v1/cobertura?uf=MG&ano=2022");
    assert.equal(minas.status, 200);

    const invalida = await pegar("/v1/cobertura?uf=XX&ano=2022");
    assert.equal(invalida.status, 422);
    assert.equal(invalida.corpo.code, "PARAMETRO_INVALIDO");
  });
});

describe("Pergunta 3 — evolução (as três séries)", () => {
  it("devolve as três séries nomeadas, nunca uma só", async () => {
    const { status, corpo } = await pegar(`/v1/municipios/${FRANCA}/serie-historica?sexo=F`);
    assert.equal(status, 200);
    assert.ok(corpo.por_coorte_idade_fixa);
    assert.ok(Array.isArray(corpo.indicador_oficial));
    assert.ok(Array.isArray(corpo.doses_por_ano));
  });

  it("a série por coorte mede todas na mesma idade e marca a censura à direita", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/serie-historica?sexo=F`);
    const serie = corpo.por_coorte_idade_fixa.serie;
    assert.equal(corpo.por_coorte_idade_fixa.idade_de_referencia, 14);
    for (const p of serie) {
      assert.equal(p.completa, p.idade_medida === 14);
    }
    // Coorte de 2008 aos 14 anos: valor do relatório de validação.
    const c2008 = serie.find((p: any) => p.ano_nascimento === 2008);
    assert.equal(c2008.cobertura_percentual, 76.46);
  });

  it("marca a censura à esquerda: coorte de 2000 teve 1 dos 6 anos de janela", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/serie-historica?sexo=F`);
    const serie = corpo.por_coorte_idade_fixa.serie;
    const c2000 = serie.find((p: any) => p.ano_nascimento === 2000);
    assert.equal(c2000.anos_de_oportunidade_observados, 1);
    assert.equal(c2000.janela_observada_completa, false);
    const c2005 = serie.find((p: any) => p.ano_nascimento === 2005);
    assert.equal(c2005.anos_de_oportunidade_observados, 6);
    assert.equal(c2005.janela_observada_completa, true);
    // Só as coortes de 2005 a 2008 são comparáveis entre si nesta janela.
    assert.equal(corpo.por_coorte_idade_fixa.comparaveis, 4);
  });

  it("o indicador oficial termina no mesmo valor da pergunta 1", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/serie-historica?sexo=F`);
    const ultimo = corpo.indicador_oficial.at(-1);
    assert.equal(ultimo.ano_referencia, 2022);
    assert.equal(ultimo.cobertura_percentual, 69.57);
  });

  it("doses masculinas anteriores a 2017 vão rotuladas como outro público", async () => {
    const { corpo } = await pegar(`/v1/municipios/${FRANCA}/serie-historica?sexo=M`);
    const antes = corpo.doses_por_ano.filter((d: any) => d.ano < 2017);
    assert.ok(antes.length > 0);
    assert.ok(antes.every((d: any) => d.fora_do_publico_alvo === true));
    assert.ok(corpo.doses_por_ano.filter((d: any) => d.ano >= 2017).every((d: any) => !d.fora_do_publico_alvo));
  });

  it("inicio maior que fim é 422", async () => {
    const { status } = await pegar(`/v1/municipios/${FRANCA}/serie-historica?sexo=F&inicio=2020&fim=2015`);
    assert.equal(status, 422);
  });
});

describe("Mapa", () => {
  it("devolve FeatureCollection com os 645 municípios e geometria", async () => {
    const { status, corpo } = await pegar("/v1/mapa/risco?uf=SP&ano=2022&sexo=F");
    assert.equal(status, 200);
    assert.equal(corpo.type, "FeatureCollection");
    assert.equal(corpo.features.length, 645);
    assert.ok(corpo.features.every((f: any) => f.geometry !== null));
  });

  it("cada feature diz de que sexo é o número que está pintando", async () => {
    const { corpo } = await pegar("/v1/mapa/risco?uf=SP&ano=2022&sexo=M");
    assert.equal(corpo.metadados.sexo, "M");
    assert.ok(corpo.features.every((f: any) => f.properties.sexo === "M"));
  });

  it("sem sexo, o padrão vai declarado em vez de implícito", async () => {
    const { corpo } = await pegar("/v1/mapa/risco?uf=SP&ano=2022");
    assert.equal(corpo.metadados.sexo, "F");
    assert.equal(corpo.metadados.sexo_explicito, false);
  });
});

describe("Predições (Fase 4 pendente)", () => {
  const corpoValido = JSON.stringify({ codIbge: FRANCA, ano_alvo: 2023, sexo: "F" });
  const json = { "content-type": "application/json" };

  it("sem token é 401", async () => {
    const { status, corpo } = await pegar("/v1/predicoes", {
      method: "POST",
      headers: json,
      body: corpoValido,
    });
    assert.equal(status, 401);
    assert.equal(corpo.code, "NAO_AUTENTICADO");
  });

  it("token com alg=none é recusado", async () => {
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const forjado = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: "x" })}.`;
    const { status } = await pegar("/v1/predicoes", {
      method: "POST",
      headers: { ...json, authorization: `Bearer ${forjado}` },
      body: corpoValido,
    });
    assert.equal(status, 401);
  });

  it("com token válido e sem modelo treinado, é 503 — nunca um número inventado", async () => {
    const jwt = (await import("jsonwebtoken")).default;
    const token = jwt.sign({ sub: "teste" }, process.env.JWT_SECRET!, { expiresIn: "5m" });
    const { status, corpo } = await pegar("/v1/predicoes", {
      method: "POST",
      headers: { ...json, authorization: `Bearer ${token}` },
      body: corpoValido,
    });
    assert.equal(status, 503);
    assert.equal(corpo.code, "MODELO_INDISPONIVEL");
  });
});

describe("Metadados e sistema", () => {
  it("/metadados/fontes declara as fontes com suas limitações", async () => {
    const { status, corpo } = await pegar("/v1/metadados/fontes");
    assert.equal(status, 200);
    const nomes = corpo.fontes.map((f: any) => f.nome);
    /* A quinta e o microdado da RNDS, de onde saem lacuna, esquema vacinal e
       unidades — ver a nota em `hpvision.test.ts`. */
    assert.deepEqual(nomes, [
      "TABNET",
      "IBGE_SIDRA",
      "RNDS_MICRODADO",
      "IBGE_MALHAS",
      "PAINEL_MS",
    ]);
    assert.ok(corpo.fontes.every((f: any) => f.limitacoes.length > 0));
    assert.equal(corpo.metodologia.margem_erro_municipal_pp, null);
  });

  it("/health responde o estado do banco", async () => {
    const { status, corpo } = await pegar("/health");
    assert.equal(status, 200);
    assert.equal(corpo.status, "ok");
    assert.equal(corpo.banco, "ok");
  });

  it("/metrics sai no formato do Prometheus e rotula pelo template da rota", async () => {
    await pegar(`/v1/municipios/${FRANCA}/cobertura?ano=2022&sexo=F`);
    const { status, corpo } = await pegar("/metrics");
    assert.equal(status, 200);
    assert.match(corpo, /# TYPE hpvision_requisicoes_total counter/);
    assert.match(corpo, /rota="\/v1\/municipios\/:codIbge\/cobertura"/);
    assert.match(corpo, /hpvision_banco_disponivel 1/);
  });

  it("rota inexistente é 404 no formato de erro do contrato", async () => {
    const { status, corpo } = await pegar("/v1/inexistente");
    assert.equal(status, 404);
    assert.ok(corpo.message && corpo.code);
  });
});
