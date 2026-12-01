/**
 * Completude da base por mês — `GET /dados/completude`.
 *
 * Responde "até que mês há dado completo em todo o país?", calculado do dado:
 * um mês está COMPLETO quando tem registro nas 27 UFs e um volume de doses que
 * não destoa dos meses vizinhos (>= 50% da mediana dos seis anteriores). Um mês
 * ausente do extrato, ou só com parte das UFs, quebra a continuidade.
 *
 * `completoAte` é o último mês de uma sequência SEM buraco desde o primeiro mês
 * da série mensal. `ultimoMesComDado` pode ser posterior (parcial). As lacunas
 * internas (meses que não vieram no extrato) são listadas, para a tela dizer
 * exatamente o que falta em vez de esconder.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { consultar } from "../../db.ts";

export const telaCompletude = Router();

const NOMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const UFS_DO_PAIS = 27;

const rotulo = (ano: number, mes: number) => `${NOMES[mes - 1]}/${ano}`;
const chave = (ano: number, mes: number) => ano * 12 + (mes - 1);

telaCompletude.get("/dados/completude", (_req, res) => {
  const meses = consultar<{ ano: number; mes: number; ufs: number; doses: number }>(
    `SELECT p.ano AS ano, p.mes AS mes, COUNT(DISTINCT m.uf) AS ufs, SUM(p.doses) AS doses
       FROM doses_por_mes p JOIN municipio m ON m.cod_ibge = p.cod_ibge
      GROUP BY p.ano, p.mes ORDER BY p.ano, p.mes`,
  );
  if (meses.length === 0) {
    res.json({
      anoInicial: META.anoMinimo,
      anoFinal: META.anoMaximoLacuna,
      completoAte: null,
      ultimoMesComDado: null,
      lacunas: [],
      mensagem: "Sem série mensal na base.",
    });
    return;
  }

  /* Volume típico: o mês só conta como completo se não destoa do que vinha antes. */
  const mediana = (v: number[]) => {
    const o = [...v].sort((a, b) => a - b);
    return o.length === 0 ? 0 : o[Math.floor(o.length / 2)]!;
  };
  const completos = new Map<number, boolean>();
  meses.forEach((m, i) => {
    const anteriores = meses.slice(Math.max(0, i - 6), i).map((x) => x.doses);
    const piso = anteriores.length >= 3 ? 0.5 * mediana(anteriores) : 0;
    completos.set(chave(m.ano, m.mes), m.ufs >= UFS_DO_PAIS && m.doses >= piso);
  });

  const primeiro = meses[0]!;
  const ultimo = meses.at(-1)!;
  const lacunas: Array<{ ano: number; mes: number; rotulo: string; motivo: string }> = [];
  let completoAte: { ano: number; mes: number } | null = null;
  let corrente = chave(primeiro.ano, primeiro.mes);
  let sequenciaIntacta = true;
  while (corrente <= chave(ultimo.ano, ultimo.mes)) {
    const ano = Math.floor(corrente / 12);
    const mes = (corrente % 12) + 1;
    const presente = meses.some((m) => m.ano === ano && m.mes === mes);
    if (!presente) {
      lacunas.push({ ano, mes, rotulo: rotulo(ano, mes), motivo: "mês ausente do extrato" });
      sequenciaIntacta = false;
    } else if (!completos.get(corrente)) {
      lacunas.push({ ano, mes, rotulo: rotulo(ano, mes), motivo: "mês parcial (nem todas as UFs ou volume muito abaixo do normal)" });
      sequenciaIntacta = false;
    } else if (sequenciaIntacta) {
      completoAte = { ano, mes };
    }
    corrente++;
  }

  /* O último mês que, sozinho, está completo — mesmo havendo buraco antes dele. */
  const ultimoCompleto = [...meses].reverse().find((m) => completos.get(chave(m.ano, m.mes))) ?? null;

  res.json({
    anoInicial: META.anoMinimo,
    anoFinal: META.anoMaximoLacuna,
    primeiroMesDaSerieMensal: { ano: primeiro.ano, mes: primeiro.mes, rotulo: rotulo(primeiro.ano, primeiro.mes) },
    completoAte: completoAte ? { ...completoAte, rotulo: rotulo(completoAte.ano, completoAte.mes) } : null,
    ultimoMesCompleto: ultimoCompleto
      ? { ano: ultimoCompleto.ano, mes: ultimoCompleto.mes, rotulo: rotulo(ultimoCompleto.ano, ultimoCompleto.mes) }
      : null,
    ultimoMesComDado: { ano: ultimo.ano, mes: ultimo.mes, rotulo: rotulo(ultimo.ano, ultimo.mes) },
    ultimoMesEhParcial: !completos.get(chave(ultimo.ano, ultimo.mes)),
    lacunas,
  });
});
