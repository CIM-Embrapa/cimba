"""JSON dos custos de produção (Conab): docs/data/cotacao/custos.json."""
from .. import config
from . import manifest
from .json_writer import gravar, valor


def gerar(locais: list, saida=None):
    saida = saida or config.OUT
    gravar(saida / "cotacao" / "custos.json", {"locais": [
        {**l, "anos": [{**a, **{k: valor(a[k], 2) for k in ("variavel", "fixo", "operacional")}} for a in l["anos"]]}
        for l in locais]})
    manifest.atualizar("custos", [{
        "id": "custos-conab", "caminho": "cotacao/custos.json", "fonte": "Conab — custos de produção da banana",
        "periodicidade": "anual", "ultimo_ano": max(a["ano"] for l in locais for a in l["anos"]),
    }], saida=saida)
