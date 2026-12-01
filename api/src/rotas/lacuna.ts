/**
 * A lacuna no contrato científico `/v1`: quantas pessoas faltam, por município.
 *
 *   GET /lacuna?ano=&uf=&sexo=&faixa=          todos os municípios do recorte
 *   GET /municipios/:codIbge/lacuna?ano=&sexo=  as coortes de um município
 *
 * É irmã da `/api/lacuna` das telas, e as duas respondem coisas diferentes:
 * esta fala em `ano` e devolve `metadados`; a das telas fala em `periodo` e
 * devolve `summary`. Montadas as duas em `/api`, a das telas vem primeiro e
 * `/api/lacuna` nunca chega aqui.
 *
 * Os metadados são DERIVADOS a cada pergunta — alcance e fonte do numerador
 * mudam a cada download, e uma frase escrita mentiria no dia seguinte.
 */
import { Router } from "express";

import {
  alcanceDoNumerador,
  buscarMunicipio,
  fonteDoNumerador,
  lacunaDoMunicipio,
  lacunaPorMunicipio,
  type LinhaLacuna,
} from "../dados.ts";
import { municipioResumo } from "../apresentacao.ts";
import { municipioNaoEncontrado } from "../erros.ts";
import { paramsCodIbge, queryLacuna, queryLacunaMunicipio, validar } from "../validacao.ts";

export const rotasLacuna = Router();

const paraResultado = (l: LinhaLacuna) => ({
  municipio: municipioResumo(l),
  ano_referencia: l.ano_referencia,
  sexo: l.sexo,
  faixa: l.faixa,
  ...(l.coorte_nascimento !== undefined ? { coorte_nascimento: l.coorte_nascimento } : {}),
  populacao_alvo: l.pop_alvo,
  vacinados_estimados: l.vacinados_est,
  // INDETERMINADA sai `null` — nunca zero, que diria "não falta ninguém".
  faltam_estimado: l.confiabilidade === "INDETERMINADA" ? null : l.faltam_est,
  faltam_min: l.faltam_min,
  faltam_max: l.faltam_max,
  excesso_registro: l.excesso_registro,
  confiabilidade: l.confiabilidade,
  metodo_calculo: l.metodo_calculo,
});

rotasLacuna.get("/lacuna", (req, res) => {
  const q = validar(queryLacuna, req.query);
  const linhas = lacunaPorMunicipio(q.ano, q.sexo, q.faixa, null, q.uf ?? null);
  const alcance = alcanceDoNumerador(q.ano, q.uf ?? null);

  res.json({
    metadados: {
      ano_referencia: q.ano,
      faixa: q.faixa,
      sexo: q.sexo ?? "ambos",
      // "BR" exatamente quando o ano alcança mais de uma UF.
      uf: q.uf ?? (alcance.nacional ? "BR" : (alcance.siglas[0] ?? null)),
      ufs_alcancadas: alcance.ufs,
      siglas_alcancadas: alcance.siglas,
      municipios_com_numerador: alcance.municipios,
      // O nome é o mesmo do catálogo de `/metadados/fontes`.
      fonte: fonteDoNumerador(q.ano),
      total_municipios: linhas.length,
      unidade: "pessoas",
    },
    resultados: linhas.map(paraResultado),
  });
});

rotasLacuna.get("/municipios/:codIbge/lacuna", (req, res) => {
  const { codIbge } = validar(paramsCodIbge, req.params);
  const q = validar(queryLacunaMunicipio, req.query);

  const municipio = buscarMunicipio(codIbge);
  if (!municipio) throw municipioNaoEncontrado(codIbge);

  res.json({
    municipio: municipioResumo(municipio),
    ano_referencia: q.ano,
    sexo: q.sexo,
    fonte: fonteDoNumerador(q.ano),
    coortes: lacunaDoMunicipio(codIbge, q.ano, q.sexo).map(paraResultado),
  });
});
