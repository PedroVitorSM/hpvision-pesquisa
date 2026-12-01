/**
 * As três perguntas de cobertura do contrato `/v1` (`openapi.yaml`):
 *
 *   1. GET /municipios/:codIbge/cobertura         um município, um ano
 *   2. GET /cobertura                             todos os municípios de uma UF
 *   3. GET /municipios/:codIbge/serie-historica   as TRÊS leituras de evolução
 *
 * Os números conferidos pelos testes (Franca/2022 = 69,57% F e 34,68% M) são os
 * do Gate 2. Neste domínio o erro não estoura — ele devolve outro número
 * plausível —, e é por isso que eles estão travados em teste.
 */
import { Router } from "express";

import { META } from "../config.ts";
import { coberturaResposta, duasCasas, municipioResumo } from "../apresentacao.ts";
import {
  agregadoDoMunicipio,
  buscarMunicipio,
  coortesDoMunicipio,
  listarCobertura,
  serieCoorteIdadeFixa,
  serieDosesPorAno,
  serieIndicadorOficial,
} from "../dados.ts";
import { dadoIndisponivel, municipioNaoEncontrado } from "../erros.ts";
import {
  paramsCodIbge,
  queryCoberturaLista,
  queryCoberturaMunicipio,
  querySerieHistorica,
  validar,
} from "../validacao.ts";

export const rotasCobertura = Router();

/** Por que não há número — escrito para quem lê, nunca "sem dados". */
function motivoDaAusencia(ano: number, sexo: "F" | "M"): string {
  if (sexo === "M" && ano < META.primeiroAnoMasculino) {
    return (
      `Não há cobertura masculina para ${ano}: na fonte (TabNet, código 94) a vacinação masculina ` +
      `do público-alvo só começa em ${META.primeiroAnoMasculino}. Ausência de dado não é cobertura zero.`
    );
  }
  return `Não há cobertura calculada para ${ano}, sexo ${sexo}. Ausência de dado não é cobertura zero.`;
}

rotasCobertura.get("/municipios/:codIbge/cobertura", (req, res) => {
  const { codIbge } = validar(paramsCodIbge, req.params);
  const q = validar(queryCoberturaMunicipio, req.query);

  if (!buscarMunicipio(codIbge)) throw municipioNaoEncontrado(codIbge);

  const linha = agregadoDoMunicipio(codIbge, q.ano, q.sexo);
  if (!linha) throw dadoIndisponivel(motivoDaAusencia(q.ano, q.sexo));

  res.json(
    coberturaResposta(linha, q.detalhar_por_idade ? coortesDoMunicipio(codIbge, q.ano, q.sexo) : undefined),
  );
});

rotasCobertura.get("/cobertura", (req, res) => {
  const q = validar(queryCoberturaLista, req.query);
  const linhas = listarCobertura(q.ano, q.sexo, q.abaixo_da_meta, q.uf);

  res.json({
    uf: q.uf,
    ano_referencia: q.ano,
    faixa_etaria: q.faixa_etaria,
    ...(q.sexo ? { sexo: q.sexo } : {}),
    // Municípios DISTINTOS: sem filtro de sexo, `resultados` tem o dobro.
    total_municipios: new Set(linhas.map((l) => l.cod_ibge)).size,
    aviso_ranking:
      "Municípios com qualidade_registro.entrada_de_nao_residentes = true têm a cobertura inflada por dose " +
      "aplicada em quem mora em outro município, e ocupam o topo de um ranking ingênuo. Para comparar, " +
      "use a view ranking_vacinacao ou filtre por esse indicador.",
    resultados: linhas.map((l) => coberturaResposta(l)),
  });
});

rotasCobertura.get("/municipios/:codIbge/serie-historica", (req, res) => {
  const { codIbge } = validar(paramsCodIbge, req.params);
  const q = validar(querySerieHistorica, req.query);

  const municipio = buscarMunicipio(codIbge);
  if (!municipio) throw municipioNaoEncontrado(codIbge);

  const serie = serieCoorteIdadeFixa(codIbge, q.sexo, q.inicio, q.fim, q.idade_de_referencia).map(
    ({ cobertura_pct, ...resto }) => ({ ...resto, cobertura_percentual: duasCasas(cobertura_pct) }),
  );

  res.json({
    municipio: municipioResumo(municipio),
    sexo: q.sexo,
    janela: { inicio: q.inicio, fim: q.fim },
    meta_percentual: META.metaPercentual,
    por_coorte_idade_fixa: {
      idade_de_referencia: q.idade_de_referencia,
      // Só estes pontos são comparáveis entre si: medidos na mesma idade E com
      // a janela 9–14 inteira dentro do período com vacina.
      comparaveis: serie.filter((p) => p.completa && p.janela_observada_completa).length,
      serie,
    },
    indicador_oficial: serieIndicadorOficial(codIbge, q.sexo, q.inicio, q.fim).map((p) => ({
      ano_referencia: p.ano_referencia,
      cobertura_percentual: duasCasas(p.cobertura_pct),
      doses_acumuladas_estimadas: duasCasas(p.doses_estimadas),
      populacao_alvo: duasCasas(p.pop_alvo),
    })),
    doses_por_ano: serieDosesPorAno(codIbge, q.sexo, q.inicio, q.fim),
    fonte: "TABNET",
  });
});
