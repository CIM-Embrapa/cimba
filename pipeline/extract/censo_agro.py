"""Estabelecimentos agropecuários com banana, por polo (Censo Agropecuário 2017, SIDRA tabela 6955).

Por município: estabelecimentos com 50 pés ou mais (variável 9504) + com menos de 50 pés (variável 10081),
produto Banana (4930), tipologia/condição do produtor/atividade = Total. Soma por polo via polos.csv.
Valores "X" (sigilo do IBGE) ficam de fora da soma e o polo registra quantos municípios ficaram sem dado.
"""
import json
import requests
from .. import config

URL = ("https://apisidra.ibge.gov.br/values/t/6955/n6/{muns}/v/9504,10081/p/2017"
       "/c829/46302/c227/4930/c218/46502/c12517/113601")
ANO = 2017
HEADERS = {"User-Agent": "CIMBA/0.1 (Embrapa Mandioca e Fruticultura)"}


def _valor(v):
    """'-' = zero; 'X'/'..'/'...' = sem dado (sigilo ou não aplicável)."""
    v = str(v).strip()
    if v == "-":
        return 0
    try:
        return int(float(v))
    except ValueError:
        return None


def baixar(polos, destino=None):
    destino = destino or (config.OUT / "referencia" / "polos-censo.json")
    cods = sorted({str(c) for c in polos["cod_municipio"].dropna()})
    r = requests.get(URL.format(muns=",".join(cods)), headers=HEADERS, timeout=180)
    r.raise_for_status()
    dados = r.json()[1:]
    bruto = config.RAW / "censo-agro" / "tabela6955-banana-2017.json"
    bruto.parent.mkdir(parents=True, exist_ok=True)
    bruto.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")

    por_mun = {c: [] for c in cods}
    for l in dados:
        por_mun[l["D1C"]].append(_valor(l["V"]))
    # município com algum dos dois valores informado soma os informados; sem nenhum = sem dado
    total_mun = {c: (None if all(v is None for v in vs) else sum(v for v in vs if v is not None))
                 for c, vs in por_mun.items()}

    saida = {}
    for slug, g in polos.groupby("slug"):
        vals = [total_mun.get(str(c)) for c in g["cod_municipio"]]
        saida[slug] = {"ano": ANO, "estabelecimentos": sum(v for v in vals if v is not None),
                       "municipios_sem_dado": sum(v is None for v in vals), "municipios": len(vals)}
    payload = {"fonte": "IBGE, Censo Agropecuário 2017 (SIDRA, tabela 6955)", "polos": saida}
    destino.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return destino, saida
