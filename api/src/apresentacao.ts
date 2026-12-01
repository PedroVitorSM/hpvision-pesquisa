/**
 * Monta os corpos de resposta exatamente no formato de `api/openapi.yaml`.
 *
 * Duas regras que este arquivo existe para garantir:
 *   - `cobertura_percentual` NUNCA é truncada em 100. Valor acima de 100 é
 *     resultado válido e vai inteiro para o consumidor.
 *   - Toda resposta de dado carrega `fonte`. Misturar fato e estimativa sem
 *     rótulo é inaceitável em saúde pública.
 */
import { META } from "./config.ts";
import { EXTRAIDO_EM, MARGEM_ERRO_MUNICIPAL_PP } from "./fontes.ts";
import type { LinhaAgregada, LinhaCoorte, LinhaMunicipio, Sexo } from "./dados.ts";

/** Arredonda para 2 casas SEM truncar magnitude — 852,3% continua 852,3%. */
export function duasCasas(n: number): number {
  return Math.round(n * 100) / 100;
}

export function municipioResumo(m: Pick<LinhaMunicipio, "cod_ibge" | "nome" | "uf">) {
  return { codIbge: m.cod_ibge, nome: m.nome, uf: m.uf };
}

function qualidadeRegistro(linha: LinhaAgregada) {
  if (linha.classificacao_registro === null || linha.razao_registro === null) return null;
  return {
    razao_registro: duasCasas(linha.razao_registro),
    classificacao: linha.classificacao_registro,
    // Assimétrico de propósito: razão alta PROVA dose em não residente;
    // razão baixa não prova nada (saída para outro município é indistinguível
    // de baixa vacinação).
    entrada_de_nao_residentes: linha.classificacao_registro === "ENTRADA_DE_FORA",
  };
}

export function coberturaResposta(
  linha: LinhaAgregada,
  detalhamento?: LinhaCoorte[],
): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    municipio: municipioResumo({ cod_ibge: linha.cod_ibge, nome: linha.nome, uf: linha.uf }),
    ano_referencia: linha.ano_referencia,
    sexo: linha.sexo,
    doses_acumuladas_estimadas: duasCasas(linha.doses_estimadas),
    populacao_alvo: duasCasas(linha.pop_alvo),
    cobertura_percentual: duasCasas(linha.cobertura_pct),
    meta_percentual: META.metaPercentual,
    fonte: linha.fonte,
    regime: linha.regime,
    metodo_calculo: linha.metodo_calculo,
    margem_erro_estimada_pp: MARGEM_ERRO_MUNICIPAL_PP,
    porte: linha.porte,
    qualidade_registro: qualidadeRegistro(linha),
    extraido_em: EXTRAIDO_EM.tabnet,
  };

  if (detalhamento !== undefined) {
    corpo.detalhamento_por_idade = detalhamento.map((c) => ({
      idade: c.idade_em_referencia,
      ano_nascimento: c.ano_nascimento,
      doses_acumuladas_estimadas: duasCasas(c.doses_estimadas),
      populacao_alvo: duasCasas(c.pop_alvo),
      cobertura_percentual: duasCasas(c.cobertura_pct),
    }));
  }

  return corpo;
}

export function featureMapa(linha: LinhaAgregada & { geometria: string | null }) {
  let geometry: unknown = null;
  if (linha.geometria !== null) {
    try {
      geometry = JSON.parse(linha.geometria);
    } catch {
      geometry = null; // geometria corrompida não derruba o mapa inteiro
    }
  }

  return {
    type: "Feature" as const,
    geometry,
    properties: {
      cod_ibge: linha.cod_ibge,
      nome: linha.nome,
      // A propriedade carrega o sexo junto: um mapa sem essa etiqueta permite
      // ler cobertura masculina como se fosse a do município inteiro.
      sexo: linha.sexo,
      ano_referencia: linha.ano_referencia,
      cobertura_percentual: duasCasas(linha.cobertura_pct),
      abaixo_da_meta: linha.cobertura_pct < META.metaPercentual,
      porte: linha.porte,
      classificacao_registro: linha.classificacao_registro,
      fonte: linha.fonte,
    },
  };
}

export type { Sexo };
