"""IGP-DI (FGV) pelo SGS do Banco Central: variação % mensal (série 190), sem token."""
import json
import pandas as pd
import requests
from .. import config

HEADERS = {"User-Agent": "CIMBA/0.1 (Embrapa Mandioca e Fruticultura)"}


def igpdi(reaproveitar: bool = False) -> pd.Series:
    """Número-índice do IGP-DI (encadeando as variações mensais), indexado por AAAAMM (int)."""
    cache = config.RAW / "caged" / "igpdi.json"
    if reaproveitar and cache.exists():
        lista = json.loads(cache.read_text(encoding="utf-8"))
    else:
        r = requests.get(config.IGPDI_SGS, headers=HEADERS, timeout=120)
        r.raise_for_status()
        lista = r.json()
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(lista), encoding="utf-8")
    df = pd.DataFrame(lista)
    data = pd.to_datetime(df["data"], format="%d/%m/%Y")
    var = pd.to_numeric(df["valor"]) / 100
    indice = (1 + var).cumprod()
    return pd.Series(indice.values, index=(data.dt.year * 100 + data.dt.month).values).sort_index()
