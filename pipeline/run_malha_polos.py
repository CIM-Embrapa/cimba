"""Gera docs/data/geo/polos-municipios.json (contornos dos municípios dos polos). Uso: python -m pipeline.run_malha_polos"""
import pandas as pd
from . import config
from .extract import malha_polos

if __name__ == "__main__":
    polos = pd.read_csv(config.REF / "polos.csv", dtype={"cod_municipio": str})
    d = malha_polos.baixar(polos)
    print(f"Gravado: {d} ({d.stat().st_size / 1024:.0f} KB)")
