/**
 * Tela de Unidades — `GET /unidades` (`HealthUnitOverview`).
 *
 * A rede é a que o MICRODADO mostra: toda unidade (CNES) que aplicou HPV em
 * algum ano desde 2023. "Ativa" é sobre a DOSE, não sobre o cadastro — a
 * plataforma não sabe quais postos estão abertos, só quais vacinaram.
 *
 * O ano pedido manda no estado. Em 2023, primeiro ano da série, ninguém pode
 * ter parado ANTES: "sem registro" é zero por construção.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { idDoMunicipio, tipoDaUnidade } from "../adaptadores.ts";
import { unidadesDoTerritorio } from "../consultas.ts";
import { procedencia, ressalvaDeAnoParcial, ressalvaDeLimite } from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { territorioDo } from "../resumos.ts";

export const telaUnidades = Router();

telaUnidades.get("/unidades", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimoMicrodado, META.anoMaximoLacuna);
  const ano = janela.referencia;

  const linhas = unidadesDoTerritorio(META.anoMinimoMicrodado, ano, territorioDo(recorte));
  const units = linhas.map((u) => {
    const ativa = u.doses_no_ano > 0;
    return {
      id: u.cnes,
      // O nome que a pessoa reconhece (fantasia do CNES); a razão social do microdado repete entre postos.
      name: u.fantasia ?? u.nome ?? `Estabelecimento ${u.cnes}`,
      legalName: u.nome,
      cnes: u.cnes,
      address: [u.endereco, u.bairro].filter(Boolean).join(" — ") || null,
      phone: u.telefone,
      municipalityId: idDoMunicipio(u.cod_ibge),
      municipalityLabel: `${u.municipio} (${u.uf})`,
      kind: tipoDaUnidade(u.tipo),
      // O texto do CNES como veio: é por ele que se confere a tradução.
      kindLabel: u.tipo ?? "NÃO INFORMADO NO CNES",
      nature: u.natureza ?? "Não informada",
      dosesInPeriod: u.doses_no_ano,
      // Pessoas nunca passam de doses; se a fonte trouxer o contrário, vale o teto.
      peopleInPeriod: Math.min(u.pessoas_no_ano, u.doses_no_ano),
      lastYear: u.ultimo_ano,
      status: ativa ? ("ativa" as const) : ("sem-registro" as const),
    };
  });

  const ativas = units.filter((u) => u.status === "ativa").length;

  res.json({
    updatedAt: new Date().toISOString(),
    active: ativas,
    withoutRecords: units.length - ativas,
    dosesInPeriod: units.reduce((t, u) => t + u.dosesInPeriod, 0),
    units,
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      ressalvaDeAnoParcial(ano),
      `Ativa é a unidade que aplicou dose de HPV no ano de ${ano}, segundo o microdado — não é o cadastro do CNES. ` +
        "Sem registro é a que aplicou em ano anterior da série e não aplicou neste",
    ]),
  });
});
