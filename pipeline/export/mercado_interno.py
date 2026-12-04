"""Gera os JSON da tela Mercado Interno: Brasil, estados (UF), polos e principais municípios."""
from datetime import datetime
from zoneinfo import ZoneInfo
import numpy as np
import pandas as pd
from .. import config, geo
from ..derive import metrics
from ..ufs import UFS, SIGLA_POR_CODIGO
from .json_writer import gravar, serie, valor

FONTE = "IBGE / SIDRA, tabela 1613 (Produção Agrícola Municipal)"
UNIDADES = {"area_destinada": "ha", "area_colhida": "ha", "quantidade_mil_t": "mil t",
            "produtividade": "t/ha", "vbp_milhoes": "R$ milhões (valores nominais)"}
CAMPOS = list(UNIDADES)
KPIS = ["area_destinada", "area_colhida", "produtividade", "quantidade_mil_t", "vbp_milhoes"]
# colunas usadas no índice base 100 (nomes do painel, não os de exibição)
COLUNAS_INDICE = ["area_destinada", "area_colhida", "produtividade", "quantidade", "vbp"]


def _hoje():
    return datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()


def montar_json(d: pd.DataFrame, meta=None, ranking=None, ano_final=None):
    """d = painel(...) de uma entidade. Devolve o dict do JSON, ou None se não há dados."""
    com_dado = d[["area_colhida", "quantidade"]].dropna(how="all")
    if com_dado.empty:
        return None
    primeiro = int(com_dado.index.min())
    ultimo = int(ano_final or d["quantidade"].last_valid_index() or com_dado.index.max())
    cheio = d
    d = d.loc[primeiro:ultimo]

    def kpi(col):
        return {"valor": valor(cheio.at[ultimo, col]), "var_pct": valor(cheio.at[ultimo, f"{col}_var_pct"], 2)}

    anos_i = list(range(ultimo - config.JANELA_INDICE, ultimo + 1))
    ind = {}
    for col in COLUNAS_INDICE:
        s = metrics.indice_base100(cheio[col], ultimo=ultimo)
        if s is not None:
            ind[col] = serie(s.reindex(anos_i), 2)
    if ind:
        ind = {"ano_base": anos_i[0], "anos": anos_i, **ind}

    out = {}
    if meta is not None:
        out["meta"] = {**meta, "fonte": FONTE, "periodicidade": "anual", "ultimo_ano": ultimo,
                       "atualizado_em": _hoje()}
    out.update({
        "unidades": UNIDADES,
        "anos": [int(a) for a in d.index],
        "series": {c: serie(d[c]) for c in CAMPOS},
        "variacao_anual_pct": {c: serie(d[f"{c}_var_pct"], 2) for c in metrics.COM_VARIACAO},
        "indice_base100": ind,
        "kpis": {"ano": ultimo, **{c: kpi(c) for c in KPIS}},
    })
    if ranking is not None:
        out["ranking_municipios"] = ranking
    return out


def _ranking(muni: pd.DataFrame, cods, ano: int, n: int = 30):
    """Municípios do polo no último ano, com as cinco métricas (o front reordena pela métrica escolhida)."""
    m = muni[(muni["codigo"].isin(cods)) & (muni["ano"] == ano)].copy()
    m = m.dropna(subset=["quantidade"]).sort_values("quantidade", ascending=False).head(n)
    m["produtividade"] = m["quantidade"] / m["area_colhida"].where(m["area_colhida"] > 0)
    return [{"codigo": r.codigo, "nome": r.nome, "area_destinada": valor(r.area_destinada),
             "area_colhida": valor(r.area_colhida), "produtividade": valor(r.produtividade),
             "quantidade_mil_t": valor(r.quantidade / 1000), "vbp_milhoes": valor(r.vbp / 1000)}
            for r in m.itertuples()]


def _classes(valores: dict):
    """Cinco classes por quintis dos valores positivos. Devolve (classes por UF, quebras)."""
    pos = np.array([v for v in valores.values() if v is not None and v > 0], dtype=float)
    if len(pos) < 5:
        return {k: None for k in valores}, []
    quebras = [float(q) for q in np.quantile(pos, [.2, .4, .6, .8])]
    cls = {k: (int(np.searchsorted(quebras, v, side="right")) if (v is not None and v > 0) else None)
           for k, v in valores.items()}
    return cls, quebras


def _gerar_uf(uf: pd.DataFrame, ultimo: int, meta_base: dict, flag: dict):
    """uf.json: o mesmo conjunto de séries do Brasil para cada estado + valores/classes do mapa."""
    if uf is None or uf.empty:
        return None
    ufs, ultimos = {}, {m: {} for m in KPIS}
    for cod, g in uf.groupby("codigo"):
        sigla_nome = UFS.get(str(cod))
        if not sigla_nome:
            continue
        sigla, nome = sigla_nome
        p = metrics.painel(g[["ano"] + metrics.BASE], ate=ultimo)
        j = montar_json(p, ano_final=ultimo)
        if j is None:
            continue
        ufs[sigla] = {"nome": nome, "codigo": str(cod), **j}
        for m in KPIS:
            ultimos[m][sigla] = valor(p.at[ultimo, m]) if ultimo in p.index else None
    metricas = {}
    for m in KPIS:
        cls, quebras = _classes(ultimos[m])
        metricas[m] = {"valores": ultimos[m], "classes": cls, "quebras": quebras}
    return {"meta": {**meta_base, "id": "mi-uf", "titulo": "Estados", **flag, "ultimo_ano": ultimo},
            "ufs": ufs, "mapa": {"ano": ultimo, "metricas": metricas}}


def _top_municipios(muni: pd.DataFrame, polos: pd.DataFrame, coords: dict, n: int = 15):
    com = muni.dropna(subset=["quantidade"])
    if com.empty:
        return None, None
    ano = int(com["ano"].max())
    top = com[com["ano"] == ano].sort_values("quantidade", ascending=False).head(n)
    por_cod = polos.drop_duplicates("cod_municipio").set_index("cod_municipio")[["slug", "polo"]]
    itens = []
    for r in top.itertuples():
        pol = por_cod.loc[r.codigo] if r.codigo in por_cod.index else None
        lonlat = coords.get(r.codigo)
        itens.append({"codigo": r.codigo, "nome": r.nome, "uf": SIGLA_POR_CODIGO.get(str(r.codigo)[:2]),
                      "quantidade_mil_t": valor(r.quantidade / 1000, 1),
                      "polo": None if pol is None else pol["slug"],
                      "polo_nome": None if pol is None else pol["polo"],
                      "lon": lonlat[0] if lonlat else None, "lat": lonlat[1] if lonlat else None})
    return ano, itens


def gerar(dados: dict, polos: pd.DataFrame, demo: bool = False, saida=None):
    saida = saida or config.OUT
    flag = {"demo": True} if demo else {}
    datasets = []

    def registrar(id_, caminho, ultimo_ano):
        datasets.append({"id": id_, "caminho": caminho, "fonte": FONTE, "periodicidade": "anual",
                         "ultimo_ano": ultimo_ano})

    # Brasil
    br = metrics.painel(dados["br"][["ano"] + metrics.BASE])
    j = montar_json(br, {"id": "mi-brasil", "titulo": "Brasil", **flag})
    ultimo_br = j["meta"]["ultimo_ano"]
    gravar(saida / "mercado-interno" / "brasil.json", j)
    registrar("mi-brasil", "mercado-interno/brasil.json", ultimo_br)

    # Estados
    j_uf = _gerar_uf(dados.get("uf"), ultimo_br, {"fonte": FONTE, "periodicidade": "anual",
                                                  "atualizado_em": _hoje()}, flag)
    if j_uf:
        gravar(saida / "mercado-interno" / "uf.json", j_uf)
        registrar("mi-uf", "mercado-interno/uf.json", ultimo_br)

    # Polos
    muni = dados["mun"]
    agreg = metrics.agregar_polos(muni, polos)
    catalogo, series_polos = [], {}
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
        jp = montar_json(p, {"id": f"mi-polo-{slug}", "titulo": nome, "n_municipios": len(cods), **flag},
                         ranking=_ranking(muni, cods, int(ultimo)))
        caminho = f"mercado-interno/polos/{slug}.json"
        gravar(saida / caminho, jp)
        catalogo.append({"slug": slug, "nome": nome,
                         "ufs": sorted(set(polos.loc[polos["slug"] == slug, "uf"].dropna())),
                         "n_municipios": len(cods)})
        registrar(jp["meta"]["id"], caminho, jp["meta"]["ultimo_ano"])
        series_polos[slug] = (nome, p["quantidade_mil_t"])

    gravar(saida / "referencia" / "polos.json", {"polos": sorted(catalogo, key=lambda x: x["nome"])})

    # Séries de volume por polo (gráfico "Principais regiões produtoras")
    if series_polos:
        inicio = min(int(s.dropna().index.min()) for _, s in series_polos.values() if s.notna().any())
        anos = list(range(inicio, ultimo_br + 1))
        gravar(saida / "mercado-interno" / "polos-serie.json", {
            "meta": {"id": "mi-polos-serie", "titulo": "Volume produzido por polo", "fonte": FONTE,
                     "periodicidade": "anual", "ultimo_ano": ultimo_br, "atualizado_em": _hoje(), **flag},
            "unidade": "mil t", "anos": anos,
            "polos": [{"slug": slug, "nome": nome, "quantidade_mil_t": serie(s.reindex(anos))}
                      for slug, (nome, s) in sorted(series_polos.items(), key=lambda kv: kv[1][0])]})
        registrar("mi-polos-serie", "mercado-interno/polos-serie.json", ultimo_br)

    # Principais municípios (mapa de bolhas + ranking)
    coords = dados.get("coords")
    if coords is None:
        com = muni.dropna(subset=["quantidade"])
        if not com.empty:
            topo = com[com["ano"] == com["ano"].max()].sort_values("quantidade", ascending=False).head(15)
            coords = geo.centroides(list(topo["codigo"]))
        else:
            coords = {}
    ano_m, itens = _top_municipios(muni, polos, coords)
    if itens:
        gravar(saida / "mercado-interno" / "top-municipios.json", {
            "meta": {"id": "mi-top-municipios", "titulo": "Principais municípios produtores", "fonte": FONTE,
                     "periodicidade": "anual", "ultimo_ano": ano_m, "atualizado_em": _hoje(), **flag},
            "unidade": "mil t", "municipios": itens})
        registrar("mi-top-municipios", "mercado-interno/top-municipios.json", ano_m)

    gravar(saida / "manifest.json", {"gerado_em": _hoje(), "demo": demo, "datasets": datasets})
    print(f"JSON gravados em {saida} ({len(datasets)} arquivos de dados)")
