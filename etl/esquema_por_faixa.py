"""
Esquema vacinal por FAIXA ETÁRIA, contado por pessoa no microdado do PNI.

## Por que existe

`esquema_vacinal` guarda quantas pessoas iniciaram e completaram o esquema por
município e sexo, mas SEM idade. A tela de Doses precisa do mesmo corte por faixa
(9 a 14 e 15 a 19 anos) — e esse corte só se faz no registro individual, nunca
repartindo o agregado, que seria inventar a divisão.

## O que conta

- A faixa é a da IDADE NA PRIMEIRA DOSE da pessoa dentro da janela (9 a 19 anos).
- "Completou" segue a regra de `microdado.esquema_por_municipio`: tem dose única,
  ou tem a 1ª e a 2ª. "Só a 1ª" é quem tem a 1ª e nenhuma das duas outras.
- O acumulado é o mesmo da tabela existente: tudo desde 2023 até o ano de referência.

## Como roda

    python etl/esquema_por_faixa.py --base data/processed/hpvision.sqlite \\
        --bruto data/bruto/pni --saida data/processed/hpvision.com-faixa.sqlite

A BASE DE ENTRADA NÃO É ALTERADA: o script copia a base para `--saida` e grava a
tabela `esquema_por_faixa` na cópia. Publicar é um passo à parte, depois de conferir
os totais (`--conferir` imprime a comparação com `esquema_vacinal`).
"""

from __future__ import annotations

import argparse
import shutil
import sqlite3
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from etl.transformacoes import microdado as tr_micro  # noqa: E402

ANO_INICIAL = 2023

CRIAR_TABELA = """
DROP TABLE IF EXISTS esquema_por_faixa;
CREATE TABLE esquema_por_faixa (
    cod_ibge    INTEGER NOT NULL, ano INTEGER NOT NULL, sexo TEXT NOT NULL,
    faixa       TEXT NOT NULL,
    iniciaram   INTEGER NOT NULL, completaram INTEGER NOT NULL,
    so_primeira INTEGER NOT NULL, com_segunda INTEGER NOT NULL,
    PRIMARY KEY (cod_ibge, ano, sexo, faixa)
);
DROP TABLE IF EXISTS esquema_por_coorte;
CREATE TABLE esquema_por_coorte (
    cod_ibge    INTEGER NOT NULL, ano INTEGER NOT NULL, sexo TEXT NOT NULL,
    coorte      INTEGER NOT NULL,
    iniciaram   INTEGER NOT NULL, completaram INTEGER NOT NULL,
    so_primeira INTEGER NOT NULL, com_segunda INTEGER NOT NULL,
    PRIMARY KEY (cod_ibge, ano, sexo, coorte)
);
"""


def esquema_por_faixa(conexao: sqlite3.Connection, ano_referencia: int) -> list[tuple]:
    """Uma linha por município, sexo e faixa: iniciaram, completaram, só 1ª, com 2ª."""
    unica = tr_micro.DOSE_QUE_COMPLETA_SOZINHA
    segunda = tr_micro.SEGUNDA_DOSE
    m_unica = ", ".join("?" for _ in unica)
    m_segunda = ", ".join("?" for _ in segunda)
    consulta = f"""
        WITH por_pessoa AS (
            SELECT cod_ibge_residencia AS cod_ibge,
                   sexo,
                   co_paciente,
                   MIN(idade_na_dose) AS idade_inicio,
                   MAX(CASE WHEN tipo_dose IN ({m_unica}) THEN 1 ELSE 0 END)   AS tem_unica,
                   MAX(CASE WHEN tipo_dose = '1ª Dose' THEN 1 ELSE 0 END)      AS tem_primeira,
                   MAX(CASE WHEN tipo_dose IN ({m_segunda}) THEN 1 ELSE 0 END) AS tem_segunda
              FROM dose_individual
             WHERE ano_dose <= ?
               AND cod_ibge_residencia IS NOT NULL
               AND sexo IN ('F', 'M')
               AND idade_na_dose BETWEEN 9 AND 19
             GROUP BY cod_ibge_residencia, sexo, co_paciente
        )
        SELECT cod_ibge, sexo,
               CASE WHEN idade_inicio <= 14 THEN '9_14' ELSE '15_19' END AS faixa,
               COUNT(*) AS iniciaram,
               SUM(CASE WHEN tem_unica = 1 OR (tem_primeira = 1 AND tem_segunda = 1)
                        THEN 1 ELSE 0 END) AS completaram,
               SUM(CASE WHEN tem_unica = 0 AND tem_primeira = 1 AND tem_segunda = 0
                        THEN 1 ELSE 0 END) AS so_primeira,
               SUM(tem_segunda) AS com_segunda
          FROM por_pessoa
         GROUP BY cod_ibge, sexo, faixa
    """
    parametros = (*unica, *segunda, ano_referencia)
    return [
        (l[0], ano_referencia, l[1], l[2], l[3], l[4], l[5], l[6])
        for l in conexao.execute(consulta, parametros)
    ]


def esquema_por_coorte(conexao: sqlite3.Connection, ano_referencia: int) -> list[tuple]:
    """Uma linha por município, sexo e COORTE DE NASCIMENTO (idade de 9 a 19 anos no ano de referência).

    A pessoa conta na coorte registrada no microdado (`coorte`). O acumulado é o mesmo da
    tabela por faixa: tudo desde 2023 até o ano de referência. Antes de 2023 não há ID de pessoa,
    então para coortes mais velhas "completaram" é um piso: doses anteriores não entram.
    """
    unica = tr_micro.DOSE_QUE_COMPLETA_SOZINHA
    segunda = tr_micro.SEGUNDA_DOSE
    m_unica = ", ".join("?" for _ in unica)
    m_segunda = ", ".join("?" for _ in segunda)
    consulta = f"""
        WITH por_pessoa AS (
            SELECT cod_ibge_residencia AS cod_ibge,
                   sexo,
                   co_paciente,
                   MIN(coorte) AS coorte,
                   MAX(CASE WHEN tipo_dose IN ({m_unica}) THEN 1 ELSE 0 END)   AS tem_unica,
                   MAX(CASE WHEN tipo_dose = '1ª Dose' THEN 1 ELSE 0 END)      AS tem_primeira,
                   MAX(CASE WHEN tipo_dose IN ({m_segunda}) THEN 1 ELSE 0 END) AS tem_segunda
              FROM dose_individual
             WHERE ano_dose <= ?
               AND cod_ibge_residencia IS NOT NULL
               AND sexo IN ('F', 'M')
               AND coorte IS NOT NULL
             GROUP BY cod_ibge_residencia, sexo, co_paciente
        )
        SELECT cod_ibge, sexo, coorte,
               COUNT(*) AS iniciaram,
               SUM(CASE WHEN tem_unica = 1 OR (tem_primeira = 1 AND tem_segunda = 1)
                        THEN 1 ELSE 0 END) AS completaram,
               SUM(CASE WHEN tem_unica = 0 AND tem_primeira = 1 AND tem_segunda = 0
                        THEN 1 ELSE 0 END) AS so_primeira,
               SUM(tem_segunda) AS com_segunda
          FROM por_pessoa
         WHERE (? - coorte) BETWEEN 9 AND 19
         GROUP BY cod_ibge, sexo, coorte
    """
    parametros = (*unica, *segunda, ano_referencia, ano_referencia)
    return [
        (l[0], ano_referencia, l[1], l[2], l[3], l[4], l[5], l[6])
        for l in conexao.execute(consulta, parametros)
    ]


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--base", type=Path, default=Path("data/processed/hpvision.sqlite"))
    p.add_argument("--bruto", type=Path, default=Path("data/bruto/pni"))
    p.add_argument("--saida", type=Path, default=Path("data/processed/hpvision.com-faixa.sqlite"))
    p.add_argument("--conferir", action="store_true", help="compara os totais com esquema_vacinal")
    args = p.parse_args()

    if not args.base.exists():
        print(f"base não encontrada: {args.base}", file=sys.stderr)
        return 2
    if args.saida.resolve() == args.base.resolve():
        print("a saída precisa ser outro arquivo: a base de entrada não é alterada", file=sys.stderr)
        return 2

    print(f"copiando {args.base} -> {args.saida}")
    shutil.copyfile(args.base, args.saida)
    destino = sqlite3.connect(args.saida)

    codigos = tr_micro.mapa_de_codigo(destino)
    with tempfile.TemporaryDirectory() as pasta:
        trabalho = sqlite3.connect(Path(pasta) / "dose_individual.sqlite")
        print(f"lendo os extratos de {args.bruto} ...")
        resumo = tr_micro.carregar(args.bruto, trabalho, codigos)
        print(f"carregado: {resumo}")

        anos = [
            a
            for (a,) in trabalho.execute(
                "SELECT DISTINCT ano_dose FROM dose_individual WHERE ano_dose >= ? ORDER BY 1",
                (ANO_INICIAL,),
            )
        ]
        destino.executescript(CRIAR_TABELA)
        for ano in anos:
            linhas = esquema_por_faixa(trabalho, ano)
            destino.executemany(
                "INSERT INTO esquema_por_faixa VALUES (?,?,?,?,?,?,?,?)", linhas
            )
            print(f"  {ano}: {len(linhas):,} linhas por faixa")
            coortes = esquema_por_coorte(trabalho, ano)
            destino.executemany(
                "INSERT INTO esquema_por_coorte VALUES (?,?,?,?,?,?,?,?)", coortes
            )
            print(f"  {ano}: {len(coortes):,} linhas por coorte")
        destino.commit()
        trabalho.close()

    if args.conferir:
        print("\nconferência contra esquema_vacinal (iniciaram, completaram) por ano:")
        for ano, ini_f, com_f, ini_v, com_v in destino.execute(
            """
            SELECT f.ano, f.ini, f.com, v.ini, v.com FROM
              (SELECT ano, SUM(iniciaram) AS ini, SUM(completaram) AS com FROM esquema_por_faixa GROUP BY ano) f
              LEFT JOIN (SELECT ano, SUM(iniciaram) AS ini, SUM(completaram) AS com FROM esquema_vacinal GROUP BY ano) v
                ON v.ano = f.ano
             ORDER BY f.ano
            """
        ):
            print(f"  {ano}: por faixa {ini_f:,}/{com_f:,}  |  esquema_vacinal {ini_v}/{com_v}")

    destino.close()
    print(f"\npronto: {args.saida}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
