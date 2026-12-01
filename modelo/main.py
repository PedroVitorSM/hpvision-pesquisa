"""
Serviço de inferência do HPVISION — a Fase 4.

A API científica já previa este serviço: `POST /predicoes` valida, autentica e
encaminha para `MODELO_URL/predict`, recusando qualquer resposta que não traga
`versao_modelo`. Enquanto ele não existia, ela respondia 503 — e o comentário de
lá diz por quê: *"previsão sem modelo treinado seria fato apresentado como
estimativa"*. Este arquivo é a outra ponta desse contrato.

## O que a série exige, e que um modelo ingênuo erraria

Três fatos vieram dos dados, não de suposição, e cada um muda o resultado:

**1. A vacinação masculina começou em 2017.** Antes disso não há série de M —
não é dado faltando, é programa que não existia. Um preenchimento com zero
inventaria seis anos de fracasso que nunca aconteceram.

**2. A "queda" de 2017 no agregado não é queda.** O estado sai de 88,7% (2016)
para 56,9% (2017), e a tentação é ler isso como colapso de cobertura. Não é:
é composição. Os meninos entram na conta naquele ano com 26,5%, e puxam a
média. Modelar o agregado propagaria esse artefato para o futuro.

**3. 2015 e 2016 foram campanha de intensificação.** 93,5% e 88,7% contra
54,2% no lançamento e ~82% na rotina. Ajustar uma reta sobre os nove anos
encontraria uma tendência de QUEDA que é só o fim da campanha — e projetaria
essa queda para frente.

Daí a regra deste serviço: **uma série por (município, sexo), começando em
2017**, que é quando os dois regimes viram rotina comparável.

## O método, e o que ele não promete

Mínimos quadrados sobre a série de rotina, com intervalo de previsão de 95%
derivado do erro padrão dos resíduos. É simples de propósito: seis pontos
anuais não sustentam nada mais elaborado, e um modelo mais complexo sobre esses
mesmos seis pontos daria a MESMA incerteza com aparência de mais confiança.

O intervalo não é enfeite. Com séries curtas ele costuma ser largo, e essa
largura é a resposta honesta: quando o passado não determina o futuro, o número
sozinho mente. Por isso `previsao_pct` nunca viaja sem `intervalo_95`.

A cobertura NÃO é limitada a 100%. Valor acima disso é real na base e significa
dose aplicada em não residente — truncar apagaria justamente o sinal de que o
denominador municipal não conta quem se vacinou ali sem morar ali.
"""

from __future__ import annotations

import math
import os
import sqlite3
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

# Versão do MODELO, não do serviço. Muda quando o método, o recorte da série ou
# o tratamento de regime mudarem — é o que permite a quem recebeu uma previsão
# reproduzir o número depois.
VERSAO_MODELO = "tendencia-rotina-1.0.0"

# 2017: primeiro ano em que os dois sexos têm programa em rotina. Ver o cabeçalho.
PRIMEIRO_ANO_DE_ROTINA = 2017

# Mínimo de pontos para uma reta significar algo. Com dois, o ajuste é exato e
# o resíduo é zero — o intervalo sairia nulo e a previsão pareceria certa.
MINIMO_DE_PONTOS = 4

CAMINHO_BANCO = os.environ.get("DB_PATH", "/data/processed/hpvision.sqlite")

app = FastAPI(title="HPVISION — inferência", version=VERSAO_MODELO)


# `codIbge = 0` significa O ESTADO INTEIRO.
#
# O dashboard precisa de uma previsao estadual, e a alternativa seria refazer o
# ajuste dentro da API — o que produziria um numero SEM `versao_modelo`, que e
# justamente o que o contrato de `/predicoes` recusa. Melhor dar a capacidade ao
# servico do que ter duas implementacoes do mesmo metodo.
CODIGO_DO_ESTADO = 0


class PedidoDePrevisao(BaseModel):
    codIbge: int = Field(ge=0, le=9_999_999)
    ano_alvo: int = Field(ge=2023)
    sexo: Literal["F", "M", "todos"]


def _conectar() -> sqlite3.Connection:
    # Somente leitura: este serviço não escreve no snapshot, e abrir em modo
    # gravável arriscaria um lock sobre o arquivo que a API também lê.
    conexao = sqlite3.connect(f"file:{CAMINHO_BANCO}?mode=ro", uri=True)
    conexao.row_factory = sqlite3.Row
    return conexao


def _serie(cod_ibge: int, sexo: str) -> list[tuple[int, float]]:
    """A série de rotina, em (ano, cobertura %).

    `cod_ibge = 0` agrega o ESTADO. A cobertura estadual é a razão das SOMAS —
    doses de todos os municípios sobre população de todos —, e não a média das
    coberturas municipais. As duas divergem, e a média enganaria: ela daria a
    Areias, com 281 adolescentes, o mesmo peso da capital, com 800 mil.
    """
    estado = cod_ibge == CODIGO_DO_ESTADO
    filtro_municipio = "" if estado else "cod_ibge = ? AND"
    filtro_sexo = "" if sexo == "todos" else "AND sexo = ?"

    parametros: tuple = ()
    if not estado:
        parametros += (cod_ibge,)
    parametros += (PRIMEIRO_ANO_DE_ROTINA,)
    if sexo != "todos":
        parametros += (sexo,)

    consulta = f"""
        SELECT ano_referencia AS ano,
               SUM(doses_estimadas) * 100.0 / NULLIF(SUM(pop_alvo), 0) AS cobertura
        FROM cobertura
        WHERE {filtro_municipio} ano_referencia >= ? {filtro_sexo}
        GROUP BY ano_referencia
        HAVING cobertura IS NOT NULL
        ORDER BY ano_referencia
    """
    with _conectar() as conexao:
        return [(linha["ano"], linha["cobertura"]) for linha in conexao.execute(consulta, parametros)]


# Valores críticos de t bilateral a 95%, por graus de liberdade. Tabela curta
# porque a série é curta — acima de 10 pontos a diferença para 1,96 é ruído.
_T_95 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228}


def _t_critico(graus: int) -> float:
    return _T_95.get(graus, 1.96)


def _prever(serie: list[tuple[int, float]], ano_alvo: int) -> dict:
    """Reta por mínimos quadrados, com intervalo de previsão de 95%."""
    n = len(serie)
    anos = [float(a) for a, _ in serie]
    valores = [v for _, v in serie]

    media_x = sum(anos) / n
    media_y = sum(valores) / n
    sxx = sum((x - media_x) ** 2 for x in anos)

    # Série plana no eixo do tempo não deveria acontecer (anos são distintos),
    # mas dividir por zero aqui devolveria NaN silencioso para o consumidor.
    if sxx == 0:
        raise HTTPException(status_code=503, detail="Série sem variação temporal.")

    inclinacao = sum((x - media_x) * (y - media_y) for x, y in zip(anos, valores)) / sxx
    intercepto = media_y - inclinacao * media_x

    previstos = [intercepto + inclinacao * x for x in anos]
    residuos = [y - p for y, p in zip(valores, previstos)]
    graus = n - 2
    erro_padrao = math.sqrt(sum(r**2 for r in residuos) / graus) if graus > 0 else 0.0

    alvo = float(ano_alvo)
    ponto = intercepto + inclinacao * alvo

    # Erro de PREVISÃO, não de ajuste: além da dispersão dos resíduos, ele
    # cresce com a distância entre o ano pedido e o centro da série. É o que
    # faz o intervalo abrir para anos distantes, como deve.
    erro_previsao = erro_padrao * math.sqrt(1 + 1 / n + (alvo - media_x) ** 2 / sxx)
    margem = _t_critico(graus) * erro_previsao

    variancia_total = sum((y - media_y) ** 2 for y in valores)
    r2 = 1 - sum(r**2 for r in residuos) / variancia_total if variancia_total > 0 else None

    return {
        # Piso em zero: cobertura negativa não existe. SEM teto em 100 — valor
        # acima é real na base e denuncia dose em não residente.
        "previsao_pct": round(max(0.0, ponto), 1),
        "intervalo_95": {
            "min": round(max(0.0, ponto - margem), 1),
            "max": round(ponto + margem, 1),
        },
        "tendencia_pp_ano": round(inclinacao, 2),
        "r2": round(r2, 3) if r2 is not None else None,
        "anos_usados": [int(a) for a, _ in serie],
        "erro_padrao_residual": round(erro_padrao, 2),
    }


@app.get("/health")
def saude() -> dict:
    with _conectar() as conexao:
        total = conexao.execute("SELECT count(*) FROM cobertura").fetchone()[0]
    return {"ok": True, "versao_modelo": VERSAO_MODELO, "linhas_cobertura": total}


@app.post("/predict")
def prever(pedido: PedidoDePrevisao) -> dict:
    serie = _serie(pedido.codIbge, pedido.sexo)

    if len(serie) < MINIMO_DE_PONTOS:
        # 503 e não 200 com número: a API trata 503 como modelo indisponível e a
        # tela mostra ausência declarada. Devolver uma reta sobre dois pontos
        # seria dar aparência de previsão a um palpite.
        raise HTTPException(
            status_code=503,
            detail=(
                f"Série de rotina insuficiente: {len(serie)} ponto(s) desde "
                f"{PRIMEIRO_ANO_DE_ROTINA}, mínimo de {MINIMO_DE_PONTOS}."
            ),
        )

    resultado = _prever(serie, pedido.ano_alvo)
    return {
        **resultado,
        "versao_modelo": VERSAO_MODELO,
        "metodo": "mínimos quadrados sobre a série de rotina, intervalo de previsão de 95%",
        "escopo": "estado" if pedido.codIbge == CODIGO_DO_ESTADO else "municipio",
        "regime": (
            f"série a partir de {PRIMEIRO_ANO_DE_ROTINA}; anos de campanha de intensificação "
            "(2015–2016) e o lançamento (2014) ficam de fora, e a vacinação masculina só "
            "existe a partir de 2017"
        ),
    }
