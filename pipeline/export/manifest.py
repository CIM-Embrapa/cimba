"""manifest.json: índice dos conjuntos publicados. Cada fonte atualiza só as SUAS entradas,
para que rodar o FAOSTAT não apague a PAM (e vice-versa)."""
import json
from datetime import datetime
from zoneinfo import ZoneInfo
from .. import config
from .json_writer import gravar


def hoje():
    return datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()


def ler(saida=None) -> dict:
    arq = (saida or config.OUT) / "manifest.json"
    if arq.exists():
        return json.loads(arq.read_text(encoding="utf-8"))
    return {"datasets": []}


def atualizar(prefixo: str | tuple, novos: list, demo: bool = False, saida=None):
    """Troca as entradas cujo id começa com `prefixo` (texto ou tupla de textos) por `novos` e mantém as demais.
    Cada entrada recebe atualizado_em e demo; o topo guarda a data mais recente e
    demo=True se QUALQUER conjunto ainda for fictício."""
    saida = saida or config.OUT
    m = ler(saida)
    for d in novos:
        d.setdefault("atualizado_em", hoje())
        d["demo"] = demo
    outros = [d for d in m.get("datasets", []) if not d.get("id", "").startswith(prefixo)]
    for d in outros:                             # manifest antigo, sem data por conjunto
        d.setdefault("atualizado_em", m.get("gerado_em", hoje()))
    if m.get("demo") and outros and not any("demo" in d for d in outros):
        for d in outros:                         # manifest antigo, sem demo por conjunto
            d["demo"] = True
    datasets = outros + novos
    gravar(saida / "manifest.json", {
        "gerado_em": max(d.get("atualizado_em", hoje()) for d in datasets),
        "demo": any(d.get("demo") for d in datasets),
        "datasets": datasets,
    })
