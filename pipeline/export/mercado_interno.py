"""Gera os JSON da tela Mercado Interno: Brasil e um arquivo por polo."""
from datetime import datetime
from zoneinfo import ZoneInfo
import pandas as pd
from .. import config
from ..derive import metrics
from .json_writer import gravar, serie, valor

FONTE = "IBGE / SIDRA, tabela 1613 (Produção Agrícola Municipal)"
UNIDADES = {"area_destinada": "ha", "area_colhida": "ha", "quantidade_mil_t": "mil t",
            "produtividade": "t/ha", "vbp_milhoes": "R$ milhões (valores nominais)"}
CAMPOS = list(UNIDADES)


def _hoje():
    return datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()


def montar_json(d: pd.DataFrame, meta: dict, ranking=None):
    """d = painel(...) de uma entidade. Devolve o dict do JSON, ou None se não há dados."""
    com_dado = d[["area_colhida", "quantidade"]].dropna(how="all")
    if com_dado.empty:
        return None
    primeiro, ultimo = int(com_dado.index.min()), int(d["quantidade"].last_valid_index() or com_dado.index.max())
    cheio = d
    d = d.loc[primeiro:ultimo]

    def kpi(col):
        v = cheio.at[ultimo, col]
        return {"valor": valor(v), "var_pct": valor(cheio.at[ultimo, f"{col}_var_pct"], 2)
                if f"{col}_var_pct" in cheio else None}

    ind = {}
    ia = metrics.indice_base100(cheio["area_colhida"])
    iq = metrics.indice_base100(cheio["quantidade"])
    if ia is not None and iq is not None:
        ind = {"ano_base": int(ia.index.min()), "anos": [int(a) for a in ia.index],
               "area_colhida": serie(ia, 2), "quantidade": serie(iq.reindex(ia.index), 2)}

    out = {
        "meta": {**meta, "fonte": FONTE, "periodicidade": "anual", "ultimo_ano": ultimo,
                 "atualizado_em": _hoje()},
        "unidades": UNIDADES,
        "anos": [int(a) for a in d.index],
        "series": {c: serie(d[c]) for c in CAMPOS},
        "variacao_anual_pct": {c: serie(d[f"{c}_var_pct"], 2) for c in metrics.COM_VARIACAO},
        "indice_base100": ind,
        "kpis": {"ano": ultimo, **{c: kpi(c) for c in ["area_colhida", "quantidade_mil_t", "produtividade", "vbp_milhoes"]}},
    }
    if ranking is not None:
        out["ranking_municipios"] = ranking
    return out


def _ranking(muni: pd.DataFrame, cods, ano: int, n: int = 15):
    m = muni[(muni["codigo"].isin(cods)) & (muni["ano"] == ano)].copy()
    m = m.dropna(subset=["quantidade"]).sort_values("quantidade", ascending=False).head(n)
    m["produtividade"] = m["quantidade"] / m["area_colhida"].where(m["area_colhida"] > 0)
    return [{"codigo": r.codigo, "nome": r.nome, "quantidade_mil_t": valor(r.quantidade / 1000),
             "area_colhida": valor(r.area_colhida), "produtividade": valor(r.produtividade)}
            for r in m.itertuples()]


def gerar(dados: dict, polos: pd.DataFrame, demo: bool = False, saida=None):
    saida = saida or config.OUT
    catalogo, datasets = [], []
    flag = {"demo": True} if demo else {}

    # Brasil
    br = metrics.painel(dados["br"][["ano"] + metrics.BASE])
    j = montar_json(br, {"id": "mi-brasil", "titulo": "Brasil", **flag})
    gravar(saida / "mercado-interno" / "brasil.json", j)
    datasets.append({"id": "mi-brasil", "caminho": "mercado-interno/brasil.json", "fonte": FONTE,
                     "periodicidade": "anual", "ultimo_ano": j["meta"]["ultimo_ano"]})

    # Polos
    muni = dados["mun"]
    agreg = metrics.agregar_polos(muni, polos)
    for slug, nome in polos[["slug", "polo"]].drop_duplicates().itertuples(index=False):
        g = agreg[agreg["slug"] == slug]
        cods = set(polos.loc[polos["slug"] == slug, "cod_municipio"])
        if g.empty:
            print(f"[AVISO] polo sem dados: {nome}")
            continue
        p = metrics.painel(g[["ano"] + metrics.BASE])
        ultimo = p["quantidade"].last_valid_index()
        if ultimo is None:
            print(f"[AVISO] polo sem produção informada: {nome}")
            continue
        j = montar_json(p, {"id": f"mi-polo-{slug}", "titulo": nome, "n_municipios": len(cods), **flag},
                        ranking=_ranking(muni, cods, int(ultimo)))
        caminho = f"mercado-interno/polos/{slug}.json"
        gravar(saida / caminho, j)
        catalogo.append({"slug": slug, "nome": nome,
                         "ufs": sorted(set(polos.loc[polos["slug"] == slug, "uf"].dropna())),
                         "n_municipios": len(cods)})
        datasets.append({"id": j["meta"]["id"], "caminho": caminho, "fonte": FONTE,
                         "periodicidade": "anual", "ultimo_ano": j["meta"]["ultimo_ano"]})

    gravar(saida / "referencia" / "polos.json", {"polos": sorted(catalogo, key=lambda x: x["nome"])})
    gravar(saida / "manifest.json", {"gerado_em": _hoje(), "demo": demo, "datasets": datasets})
    print(f"JSON gravados em {saida} ({len(datasets)} arquivos de dados)")
