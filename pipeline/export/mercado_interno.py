"""Gera os JSON da tela Mercado Interno: Brasil, estados (UF), polos e principais municípios."""
from datetime import datetime
from zoneinfo import ZoneInfo
import numpy as np
import pandas as pd
from .. import config, geo
from ..derive import metrics
from ..ufs import UFS, SIGLA_POR_CODIGO
from .json_writer import gravar, serie, valor
from . import manifest

FONTE = "IBGE / SIDRA, tabela 1613 (Produção Agrícola Municipal)"
UNIDADES = {"area_destinada": "ha", "area_colhida": "ha", "quantidade_mil_t": "mil t",
            "produtividade": "t/ha", "vbp_milhoes": "R$ milhões (valores nominais)"}
CAMPOS = list(UNIDADES)
KPIS = ["area_destinada", "area_colhida", "produtividade", "quantidade_mil_t", "vbp_milhoes"]
# colunas usadas no índice base 100 (nomes do painel, não os de exibição)
COLUNAS_INDICE = ["area_destinada", "area_colhida", "produtividade", "quantidade", "vbp"]


def _apresentacoes():
    """Texto do card "Conheça o polo" (data/referencia/polos_apresentacao.csv: slug, apresentacao)."""
    import pandas as pd
    from .. import config
    arq = config.REF / "polos_apresentacao.csv"
    if not arq.exists():
        return {}
    df = pd.read_csv(arq, encoding="utf-8").dropna()
    return dict(zip(df["slug"], df["apresentacao"].str.strip()))


def _hoje():
    return datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()


def montar_json(d: pd.DataFrame, meta=None, ranking=None, ano_final=None, deflator=None):
    """d = painel(...) de uma entidade. Devolve o dict do JSON, ou None se não há dados.
    deflator = Series anual (índice = ano) do IGP-DI: se vier, o VBP do índice base 100 é deflacionado
    (R$ do último ano); sem ele o índice usa o VBP nominal (e o JSON avisa em indice_base100.vbp_deflacionado)."""
    com_dado = d[["area_colhida", "quantidade"]].dropna(how="all")
    if com_dado.empty:
        return None
    primeiro = max(int(com_dado.index.min()), config.ANO_INICIO_SITE)
    ultimo = int(ano_final or d["quantidade"].last_valid_index() or com_dado.index.max())
    cheio = d
    d = d.loc[primeiro:ultimo]

    def kpi(col):
        return {"valor": valor(cheio.at[ultimo, col]), "var_pct": valor(cheio.at[ultimo, f"{col}_var_pct"], 2)}

    # Índice base 100 = primeiro ano do site (2001) em que TODAS as séries do índice têm valor positivo.
    # Em geral é 2001; entidades que começaram a produzir depois (alguns estados/polos) usam o primeiro ano possível.
    base_ind = cheio[COLUNAS_INDICE].copy()
    deflacionado = deflator is not None and ultimo in deflator.index
    if deflacionado:      # VBP em R$ do último ano: tira o efeito da inflação, que dominaria o índice
        base_ind["vbp"] = cheio["vbp"] * deflator.loc[ultimo] / deflator.reindex(cheio.index)
    ano_base = next((a for a in range(config.ANO_INICIO_SITE, ultimo + 1)
                     if a in base_ind.index and all(base_ind.at[a, c] > 0 for c in COLUNAS_INDICE)), None)
    ind = {}
    if ano_base is not None:
        anos_i = list(range(ano_base, ultimo + 1))
        for col in COLUNAS_INDICE:
            s = metrics.indice_base100(base_ind[col], janela=ultimo - ano_base, ultimo=ultimo)
            if s is not None:
                ind[col] = serie(s.reindex(anos_i), 2)
        if ind:
            ind = {"ano_base": ano_base, "vbp_deflacionado": bool(deflacionado), "anos": anos_i, **ind}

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


def _municipios(muni: pd.DataFrame, polos: pd.DataFrame, ultimo: int, n_uf: int = 20):
    """Série anual (2001–último) dos municípios, para os rankings da tela (todos os anos, todas as métricas).
    Entram: todos os municípios de polo; os que em algum ano passaram de 1 mil t; e os `n_uf` maiores de
    cada estado em algum ano (para o ranking dos estados pequenos). Os demais são irrelevantes para
    rankings e deixariam o arquivo grande demais.
    Campos: c = código IBGE, n = nome, u = UF, p = polo (slug), lon/lat; séries ad (área destinada, ha),
    ac (área colhida, ha), q (quantidade, mil t), v (VBP, R$ milhões). O rendimento (t/ha) = q × 1000 ÷ ac."""
    m = muni[(muni["ano"] >= config.ANO_INICIO_SITE) & (muni["ano"] <= ultimo)].copy()
    anos = list(range(config.ANO_INICIO_SITE, ultimo + 1))
    m["uf"] = m["codigo"].str[:2]
    m["q"] = m["quantidade"] / 1000
    nos_polos = set(polos["cod_municipio"])
    mx = m.groupby("codigo")["q"].max()
    manter = set(mx[mx >= 1].index) | nos_polos
    com_q = m.dropna(subset=["q"])
    for _, g in com_q.groupby(["uf", "ano"]):
        manter |= set(g.nlargest(n_uf, "q")["codigo"])
    # Todos os municípios que já produziram banana desde 2001 entram no catálogo (busca por município);
    # os que não entram nos rankings vão para um arquivo à parte, baixado só quando alguém escolhe um deles.
    produziu = set(m.loc[(m["q"] > 0) | (m["area_colhida"] > 0), "codigo"])
    m = m[m["codigo"].isin(manter | produziu)]
    por_cod = polos.drop_duplicates("cod_municipio").set_index("cod_municipio")["slug"]
    itens, demais, catalogo = [], [], []
    for cod, g in m.groupby("codigo"):
        g = g.set_index("ano").reindex(anos)
        nome = m.loc[m["codigo"] == cod, "nome"].iloc[0]
        it = {"c": cod, "n": nome, "u": SIGLA_POR_CODIGO.get(cod[:2]), "p": por_cod.get(cod),
              "ad": serie(g["area_destinada"], 0), "ac": serie(g["area_colhida"], 0),
              "q": serie(g["q"], 3), "v": serie(g["vbp"] / 1000, 3)}
        catalogo.append([cod, nome, it["u"]])
        (itens if cod in manter else demais).append(it)
    chave = lambda i: (i["u"] or "", i["n"])          # noqa: E731
    itens.sort(key=chave); demais.sort(key=chave)
    catalogo.sort(key=lambda c: (c[2] or "", c[1]))
    return anos, itens, demais, catalogo


def _classes(valores: dict):
    """Cinco classes por quintis dos valores positivos. Devolve (classes por UF, quebras)."""
    pos = np.array([v for v in valores.values() if v is not None and v > 0], dtype=float)
    if len(pos) < 5:
        return {k: None for k in valores}, []
    quebras = [float(q) for q in np.quantile(pos, [.2, .4, .6, .8])]
    cls = {k: (int(np.searchsorted(quebras, v, side="right")) if (v is not None and v > 0) else None)
           for k, v in valores.items()}
    return cls, quebras


def _gerar_uf(uf: pd.DataFrame, ultimo: int, meta_base: dict, flag: dict, deflator=None):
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
        j = montar_json(p, ano_final=ultimo, deflator=deflator)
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


def gerar(dados: dict, polos: pd.DataFrame, demo: bool = False, saida=None, deflator=None):
    saida = saida or config.OUT
    flag = {"demo": True} if demo else {}
    datasets = []

    def registrar(id_, caminho, ultimo_ano):
        datasets.append({"id": id_, "caminho": caminho, "fonte": FONTE, "periodicidade": "anual",
                         "ultimo_ano": ultimo_ano})

    # Brasil
    br = metrics.painel(dados["br"][["ano"] + metrics.BASE])
    j = montar_json(br, {"id": "mi-brasil", "titulo": "Brasil", **flag}, deflator=deflator)
    ultimo_br = j["meta"]["ultimo_ano"]
    gravar(saida / "mercado-interno" / "brasil.json", j)
    registrar("mi-brasil", "mercado-interno/brasil.json", ultimo_br)

    # Estados
    j_uf = _gerar_uf(dados.get("uf"), ultimo_br, {"fonte": FONTE, "periodicidade": "anual",
                                                  "atualizado_em": _hoje()}, flag, deflator=deflator)
    if j_uf:
        gravar(saida / "mercado-interno" / "uf.json", j_uf)
        registrar("mi-uf", "mercado-interno/uf.json", ultimo_br)

    # Polos
    muni = dados["mun"]
    agreg = metrics.agregar_polos(muni, polos)
    catalogo, series_polos = [], {}
    apresentacoes = _apresentacoes()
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
                         ranking=_ranking(muni, cods, int(ultimo)), deflator=deflator)
        caminho = f"mercado-interno/polos/{slug}.json"
        gravar(saida / caminho, jp)
        catalogo.append({"slug": slug, "nome": nome,
                         "ufs": sorted(set(polos.loc[polos["slug"] == slug, "uf"].dropna())),
                         "n_municipios": len(cods),
                         "apresentacao": apresentacoes.get(slug, "")})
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
    # Séries anuais dos municípios (rankings por ano, ganhos e perdas de participação, municípios dos polos)
    anos_m, mun_itens, mun_demais, catalogo = _municipios(muni, polos, ultimo_br)
    # Todos precisam de coordenada: o ranking muda com ano, estado e métrica (inclusive rendimento)
    coords_m = geo.centroides([it["c"] for it in mun_itens])
    for it in mun_itens:
        ll = coords_m.get(it["c"])
        it["lon"], it["lat"] = (ll if ll else (None, None))
    gravar(saida / "mercado-interno" / "municipios.json", {
        "meta": {"id": "mi-municipios", "titulo": "Municípios produtores", "fonte": FONTE,
                 "periodicidade": "anual", "ultimo_ano": ultimo_br, "atualizado_em": _hoje(), **flag},
        "unidades": {"ad": "ha", "ac": "ha", "q": "mil t", "v": "R$ milhões (valores nominais)"},
        "anos": anos_m, "municipios": mun_itens, "catalogo": catalogo,
        # fator para deixar o VBP em R$ do último ano (IGP-DI), usado no índice base 100 de um município
        "deflator_vbp": None if deflator is None or ultimo_br not in deflator.index else
        [valor(deflator.loc[ultimo_br] / deflator.loc[a], 5) if a in deflator.index else None for a in anos_m]})
    registrar("mi-municipios", "mercado-interno/municipios.json", ultimo_br)
    gravar(saida / "mercado-interno" / "municipios-demais.json", {
        "meta": {"id": "mi-municipios-demais", "titulo": "Demais municípios produtores", "fonte": FONTE, **flag},
        "anos": anos_m, "municipios": mun_demais})

    ano_m, itens = _top_municipios(muni, polos, coords)
    if itens:
        gravar(saida / "mercado-interno" / "top-municipios.json", {
            "meta": {"id": "mi-top-municipios", "titulo": "Principais municípios produtores", "fonte": FONTE,
                     "periodicidade": "anual", "ultimo_ano": ano_m, "atualizado_em": _hoje(), **flag},
            "unidade": "mil t", "municipios": itens})
        registrar("mi-top-municipios", "mercado-interno/top-municipios.json", ano_m)

    manifest.atualizar("mi-", datasets, demo=demo, saida=saida)
    print(f"JSON gravados em {saida} ({len(datasets)} arquivos de dados)")
