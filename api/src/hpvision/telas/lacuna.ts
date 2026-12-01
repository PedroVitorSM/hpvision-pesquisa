/**
 * Tela de Lacuna — `GET /lacuna`: quantas PESSOAS faltam vacinar.
 *
 * Headcount, não percentual. Por isso "todos os sexos" soma F e M — somar
 * pessoas que faltam produz exatamente o que a pergunta pede, coisa que somar
 * dois percentuais nunca faria.
 *
 * A série vai de 2014 a 2026: até 2022 sai do TabNet, de 2023 em diante do
 * microdado. O alcance de cada ano é DERIVADO (`alcanceDoNumerador`), nunca
 * escrito — a base ganha estados a cada download.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { alcanceDoNumerador, anosComNumeradorNacional, type LinhaLacuna } from "../../dados.ts";
import { lacunaPorMunicipioGuardada } from "../consultas.ts";
import { idDoMunicipio, nomeDaUf } from "../adaptadores.ts";
import { procedencia, ressalvaDeAnoParcial, ressalvaDeLimite, ressalvaDeSexo } from "../procedencia.ts";
import { janelaDaSerie, lerRecorte, type Recorte } from "../recorte.ts";

export const telaLacuna = Router();

/** A faixa de 20 a 45 não tem lacuna: não existe denominador para ela. */
const faixaDaLacuna = (recorte: Recorte): "9_14" | "15_19" | null =>
  recorte.faixaBanco === "20_45" ? null : recorte.faixaBanco;

function paraLacuna(l: LinhaLacuna) {
  const indeterminada = l.confiabilidade === "INDETERMINADA";
  return {
    municipalityId: idDoMunicipio(l.cod_ibge),
    name: l.nome,
    uf: l.uf,
    popAlvo: l.pop_alvo ?? 0,
    vacinados: l.vacinados_est ?? 0,
    // INDETERMINADA não tem número — nunca 0 por conveniência.
    faltam: indeterminada ? null : l.faltam_est,
    faltamMin: l.faltam_min ?? 0,
    faltamMax: l.faltam_max ?? 0,
    excessoRegistro: l.excesso_registro ?? 0,
    confiabilidade: l.confiabilidade,
  };
}

/**
 * O porquê de uma UF sem município na lacuna daquele ano.
 *
 * "Não há dado para MG" encerra o assunto; "o denominador existe e o numerador
 * não" diz o que falta para fechar. A frase leva o ANO porque a ressalva é
 * sobre o recorte pedido, não sobre a base.
 */
function ressalvaDeUfSemDose(ano: number, uf: string): string {
  const alcance = alcanceDoNumerador(ano);
  const onde = alcance.siglas.length ? ` Em ${ano}, a base tem dose para: ${alcance.siglas.join(", ")}` : "";
  return (
    `As doses de ${ano} ainda nao foram ingeridas para ${nomeDaUf(uf)}: o denominador existe ` +
    `(populacao do Censo para todos os municipios), e o numerador ainda nao.${onde}`
  );
}

/**
 * "Todos os estados" num ano em que nem todos têm dose.
 *
 * O total de 2026 é só de São Paulo, e com o filtro em "todos" ele aparecia
 * como se fosse o do país. O número está certo; o rótulo é que prometia mais.
 */
function ressalvaDePaisIncompleto(ano: number, recorte: Recorte): string | null {
  if (recorte.uf !== null) return null;
  const alcance = alcanceDoNumerador(ano);
  if (alcance.ufs >= 27 || alcance.ufs === 0) return null;
  const nacionais = anosComNumeradorNacional();
  return (
    `Em ${ano}, só ${alcance.siglas.join(", ")} tem dose ingerida: o total é dessa(s) UF(s), não do país` +
    (nacionais.length ? `. O país inteiro está em ${nacionais.filter((a) => a >= META.anoMinimoMicrodado).join(", ")}` : "")
  );
}

telaLacuna.get("/lacuna", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimo, META.anoMaximoLacuna);
  const ano = janela.referencia;
  const faixa = faixaDaLacuna(recorte);
  const sexo = recorte.sexos.length === 1 ? recorte.sexos[0] : undefined;

  const linhas = faixa ? lacunaPorMunicipioGuardada(ano, sexo, faixa, recorte.municipio, recorte.uf) : [];
  const items = linhas.map(paraLacuna);

  const comNumero = items.filter((i) => i.faltam !== null);
  const summary =
    items.length === 0 || faixa === null
      ? null // sem município, sem resumo — nunca "faltam 0"
      : {
          faltam: comNumero.reduce((t, i) => t + (i.faltam ?? 0), 0),
          faltamMin: comNumero.reduce((t, i) => t + i.faltamMin, 0),
          faltamMax: comNumero.reduce((t, i) => t + i.faltamMax, 0),
          municipiosComNumero: comNumero.length,
          municipiosIndeterminados: items.length - comNumero.length,
          anoReferencia: ano,
          faixa,
          unidade: "pessoas" as const,
          anoIncompleto:
            ano === META.anoParcial
              ? { meses: META.mesesDoAnoParcial, aviso: ressalvaDeAnoParcial(ano)! }
              : null,
        };

  res.json({
    items,
    summary,
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      ressalvaDeSexo(recorte, ano),
      ressalvaDeAnoParcial(ano),
      faixa === null &&
        "A faixa de 20 a 45 anos é de grupos especiais (HIV, transplante, oncologia): não há população-alvo publicada, então não existe lacuna calculável",
      faixa === "15_19" && ano < META.anoMinimoMicrodado &&
        "A faixa de 15 a 19 anos é a campanha de resgate, de 2023 em diante: a série do TabNet nunca cobriu essas idades",
      items.length === 0 && faixa !== null && recorte.uf !== null && ressalvaDeUfSemDose(ano, recorte.uf),
      ressalvaDePaisIncompleto(ano, recorte),
      "Indeterminada é resposta, não erro: dose de não residente e cobertura acima de 100% empurram o número para lados opostos",
    ]),
  });
});
