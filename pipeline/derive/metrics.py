"""Variáveis derivadas (ver claude/variaveis-derivadas.md). Regra de ouro: somar primeiro, dividir depois."""
import numpy as np
import pandas as pd
from .. import config

BASE = ["area_destinada", "area_colhida", "quantidade", "vbp"]
COM_VARIACAO = ["area_destinada", "area_colhida", "quantidade_mil_t", "produtividade", "vbp_milhoes"]


def agregar_polos(muni: pd.DataFrame, polos: pd.DataFrame) -> pd.DataFrame:
    """Soma os municípios de cada polo (por ano). min_count=1: tudo ausente continua ausente (não vira 0)."""
    m = muni.merge(polos[["cod_municipio", "slug"]], left_on="codigo", right_on="cod_municipio", how="inner")
    return m.groupby(["slug", "ano"], as_index=False)[BASE].sum(min_count=1)


def painel(df: pd.DataFrame, ate=None) -> pd.DataFrame:
    """df: uma linha por ano com as variáveis BASE. Devolve painel com todos os anos e as derivadas.
    ate: força o painel a ir pelo menos até esse ano (anos sem dado ficam ausentes)."""
    d = df.set_index("ano").sort_index()
    d = d.reindex(range(int(d.index.min()), max(int(d.index.max()), int(ate or 0)) + 1))
    d.index.name = "ano"
    for c in BASE:
        if c not in d:
            d[c] = np.nan
    d["produtividade"] = d["quantidade"] / d["area_colhida"].where(d["area_colhida"] > 0)   # t/ha
    d["quantidade_mil_t"] = d["quantidade"] / 1_000
    d["vbp_milhoes"] = d["vbp"] / 1_000                                                      # mil R$ -> R$ milhões
    for c in COM_VARIACAO:
        anterior = d[c].shift(1)
        d[f"{c}_var_pct"] = (d[c] / anterior.where(anterior > 0) - 1) * 100
    return d


def indice_base100(serie: pd.Series, janela: int = config.JANELA_INDICE, ultimo=None):
    """Base fixa: valor do (último ano − janela) = 100. Devolve None se não houver base válida."""
    ultimo = ultimo if ultimo is not None else serie.last_valid_index()
    if ultimo is None:
        return None
    ano_base = ultimo - janela
    if ano_base not in serie.index or not serie.loc[ano_base] > 0:
        return None
    return serie.loc[ano_base:ultimo] / serie.loc[ano_base] * 100
