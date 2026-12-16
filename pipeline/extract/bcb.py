"""IGP-DI (FGV) pelo SGS do Banco Central: variação % mensal (série 190), sem token."""
import json
import pandas as pd
import requests
from .. import config

HEADERS = {"User-Agent": "CIMBA/0.1 (Embrapa Mandioca e Fruticultura)"}


def igpdi_anual(reaproveitar: bool = False) -> pd.Series:
    """Número-índice médio do IGP-DI por ano (índice AAAA), desde 2000. Usado para deflacionar o VBP (valores nominais)."""
    cache = config.RAW / "sidra" / "igpdi.json"
    if reaproveitar and cache.exists():
        lista = json.loads(cache.read_text(encoding="utf-8"))
    else:
        r = requests.get(config.IGPDI_SGS_LONGO, headers=HEADERS, timeout=120)
        r.raise_for_status()
        lista = r.json()
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(lista), encoding="utf-8")
    df = pd.DataFrame(lista)
    data = pd.to_datetime(df["data"], format="%d/%m/%Y")
    indice = (1 + pd.to_numeric(df["valor"]) / 100).cumprod()
    anual = pd.Series(indice.values, index=data.dt.year.values).groupby(level=0).mean()
    cheios = pd.Series(data.dt.year.values).value_counts()
    return anual[[a for a in anual.index if cheios.get(a, 0) >= 12 or a == anual.index.max()]]   # ano parcial só se for o último


def igpdi(reaproveitar: bool = False, longo: bool = False) -> pd.Series:
    """Número-índice do IGP-DI (encadeando as variações mensais), indexado por AAAAMM (int)."""
    # longo=True: desde 2000 (preços da Cotação); o padrão, desde 2019, basta para os salários do CAGED
    url = config.IGPDI_SGS_LONGO if longo else config.IGPDI_SGS
    cache = config.RAW / ("sidra" if longo else "caged") / "igpdi.json"
    if reaproveitar and cache.exists():
        lista = json.loads(cache.read_text(encoding="utf-8"))
    else:
        r = requests.get(url, headers=HEADERS, timeout=120)
        r.raise_for_status()
        lista = r.json()
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(lista), encoding="utf-8")
    df = pd.DataFrame(lista)
    data = pd.to_datetime(df["data"], format="%d/%m/%Y")
    var = pd.to_numeric(df["valor"]) / 100
    indice = (1 + var).cumprod()
    return pd.Series(indice.values, index=(data.dt.year * 100 + data.dt.month).values).sort_index()
