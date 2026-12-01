"""Baixa o contorno dos estados (GeoJSON do IBGE) usado pelos mapas do site."""
import json
import requests
from .. import config

URL = ("https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
       "?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=UF")


def baixar(destino=None, forcar=False):
    destino = destino or (config.OUT / "geo" / "br-uf.json")
    if destino.exists() and not forcar:
        return destino
    r = requests.get(URL, timeout=120)
    r.raise_for_status()
    dados = r.json()                                   # valida que é JSON
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return destino
