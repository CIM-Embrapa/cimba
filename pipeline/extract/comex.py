"""Download do Comex Stat (MDIC) pela API pública: exportações e importações brasileiras de banana.

Uma única consulta por fluxo traz TODA a série (1997 até o último mês publicado), já
detalhada por mês, código NCM, país e via de transporte. São poucos MB, então não há
recorte nem cache complicado: o resultado bruto fica em data/raw/comex/ para reuso.
"""
import json
import time
import pandas as pd
import requests
from .. import config

HEADERS = {"User-Agent": "CIMBA/0.1 (Embrapa Mandioca e Fruticultura)", "Content-Type": "application/json"}


def _pedir(metodo: str, caminho: str, corpo: dict | None = None, tentativas: int = 4) -> dict:
    url = f"{config.COMEX_API}{caminho}"
    for i in range(tentativas):
        try:
            r = requests.request(metodo, url, json=corpo, headers=HEADERS, timeout=300)
            if r.status_code == 429:                       # muitas consultas seguidas: espera e tenta de novo
                raise requests.RequestException("429 Too Many Requests")
            r.raise_for_status()
            j = r.json()
            if not j.get("success", True):
                raise requests.RequestException(j.get("message") or "resposta sem sucesso")
            return j["data"]
        except (requests.RequestException, ValueError):
            if i == tentativas - 1:
                raise
            time.sleep(15 * (i + 1))


def ultima_atualizacao() -> dict:
    """Data da última carga do Comex Stat e o último mês disponível. Ex.:
    {"updated": "2026-12-04", "year": "2026", "monthNumber": "11"} — uma requisição leve."""
    return _pedir("GET", "/general/dates/updated")


def baixar(fluxo: str, ano_final: int, reaproveitar: bool = False) -> pd.DataFrame:
    """fluxo: 'export' ou 'import'. Devolve uma linha por ano × mês × NCM × país × via,
    com fob (US$) e kg."""
    cache = config.RAW / "comex" / f"banana_{fluxo}.json"
    if reaproveitar and cache.exists():
        lista = json.loads(cache.read_text(encoding="utf-8"))
    else:
        ncms = [c for p in config.COMEX_PRODUTOS.values() for c in p["ncm"]]
        corpo = {"flow": fluxo, "monthDetail": True,
                 "period": {"from": f"{config.COMEX_ANO_INICIAL}-01", "to": f"{ano_final}-12"},
                 "filters": [{"filter": "ncm", "values": ncms}],
                 "details": ["ncm", "country", "via"],
                 "metrics": ["metricFOB", "metricKG"]}
        lista = _pedir("POST", "/general?language=pt", corpo)["list"]
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(lista, ensure_ascii=False), encoding="utf-8")
    print(f"  {fluxo}: {len(lista)} linhas")
    df = pd.DataFrame(lista, columns=["coNcm", "year", "monthNumber", "country", "via", "metricFOB", "metricKG"])
    return pd.DataFrame({
        "ncm": df["coNcm"].astype(str),
        "ano": pd.to_numeric(df["year"]).astype("Int64"),
        "mes": pd.to_numeric(df["monthNumber"]).astype("Int64"),
        "pais": df["country"].astype(str),
        "via_api": df["via"].astype(str),
        "fob": pd.to_numeric(df["metricFOB"], errors="coerce"),
        "kg": pd.to_numeric(df["metricKG"], errors="coerce"),
    })
