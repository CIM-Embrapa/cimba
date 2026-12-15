import json
import math
from pathlib import Path


def valor(v, casas=4):
    if v is None:
        return None
    v = float(v)
    if math.isnan(v) or math.isinf(v):
        return None
    return int(round(v)) if casas == 0 else round(v, casas)


def serie(s, casas=4):
    """Lista JSON-segura: NaN -> null."""
    return [valor(v, casas) for v in s]


def gravar(caminho: Path, obj: dict):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with open(caminho, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)  # erra cedo se sobrar NaN
