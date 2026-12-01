/**
 * `GET /mapa/risco` — o mapa de cobertura em GeoJSON, com a malha junto.
 *
 * Sem `sexo`, o padrão é o feminino — e isso vai DECLARADO em
 * `metadados.sexo_explicito: false`. Sem essa marca, um mapa de cobertura
 * feminina passaria por mapa do município inteiro.
 */
import { Router } from "express";

import { META } from "../config.ts";
import { featureMapa } from "../apresentacao.ts";
import { mapaCobertura } from "../dados.ts";
import { dadoIndisponivel } from "../erros.ts";
import { queryMapa, validar } from "../validacao.ts";

export const rotasMapa = Router();

rotasMapa.get("/mapa/risco", (req, res) => {
  const q = validar(queryMapa, req.query);
  const sexo = q.sexo ?? "F";
  const linhas = mapaCobertura(q.ano, sexo, q.uf);

  if (linhas.length === 0) {
    throw dadoIndisponivel(`Não há cobertura calculada para ${q.uf} em ${q.ano}, sexo ${sexo}`);
  }

  res.type("application/geo+json").json({
    type: "FeatureCollection",
    metadados: {
      uf: q.uf,
      ano_referencia: q.ano,
      sexo,
      sexo_explicito: q.sexo !== undefined,
      faixa_etaria: "9-14",
      meta_percentual: META.metaPercentual,
      total_municipios: linhas.length,
      fonte: "TABNET",
      aviso:
        "cobertura_percentual PODE passar de 100 e não é truncada: ao montar a escala de cor, trate " +
        "acima de 100 como faixa própria, não como 'meta atingida'.",
    },
    features: linhas.map(featureMapa),
  });
});
