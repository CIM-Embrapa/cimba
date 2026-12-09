"""Gera os JSON das telas Mercado Externo · Exportações e Importações Brasileiras (Comex Stat).

Formato pensado para os filtros da página (Ano, Produto, Via), que somam as partes no navegador:
  mensal[produto][via] = {"fob": [...], "kg": [...]}  -> uma posição por mês desde jan/1997
                                                        (índice = (ano − primeiro_ano) × 12 + mês − 1);
                                                        meses ainda não publicados = null
  paises[ano][produto] = [[país, [US$ FOB por via, na ordem de "vias"]], ...]  -> maiores primeiro
"""
import pandas as pd
from .. import config
from .json_writer import gravar
from . import manifest

FONTE = "Comex Stat (MDIC/SECEX) — NCM 0803.00.00, 0803.10.00, 0803.90.00 e 2007.99.23"
TITULOS = {"export": "Exportações Brasileiras", "import": "Importações Brasileiras"}
N_PAISES = 15                    # países guardados por ano e produto (a página mostra os primeiros)


def _ultimo_mes(df: pd.DataFrame, atualizacao: dict | None) -> tuple[int, int]:
    if atualizacao and atualizacao.get("year"):
        return int(atualizacao["year"]), int(atualizacao["monthNumber"])
    u = df.sort_values(["ano", "mes"]).iloc[-1]          # sem a data oficial: último mês com dados
    return int(u["ano"]), int(u["mes"])


def _mensal(df: pd.DataFrame, produtos: list, vias: list, ano0: int, ano_f: int, mes_f: int) -> dict:
    n = (ano_f - ano0 + 1) * 12
    publicado = (ano_f - ano0) * 12 + mes_f            # posições a partir daqui ainda não saíram
    g = df.groupby(["produto", "via", "ano", "mes"])[["fob", "kg"]].sum()
    out = {}
    for p in produtos:
        out[p] = {}
        for v in vias:
            fob, kg = [0] * n, [0] * n
            if (p, v) in g.index.droplevel([2, 3]):
                for (ano, mes), r in g.loc[(p, v)].iterrows():
                    i = (ano - ano0) * 12 + mes - 1
                    if 0 <= i < n:
                        fob[i], kg[i] = int(round(r["fob"])), int(round(r["kg"]))
            for i in range(publicado, n):
                fob[i] = kg[i] = None
            out[p][v] = {"fob": fob, "kg": kg}
    return out


def _paises(df: pd.DataFrame, produtos: list, vias: list) -> dict:
    out = {}
    tabela = df.pivot_table(index=["ano", "produto", "pais"], columns="via", values="fob", aggfunc="sum", fill_value=0)
    tabela = tabela.reindex(columns=vias, fill_value=0)
    todos = tabela.groupby(level=["ano", "pais"]).sum()
    for ano in sorted(df["ano"].unique()):
        blocos = {p: tabela.loc[(ano, p)] for p in produtos if (ano, p) in tabela.index.droplevel(2)}
        blocos["todos"] = todos.loc[ano]
        out[str(int(ano))] = {}
        for p, t in blocos.items():
            t = t[t.sum(axis=1) > 0]
            t = t.loc[t.sum(axis=1).sort_values(ascending=False).index].head(N_PAISES)
            out[str(int(ano))][p] = [[pais, [int(round(x)) for x in linha]] for pais, linha in zip(t.index, t.values)]
    return out


def montar(df: pd.DataFrame, fluxo: str, atualizacao: dict | None = None, demo: bool = False) -> dict:
    """df: saída de transform.comex.classificar (ano, mes, produto, pais, via, fob, kg)."""
    ano_f, mes_f = _ultimo_mes(df, atualizacao)
    ano0 = config.COMEX_ANO_INICIAL
    produtos = list(config.COMEX_PRODUTOS)
    vias = [v for v in config.COMEX_VIAS_ORDEM if v in set(df["via"])]
    slug = config.COMEX_FLUXOS[fluxo]
    return {
        "meta": {"id": f"me-{slug}", "titulo": f"Mercado Externo · {TITULOS[fluxo]}", "fluxo": fluxo,
                 "fonte": FONTE, "periodicidade": "mensal", "primeiro_ano": ano0, "ultimo_ano": ano_f,
                 "ultimo_mes": mes_f, "atualizado_em": manifest.hoje(),
                 "fonte_atualizada_em": (atualizacao or {}).get("updated"), **({"demo": True} if demo else {})},
        "unidades": {"fob": "US$ FOB", "kg": "kg"},
        "produtos": [{"id": p, "nome": config.COMEX_PRODUTOS[p]["nome"], "ncm": config.COMEX_PRODUTOS[p]["ncm"]}
                     for p in produtos],
        "vias": vias,
        "mensal": _mensal(df, produtos, vias, ano0, ano_f, mes_f),
        "paises": _paises(df, produtos, vias),
    }


def gerar(dados: dict, atualizacao: dict | None, demo: bool = False, saida=None) -> dict:
    """dados = {'export': df, 'import': df}. Grava um JSON por fluxo e atualiza o manifest."""
    saida = saida or config.OUT
    entradas, saidas = [], {}
    for fluxo, df in dados.items():
        j = montar(df, fluxo, atualizacao, demo)
        caminho = f"mercado-externo/{config.COMEX_FLUXOS[fluxo]}.json"
        gravar(saida / caminho, j)
        print(f"JSON gravado: {saida / caminho}")
        saidas[fluxo] = j
        entradas.append({"id": j["meta"]["id"], "caminho": caminho, "fonte": FONTE, "periodicidade": "mensal",
                         "ultimo_ano": j["meta"]["ultimo_ano"], "ultimo_mes": j["meta"]["ultimo_mes"],
                         "fonte_atualizada_em": j["meta"]["fonte_atualizada_em"]})
    # Troca só as entradas do Comex Stat: o me-mundo (FAOSTAT) continua como está.
    manifest.atualizar(tuple(e["id"] for e in entradas), entradas, demo=demo, saida=saida)
    return saidas
