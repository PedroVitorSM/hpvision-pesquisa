from __future__ import annotations

import csv
import gzip
import io
import sqlite3
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from etl import build_cobertura
from etl.fontes import pni_agregado


class TestEtl(unittest.TestCase):
    def test_falha_no_meio_mantem_snapshot_anterior(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp_path = Path(td)
            saida = tmp_path / "hpvision.sqlite"
            saida.write_bytes(b"snapshot-anterior-intacto")

            insumos_falsos = {
                "municipios": {
                    3550308: {
                        "cod_ibge": 3550308,
                        "nome": "São Paulo",
                        "uf": "SP",
                        "pop_total": 11451999,
                        "porte": "Metrópole",
                        "regiao_imediata": "São Paulo",
                        "regiao_intermediaria": "São Paulo",
                        "geometria": None,
                    }
                },
                "populacao": {},
                "fonte_populacao": {},
                "doses_municipais": {},
                "origem_doses": {},
                "proporcoes_estaduais": {("SP", 2022, "HPV_F", 9): 0.2},
            }

            def falhar_no_meio(*args, **kwargs):
                raise RuntimeError("falha simulada durante cálculo")

            with patch.object(build_cobertura, "carregar_insumos", return_value=(insumos_falsos, "TESTE")), patch.object(
                build_cobertura.tr_cobertura, "calcular", side_effect=falhar_no_meio
            ):
                with self.assertRaisesRegex(RuntimeError, "falha simulada"):
                    build_cobertura.construir("snapshot", saida, tmp_path / "insumo.sqlite", 2022)

            self.assertEqual(saida.read_bytes(), b"snapshot-anterior-intacto")
            self.assertFalse(saida.with_name(f"{saida.name}.tmp").exists())

    def test_mes_que_falha_retorna_codigo_diferente_de_zero(self) -> None:
        chamados: list[str] = []

        def falso_agregar(ano: int, mes: str) -> Path:
            chamados.append(mes)
            if mes == "fev":
                raise ConnectionError("mês indisponível")
            return Path(f"agg_{ano}_{mes}.csv.gz")

        with patch.object(pni_agregado, "agregar_mes", side_effect=falso_agregar), patch.object(
            pni_agregado.pni, "MESES", ["jan", "fev", "mar"]
        ):
            rc = pni_agregado.executar_ano(2025)
            self.assertNotEqual(rc, 0)
            self.assertEqual(chamados, ["jan", "fev", "mar"])

    def test_gravar_registra_contagem_de_cod_ibge_nulo_e_rollups(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp_path = Path(td)
            banco = tmp_path / "hpvision.sqlite"
            saida_agg = tmp_path / "pni_agregado"
            saida_agg.mkdir(parents=True)

            c = sqlite3.connect(banco)
            c.execute("CREATE TABLE municipio (cod_ibge INTEGER PRIMARY KEY)")
            c.execute("INSERT INTO municipio VALUES (3550308)")
            c.commit()
            c.close()

            arq = saida_agg / "agg_2025_jan.csv.gz"
            with gzip.open(arq, "wt", encoding="utf-8", newline="") as f:
                w = csv.writer(f, delimiter=";")
                w.writerow(["co_vacina", "sg_imunobiologico", "ds_vacina", "uf", "cod_municipio", "faixa", "sexo", "dose", "doses"])
                w.writerow(["67", "HPV4", "VACINA HPV QUADRIVALENTE", "SP", "355030", "9-14", "F", "1", "120"])
                w.writerow(["67", "HPV4", "VACINA HPV QUADRIVALENTE", "SP", "999999", "9-14", "M", "1", "15"])

            buf = io.StringIO()
            with patch.object(pni_agregado, "BANCO", banco), patch.object(pni_agregado, "SAIDA", saida_agg), redirect_stdout(
                buf
            ):
                pni_agregado.gravar()

            self.assertIn("cod_ibge IS NULL: 1 linhas (15 doses)", buf.getvalue())

            c = sqlite3.connect(banco)
            # a tabela grande é só de passagem: some depois dos resumos (decisão 018)
            grande = c.execute("SELECT COUNT(*) FROM sqlite_master WHERE name = 'doses_doenca_ano'").fetchone()
            self.assertEqual(grande, (0,))
            dims = c.execute("SELECT dim, valor, doses FROM dda_mun_dim WHERE cod_ibge = 3550308 ORDER BY dim, valor").fetchall()
            self.assertEqual(dims, [("dose", "1", 120), ("faixa", "9-14", 120), ("sexo", "F", 120), ("sigla", "HPV4", 120)])
            sem_mun = c.execute("SELECT COUNT(*) FROM dda_mun_dim WHERE cod_ibge IS NULL").fetchone()
            self.assertEqual(sem_mun, (0,))
            # o nulo (residência desconhecida) continua contando no total do ano
            total_ano = c.execute("SELECT doses FROM dda_ano WHERE doenca = 'hpv' AND ano = 2025").fetchone()
            self.assertEqual(total_ano, (135,))
            c.close()

    def test_encolher_duas_vezes_nao_mexe_nos_resumos(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            banco = Path(td) / "hpvision.sqlite"
            c = sqlite3.connect(banco)
            c.execute("""CREATE TABLE doses_doenca_ano (doenca TEXT, co_vacina TEXT, sigla TEXT, ano INTEGER, uf TEXT,
                         cod_ibge INTEGER, faixa TEXT, sexo TEXT, dose TEXT, doses INTEGER)""")
            c.executemany(
                "INSERT INTO doses_doenca_ano VALUES (?,?,?,?,?,?,?,?,?,?)",
                [
                    ("influenza", "33", "INF3", 2025, "SP", 3550308, "60+", "F", "1", 10),
                    ("influenza", "33", "INF3", 2025, "SP", 3550308, "60+", "M", "1", 5),
                    ("influenza", "33", "INF3", 2025, "SP", 3550308, "30-59", "F", "2", 7),
                ],
            )
            c.commit()

            with redirect_stdout(io.StringIO()):
                self.assertTrue(pni_agregado.encolher(c))
            antes = c.execute("SELECT * FROM dda_mun_dim ORDER BY 1, 2, 3, 4, 5").fetchall()
            self.assertIn(("influenza", 2025, 3550308, "faixa", "60+", 15), antes)
            self.assertIn(("influenza", 2025, 3550308, "sexo", "F", 17), antes)

            with redirect_stdout(io.StringIO()):
                self.assertFalse(pni_agregado.encolher(c))
            self.assertEqual(c.execute("SELECT * FROM dda_mun_dim ORDER BY 1, 2, 3, 4, 5").fetchall(), antes)

            # refazer os resumos sem a tabela grande não pode apagá-los antes de falhar
            with self.assertRaises(RuntimeError), redirect_stdout(io.StringIO()):
                pni_agregado.rollups(c)
            self.assertEqual(c.execute("SELECT * FROM dda_mun_dim ORDER BY 1, 2, 3, 4, 5").fetchall(), antes)
            c.close()


if __name__ == "__main__":
    unittest.main()
