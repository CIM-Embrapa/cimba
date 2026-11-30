"""Dados FICTÍCIOS só para ver o site funcionando sem internet (python -m pipeline.run_all --demo)."""
import numpy as np
import pandas as pd


def gerar(polos: pd.DataFrame) -> dict:
    rng = np.random.default_rng(42)
    anos = np.arange(1990, 2026)
    linhas = []
    for cod, nome in polos[["cod_municipio", "municipio"]].drop_duplicates().itertuples(index=False):
        area0 = rng.uniform(50, 1500)
        crescimento = rng.uniform(-0.01, 0.04)
        prod0 = rng.uniform(8, 18)
        for a in anos:
            area = area0 * (1 + crescimento) ** (a - anos[0]) * rng.uniform(0.92, 1.08)
            prod = (prod0 + 0.25 * (a - anos[0])) * rng.uniform(0.93, 1.07)
            qtd = area * prod
            linhas.append({"codigo": cod, "nome": nome, "ano": int(a), "area_destinada": area * 1.02,
                           "area_colhida": area, "quantidade": qtd,
                           "vbp": qtd * 800 * (1 + 0.06) ** (a - anos[0]) / 1000 if a >= 1994 else np.nan})
    mun = pd.DataFrame(linhas)
    soma = mun.groupby("ano", as_index=False)[["area_destinada", "area_colhida", "quantidade", "vbp"]].sum(min_count=1)
    br = soma.assign(codigo="1", nome="Brasil")
    br[["area_destinada", "area_colhida", "quantidade", "vbp"]] *= 12      # Brasil >> soma dos polos
    return {"mun": mun, "br": br, "uf": br.iloc[0:0]}
