/**
 * Tela de Anomalias — achados sobre o PRÓPRIO dado, não alertas operacionais.
 *
 *   GET /anomalias        `AnomalyOverview`
 *   GET /entrada-de-fora  doses aplicadas em quem mora em outro município
 *
 * "Faltou vacina no posto" exigiria dado que o projeto não tem. O que há aqui
 * são lugares onde o número publicado não pode ser lido pelo valor de face,
 * com a causa nomeada. Cobertura acima de 100% sozinha NÃO é anomalia nesta
 * base — é a norma, em milhares de recortes; só entra o excesso que a entrada
 * de fora não explica.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { idDoMunicipio, severidadeDaTela, tipoDaAnomalia } from "../adaptadores.ts";
import {
  anomaliasDoTerritorio,
  contarAnomaliasDoTerritorio,
  entradaDeForaDoTerritorio,
} from "../consultas.ts";
import { procedencia, ressalvaDeAnoParcial, ressalvaDeLimite } from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { territorioDo } from "../resumos.ts";

export const telaAnomalias = Router();

const LIMITE = 200;

telaAnomalias.get("/anomalias", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimo, META.anoMaximoLacuna);
  const territorio = territorioDo(recorte);

  const linhas = anomaliasDoTerritorio(janela.referencia, territorio, LIMITE);
  const contagem = contarAnomaliasDoTerritorio(janela.referencia, territorio);

  res.json({
    updatedAt: linhas[0]?.detectado_em ?? new Date().toISOString(),
    open: contagem.total,
    critical: contagem.criticas,
    // Não há fluxo de resolução para achado de dado: ele some quando a fonte
    // for corrigida e a base regenerada, não por clique.
    resolvedThisMonth: 0,
    anomalies: linhas.map((a) => ({
      id: `${a.cod_ibge ?? "uf"}-${a.ano}-${a.tipo}`,
      municipalityId: a.cod_ibge !== null ? idDoMunicipio(a.cod_ibge) : "",
      municipalityLabel: a.nome ?? "Estado",
      kind: tipoDaAnomalia(a.tipo),
      severity: severidadeDaTela(a.severidade),
      detectedAt: a.detectado_em,
      description: a.descricao,
      status: "aberta" as const,
    })),
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      `Achados detectados na base até ${janela.referencia}: queda de registro, denominador suspeito e dose em não residente`,
    ]),
  });
});

telaAnomalias.get("/entrada-de-fora", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimoMicrodado, META.anoMaximoLacuna);
  const linhas = entradaDeForaDoTerritorio(janela.referencia, territorioDo(recorte), 100);

  const dosesTotais = linhas.reduce((t, l) => t + l.doses_totais, 0);
  const dosesDeFora = linhas.reduce((t, l) => t + l.doses_de_fora, 0);

  res.json({
    ano: janela.referencia,
    dosesTotais,
    dosesDeFora,
    fracaoDeFora: dosesTotais > 0 ? dosesDeFora / dosesTotais : null,
    municipios: linhas.map((l) => ({
      municipalityId: idDoMunicipio(l.cod_ibge),
      name: l.nome,
      uf: l.uf,
      dosesDeMorador: l.doses_de_morador,
      dosesDeFora: l.doses_de_fora,
      dosesTotais: l.doses_totais,
      fracaoDeFora: l.fracao_de_fora,
    })),
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      ressalvaDeAnoParcial(janela.referencia),
      "Residência contra local de aplicação, no microdado: a dose de fora infla a cobertura de quem aplicou e reduz a de onde a pessoa mora. " +
        "Só entram municípios com ao menos 100 doses no ano",
    ]),
  });
});
