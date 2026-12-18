"""Baixa os contornos (IBGE) dos municípios dos polos para o mini-mapa do card "Conheça o polo".

Gera docs/data/geo/polos-municipios.json: FeatureCollection com um polígono por município de polo,
propriedades {cod, nome, polo, uf}. Fonte: malhas municipais do IBGE por UF, filtradas por polos.csv.
"""
import json
import requests
from .. import config

URL_UF = ("https://servicodados.ibge.gov.br/api/v3/malhas/estados/{uf}"
          "?formato=application/vnd.geo+json&qualidade={q}&intrarregiao=municipio")
CASAS = 3   # ~100 m: suficiente para um mini-mapa


def _arredondar(coords):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], CASAS), round(coords[1], CASAS)]
    return [_arredondar(c) for c in coords]


def baixar(polos, destino=None, qualidade="intermediaria"):
    """polos = DataFrame com polo, slug, uf, municipio, cod_municipio."""
    destino = destino or (config.OUT / "geo" / "polos-municipios.json")
    por_cod = {str(r.cod_municipio): r for r in polos.itertuples() if r.cod_municipio}
    feicoes = []
    for uf_cod in sorted({c[:2] for c in por_cod}):
        r = requests.get(URL_UF.format(uf=uf_cod, q=qualidade), timeout=180)
        r.raise_for_status()
        for f in r.json()["features"]:
            cod = str(f["properties"]["codarea"])
            if cod not in por_cod:
                continue
            p = por_cod[cod]
            g = f["geometry"]
            feicoes.append({"type": "Feature",
                            "properties": {"cod": cod, "nome": p.municipio, "polo": p.slug, "uf": p.uf},
                            "geometry": {"type": g["type"], "coordinates": _arredondar(g["coordinates"])}})
    faltam = set(por_cod) - {f["properties"]["cod"] for f in feicoes}
    if faltam:
        print(f"[AVISO] municípios sem contorno na malha do IBGE: {sorted(faltam)}")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps({"type": "FeatureCollection", "features": feicoes},
                                  ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return destino
