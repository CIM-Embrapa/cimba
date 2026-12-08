"""Organiza o recorte da banana do FAOSTAT em tabelas largas (uma linha por área e ano)."""
import pandas as pd
from .. import config


def eh_pais(df: pd.DataFrame) -> pd.Series:
    """Países de verdade: código < 5000 e M49 simples (agregados têm ponto, ex.: '159.03').
    Exclui também a 'China' agregada (351), que somaria continental + Taiwan + Hong Kong + Macau."""
    return (df["cod_fao"] < 5000) & ~df["m49"].astype(str).str.contains(r"\.") & \
        ~df["cod_fao"].isin(config.FAOSTAT_EXCLUIR_RANKING)


def largo(longo: pd.DataFrame) -> pd.DataFrame:
    w = (longo.groupby(["cod_fao", "m49", "area", "ano", "variavel"])["valor"].first()
              .unstack("variavel").reset_index())
    w.columns.name = None
    return w


def nomear(w: pd.DataFrame, nomes: dict) -> pd.DataFrame:
    """Coluna 'nome' em português: continentes/mundo pelo config, países pelo M49 (IBGE)."""
    fixos = {config.FAOSTAT_MUNDO: "Mundo", **config.FAOSTAT_CONTINENTES}
    m49 = pd.to_numeric(w["m49"], errors="coerce")
    w = w.copy()
    w["nome"] = [fixos.get(c) or (nomes.get(int(m)) if pd.notna(m) else None)
                 for c, m in zip(w["cod_fao"], m49)]
    w["nome"] = w["nome"].fillna(w["area"])        # sem tradução: mantém o nome do FAOSTAT
    return w
