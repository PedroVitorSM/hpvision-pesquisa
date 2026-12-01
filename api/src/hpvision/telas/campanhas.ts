/**
 * Tela de Campanhas — `GET /campanhas`: ação dirigida, separada da rotina.
 *
 * Sai da estratégia de vacinação que o microdado registra em cada dose. Duas
 * estratégias NÃO são campanha e ficam de fora: `Rotina` é o calendário
 * correndo, e `Serviço Privado` é alcance que o município não produziu.
 * Chamar qualquer uma das duas de campanha esvaziaria a palavra.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { idDoMunicipio } from "../adaptadores.ts";
import { estrategiasDoTerritorio } from "../consultas.ts";
import { dataDaBase, procedencia, ressalvaDeAnoParcial, ressalvaDeLimite } from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { territorioDo } from "../resumos.ts";

export const telaCampanhas = Router();

const NAO_SAO_CAMPANHA = ["Rotina", "Serviço Privado"];

/** Quantas linhas a tela recebe: as maiores ações do recorte, não o país inteiro. */
const LIMITE = 200;

telaCampanhas.get("/campanhas", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimoMicrodado, META.anoMaximoLacuna);
  const ano = janela.referencia;

  const items = estrategiasDoTerritorio(ano, NAO_SAO_CAMPANHA, territorioDo(recorte), LIMITE).map((e) => ({
    id: `${e.cod_ibge}-${ano}-${e.estrategia}`,
    title: e.estrategia,
    municipalityId: idDoMunicipio(e.cod_ibge),
    municipalityLabel: `${e.nome} (${e.uf})`,
    // O microdado é agregado por ANO: o intervalo é o ano, e não datas que a
    // fonte não afirma.
    // Instante ao meio-dia de Brasília: data solta vira o dia anterior na tela.
    startsAt: dataDaBase(`${ano}-01-01`),
    endsAt: dataDaBase(
      ano === META.anoParcial ? `${ano}-${String(META.mesesDoAnoParcial).padStart(2, "0")}-31` : `${ano}-12-31`,
    ),
    location: `${e.nome} (${e.uf}) — ${e.doses.toLocaleString("pt-BR")} doses em ${e.pessoas.toLocaleString("pt-BR")} pessoas`,
    status: ano === META.anoParcial ? ("em-andamento" as const) : ("encerrada" as const),
  }));

  res.json({
    items,
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      ressalvaDeAnoParcial(ano),
      "Campanha é a estratégia registrada na dose; Rotina e Serviço Privado ficam de fora por não serem ação dirigida",
    ]),
  });
});
