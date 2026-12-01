"""Dados FICTÍCIOS só para ver o site funcionando sem internet (python -m pipeline.run_all --demo)."""
import numpy as np
import pandas as pd
from .ufs import UFS

PESOS = {"BA": .17, "SP": .11, "MG": .11, "PA": .08, "SC": .06, "CE": .06, "PE": .05, "ES": .045, "GO": .03,
         "PB": .03, "RN": .03, "AL": .02, "SE": .02, "MA": .02, "PI": .015, "RJ": .02, "PR": .03, "TO": .01,
         "MT": .01, "RO": .015, "AC": .01, "AM": .015, "RR": .003, "AP": .003, "MS": .005, "RS": .01, "DF": .002}
# centro aproximado de cada UF (lon, lat) — só para espalhar as bolhas do mapa de demonstração
CENTRO_UF = {"RO": (-63.0, -10.9), "AC": (-70.5, -9.1), "AM": (-64.6, -4.2), "RR": (-61.4, 2.0), "PA": (-52.9, -3.9),
             "AP": (-51.9, 1.4), "TO": (-48.3, -10.2), "MA": (-45.3, -5.1), "PI": (-42.8, -7.4), "CE": (-39.3, -5.2),
             "RN": (-36.6, -5.8), "PB": (-36.8, -7.1), "PE": (-37.9, -8.4), "AL": (-36.6, -9.6), "SE": (-37.4, -10.6),
             "BA": (-41.7, -12.9), "MG": (-44.7, -18.5), "ES": (-40.7, -19.6), "RJ": (-42.7, -22.2),
             "SP": (-48.6, -22.2), "PR": (-51.6, -24.6), "SC": (-50.5, -27.3), "RS": (-53.5, -29.7),
             "MS": (-54.8, -20.5), "MT": (-55.9, -12.9), "GO": (-49.6, -15.9), "DF": (-47.8, -15.8)}
ANOS = np.arange(1990, 2026)


def _vbp(qtd, ano):
    return qtd * 300 * 1.055 ** (ano - ANOS[0]) / 1000 if ano >= 1994 else np.nan   # mil R$ nominais


def gerar(polos: pd.DataFrame) -> dict:
    rng = np.random.default_rng(42)
    pesos = {k: v / sum(PESOS.values()) for k, v in PESOS.items()}

    # --- estados (e Brasil = soma dos estados) ---
    linhas_uf = []
    for cod, (sigla, nome) in UFS.items():
        prod0 = rng.uniform(8, 14)
        for a in ANOS:
            area = pesos[sigla] * 400_000 * 1.003 ** (a - ANOS[0]) * rng.uniform(0.97, 1.03)
            prod = (prod0 + 0.12 * (a - ANOS[0])) * rng.uniform(0.98, 1.02)
            qtd = area * prod
            linhas_uf.append({"codigo": cod, "nome": nome, "ano": int(a), "area_destinada": area * 1.02,
                              "area_colhida": area, "quantidade": qtd, "vbp": _vbp(qtd, a)})
    uf = pd.DataFrame(linhas_uf)
    br = uf.groupby("ano", as_index=False)[["area_destinada", "area_colhida", "quantidade", "vbp"]].sum(min_count=1)
    br = br.assign(codigo="1", nome="Brasil")

    # --- municípios dos polos ---
    linhas, coords = [], {}
    for cod, nome, sigla in polos[["cod_municipio", "municipio", "uf"]].drop_duplicates("cod_municipio").itertuples(index=False):
        area0 = rng.lognormal(6.0, 1.0)
        cresc = rng.uniform(-0.01, 0.04)
        prod0 = rng.uniform(8, 18)
        lon, lat = CENTRO_UF.get(sigla, (-47.0, -15.0))
        coords[cod] = (round(lon + rng.uniform(-1, 1), 3), round(lat + rng.uniform(-1, 1), 3))
        for a in ANOS:
            area = area0 * (1 + cresc) ** (a - ANOS[0]) * rng.uniform(0.92, 1.08)
            qtd = area * (prod0 + 0.25 * (a - ANOS[0])) * rng.uniform(0.93, 1.07)
            linhas.append({"codigo": cod, "nome": nome, "ano": int(a), "area_destinada": area * 1.02,
                           "area_colhida": area, "quantidade": qtd, "vbp": _vbp(qtd, a)})
    return {"mun": pd.DataFrame(linhas), "br": br, "uf": uf, "coords": coords}
