"""
Traz a malha territorial dos 5.570 municípios para o banco e para o frontend.

    python etl/malha_nacional.py

## A fidelidade é a mesma para todo mundo, e isso rebaixa São Paulo de propósito

O banco guardava só São Paulo, e guardava com 222.324 vértices — 345 por
município. O país inteiro na malha `qualidade=minima` do IBGE tem 139.612
vértices, 25 por município: menos dado para 5.570 do que havia para 645.

Escolhido `minima` para todos, inclusive para São Paulo que já tinha melhor:

1. **Nenhuma tela mostra a diferença.** O `municipios-sp.geojson` que o mapa
   desenha hoje tem 17 vértices por município — menos que os 25 da `minima`. Os
   345 do banco nunca chegaram a um pixel.
2. **Duas fidelidades na mesma coluna mentem.** Num mapa nacional, São Paulo
   sairia com o contorno nítido e os vizinhos serrilhados. Isso se lê como
   diferença de qualidade do dado, e não é — é diferença de download.
3. **`/mapa/risco` já avisa que 4,6 MB é demais.** Na fidelidade antiga o país
   daria ~42 MB numa resposta. Na `minima`, 3,6 MB.

O que foi rebaixado não se perde: é uma chamada ao IBGE para ter de volta.

## Boa Esperança do Norte

O IBGE lista 5.571 municípios e a malha traz 5.570. O que falta foi instalado
depois do Censo 2022 e ainda não tem contorno publicado — a mesma ausência que
já o deixa sem população. Fica sem geometria, declarado, e não vira polígono
inventado.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
import urllib.request
from pathlib import Path

BASE = Path("data/processed/hpvision.sqlite")
CACHE = Path("data/bruto/malha_br_minima.geojson")
PUBLICO = Path("frontend/public/geo")

URL_MALHA = (
    "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
    "?formato=application/vnd.geo+json&intrarregiao=municipio&qualidade=minima"
)

TEMPO_LIMITE = 240


def baixar_malha() -> dict:
    """A malha nacional, com cache em disco.

    Cache porque malha municipal muda quando um município é criado, o que é
    raro, e são 3,6 MB do servidor público a cada execução por nada.
    """
    if CACHE.exists():
        return json.loads(CACHE.read_text(encoding="utf-8"))

    pedido = urllib.request.Request(URL_MALHA, headers={"User-Agent": "hpvision-etl/1.0"})
    with urllib.request.urlopen(pedido, timeout=TEMPO_LIMITE) as r:
        bruto = r.read().decode("utf-8")

    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(bruto, encoding="utf-8")
    return json.loads(bruto)


def main() -> int:
    p = argparse.ArgumentParser(description="Malha municipal do Brasil, banco e estáticos.")
    p.add_argument("--so-banco", action="store_true", help="não escreve os arquivos do frontend")
    args = p.parse_args()

    if not BASE.exists():
        print(f"base não encontrada: {BASE}")
        return 2

    print("malha nacional do IBGE (qualidade mínima)…", flush=True)
    malha = baixar_malha()
    # `codarea` é a chave que o `ChoroplethMap` já lê no frontend; mantê-la
    # é o que faz o join do mapa continuar funcionando sem tradução.
    por_codigo = {
        int(f["properties"]["codarea"]): f["geometry"]
        for f in malha["features"]
        if f.get("properties", {}).get("codarea")
    }
    print(f"  {len(por_codigo):,} municípios com contorno")

    conexao = sqlite3.connect(BASE)
    conexao.row_factory = sqlite3.Row

    codigos = [l["cod_ibge"] for l in conexao.execute("SELECT cod_ibge FROM municipio")]
    conexao.executemany(
        "UPDATE municipio SET geometria = ? WHERE cod_ibge = ?",
        [(json.dumps(por_codigo[c], separators=(",", ":")), c) for c in codigos if c in por_codigo],
    )
    conexao.commit()

    sem = [
        (l["nome"], l["uf"], l["cod_ibge"])
        for l in conexao.execute(
            "SELECT cod_ibge, nome, uf FROM municipio WHERE geometria IS NULL"
        )
    ]
    total = conexao.execute("SELECT SUM(LENGTH(geometria)) FROM municipio").fetchone()[0]
    print(f"  banco: {len(codigos) - len(sem):,} com geometria, {total:,} bytes")
    for nome, uf, cod in sem:
        print(f"  sem contorno publicado: {nome} ({uf}, {cod})")

    if args.so_banco:
        conexao.close()
        return 0

    # ── os estáticos que o Leaflet baixa ──────────────────────────────────────
    #
    # Um arquivo por UF, e não um nacional só. O mapa mostra um estado de cada
    # vez na maior parte do uso, e a Bahia inteira são 273 KB — menos que os 309
    # KB do arquivo de São Paulo que a tela já baixa hoje. Quem pede o país
    # recebe o nacional; quem pede um estado não paga pelos outros 26.
    uf_de = {
        l["cod_ibge"]: l["uf"] for l in conexao.execute("SELECT cod_ibge, uf FROM municipio")
    }
    conexao.close()

    PUBLICO.mkdir(parents=True, exist_ok=True)
    por_uf: dict[str, list] = {}
    for f in malha["features"]:
        codigo = f.get("properties", {}).get("codarea")
        if not codigo:
            continue
        uf = uf_de.get(int(codigo))
        if uf:
            por_uf.setdefault(uf, []).append(f)

    def gravar(caminho: Path, features: list) -> int:
        caminho.write_text(
            json.dumps(
                {"type": "FeatureCollection", "features": features}, separators=(",", ":")
            ),
            encoding="utf-8",
        )
        return caminho.stat().st_size

    bytes_uf = 0
    for uf, features in sorted(por_uf.items()):
        bytes_uf += gravar(PUBLICO / f"municipios-{uf.lower()}.geojson", features)
    nacional = gravar(PUBLICO / "municipios-br.geojson", malha["features"])

    print(
        f"\n  {len(por_uf)} arquivos por UF: {bytes_uf:,} bytes somados"
        f"\n  municipios-br.geojson: {nacional:,} bytes"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
