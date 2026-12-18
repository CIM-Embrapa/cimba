"""Estabelecimentos com banana por polo (Censo Agropecuário 2017). Uso: python -m pipeline.run_censo_agro"""
import pandas as pd
from . import config
from .extract import censo_agro

if __name__ == "__main__":
    polos = pd.read_csv(config.REF / "polos.csv", dtype={"cod_municipio": str})
    d, s = censo_agro.baixar(polos)
    for slug, v in s.items():
        print(f"{slug:26} {v['estabelecimentos']:>7}  (municípios sem dado: {v['municipios_sem_dado']}/{v['municipios']})")
    print("Gravado:", d)
