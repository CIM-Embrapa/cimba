"""Limpeza do Comex Stat: código NCM -> produto exibido; via da API -> grupo de via."""
import re
import pandas as pd
from .. import config

NCM_PRODUTO = {ncm: pid for pid, p in config.COMEX_PRODUTOS.items() for ncm in p["ncm"]}


def via(v: str) -> str:
    return config.COMEX_VIAS.get(str(v).strip().upper(), "Outras")


def pais(nome: str) -> str:
    """Nome curto para os gráficos: 'Países Baixos (Holanda)' -> 'Países Baixos'."""
    return re.sub(r"\s*\(.*\)\s*$", "", str(nome)).strip()


def classificar(bruto: pd.DataFrame) -> pd.DataFrame:
    """Acrescenta 'produto' e 'via' e soma linhas repetidas (ex.: duas NCMs do mesmo produto)."""
    df = bruto.copy()
    df["produto"] = df["ncm"].map(NCM_PRODUTO)
    desconhecidos = sorted(df.loc[df["produto"].isna(), "ncm"].unique())
    if desconhecidos:
        print(f"  [AVISO] NCM fora da lista de produtos, ignorado: {desconhecidos}")
    df = df.dropna(subset=["produto", "ano", "mes"])
    df["via"] = df["via_api"].map(via)
    df["pais"] = df["pais"].map(pais)
    df[["fob", "kg"]] = df[["fob", "kg"]].fillna(0)
    return (df.groupby(["ano", "mes", "produto", "pais", "via"], as_index=False)[["fob", "kg"]].sum()
              .astype({"ano": int, "mes": int}))
