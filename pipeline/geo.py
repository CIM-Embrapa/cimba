"""Coordenadas (centroides) dos municípios — para o mapa de bolhas."""
import pandas as pd
import requests
from . import config

URL = "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR/metadados?intrarregiao=municipio"


def centroides(codigos, cache=None) -> dict:
    """{codigo: (lon, lat)}. Consulta o IBGE só para o que ainda não está em data/referencia/centroides.csv."""
    cache = cache or (config.REF / "centroides.csv")
    if cache.exists():
        df = pd.read_csv(cache, dtype={"cod_municipio": str})
    else:
        df = pd.DataFrame(columns=["cod_municipio", "lon", "lat"])
    conhecidos = {r.cod_municipio: (float(r.lon), float(r.lat)) for r in df.itertuples()}
    novos = []
    faltam = [c for c in codigos if c not in conhecidos]
    if faltam:
        try:   # uma única consulta traz o centroide de todos os municípios do país
            r = requests.get(URL, timeout=120)
            r.raise_for_status()
            todos = {str(d["id"]): d["centroide"] for d in r.json()}
        except Exception as e:  # sem coordenada: a bolha simplesmente não aparece
            todos = {}
            print(f"[AVISO] sem coordenadas dos municípios: {e}")
        for c in faltam:
            if c not in todos:
                print(f"[AVISO] sem coordenadas para o município {c}")
                continue
            lon, lat = float(todos[c]["longitude"]), float(todos[c]["latitude"])
            conhecidos[c] = (lon, lat)
            novos.append({"cod_municipio": c, "lon": lon, "lat": lat})
    if novos:
        cache.parent.mkdir(parents=True, exist_ok=True)
        pd.concat([df, pd.DataFrame(novos)], ignore_index=True).to_csv(cache, index=False)
    return {c: conhecidos[c] for c in codigos if c in conhecidos}
