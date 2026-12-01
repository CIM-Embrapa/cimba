"""Coordenadas (centroides) dos municípios — para o mapa de bolhas."""
import pandas as pd
import requests
from . import config

URL = "https://servicodados.ibge.gov.br/api/v3/malhas/municipios/{cod}/metadados"


def centroides(codigos, cache=None) -> dict:
    """{codigo: (lon, lat)}. Consulta o IBGE só para o que ainda não está em data/referencia/centroides.csv."""
    cache = cache or (config.REF / "centroides.csv")
    if cache.exists():
        df = pd.read_csv(cache, dtype={"cod_municipio": str})
    else:
        df = pd.DataFrame(columns=["cod_municipio", "lon", "lat"])
    conhecidos = {r.cod_municipio: (float(r.lon), float(r.lat)) for r in df.itertuples()}
    novos = []
    for c in codigos:
        if c in conhecidos:
            continue
        try:
            r = requests.get(URL.format(cod=c), timeout=30)
            r.raise_for_status()
            dado = r.json()
            dado = dado[0] if isinstance(dado, list) else dado
            lon, lat = float(dado["centroide"]["longitude"]), float(dado["centroide"]["latitude"])
            conhecidos[c] = (lon, lat)
            novos.append({"cod_municipio": c, "lon": lon, "lat": lat})
        except Exception as e:  # sem coordenada: a bolha simplesmente não aparece
            print(f"[AVISO] sem coordenadas para o município {c}: {e}")
    if novos:
        cache.parent.mkdir(parents=True, exist_ok=True)
        pd.concat([df, pd.DataFrame(novos)], ignore_index=True).to_csv(cache, index=False)
    return {c: conhecidos[c] for c in codigos if c in conhecidos}
