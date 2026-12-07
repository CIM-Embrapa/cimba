"""Converte as respostas do SIDRA em tabelas 'largas' por nível (Brasil, UF, município)."""
import pandas as pd
from .. import config

NIVEIS = {"Brasil": "br", "Unidade da Federação": "uf", "Município": "mun"}


def converter_valor(s: pd.Series) -> pd.Series:
    """Convenção do IBGE: '-' = zero verdadeiro; '..', '...', 'X' = ausente."""
    t = s.astype(str).str.strip()
    v = pd.to_numeric(t, errors="coerce")
    return v.mask(t == "-", 0.0)


def parse_pagina(pagina: list) -> pd.DataFrame:
    """Uma resposta da API (lista; o 1º item descreve as colunas) -> tabela longa."""
    if len(pagina) < 2:
        return pd.DataFrame(columns=["nivel", "codigo", "nome", "ano", "variavel", "valor"])
    cab = pagina[0]
    inv = {v: k for k, v in cab.items()}
    rotulo_local = next(l for l in inv if l.endswith("(Código)") and l.split(" (")[0] in NIVEIS)
    nivel = NIVEIS[rotulo_local.split(" (")[0]]
    k_cod, k_nome = inv[rotulo_local], inv[rotulo_local.replace(" (Código)", "")]
    k_var, k_ano = inv["Variável (Código)"], inv["Ano (Código)"]
    df = pd.DataFrame(pagina[1:])
    nome = df[k_nome]
    if nivel == "mun":                       # o SIDRA devolve "Município - UF"
        nome = nome.str.replace(r" - [A-Z]{2}$", "", regex=True)
    out = pd.DataFrame({
        "nivel": nivel,
        "codigo": df[k_cod].astype(str),
        "nome": nome,
        "ano": df[k_ano].astype(int),
        "variavel": df[k_var].astype(str).map(config.SIDRA_VARIAVEIS),
        "valor": converter_valor(df["V"]),
    })
    out = out.dropna(subset=["variavel"])
    for var, ano_min in config.ANO_INICIO_VARIAVEL.items():   # séries com troca de unidade/moeda
        out.loc[(out["variavel"] == var) & (out["ano"] < ano_min), "valor"] = float("nan")
    return out


def para_paineis(paginas: list) -> dict:
    longo = pd.concat([parse_pagina(p) for p in paginas], ignore_index=True)
    cols = list(config.SIDRA_VARIAVEIS.values())
    paineis = {}
    for nivel, g in longo.groupby("nivel"):
        # groupby + unstack: usa só as combinações que existem nos dados. (pivot_table com
        # dropna=False cruzava todos os códigos x nomes x anos e estourava a memória: >2,8 GB.)
        # first() mantém NaN quando o IBGE marca o dado como ausente.
        w = (g.groupby(["codigo", "nome", "ano", "variavel"])["valor"].first()
              .unstack("variavel").reset_index())
        w.columns.name = None
        for c in cols:
            if c not in w:
                w[c] = float("nan")
        paineis[nivel] = w[["codigo", "nome", "ano"] + cols]
    return paineis
