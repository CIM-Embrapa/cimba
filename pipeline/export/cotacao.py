"""JSON da tela Cotação (fonte CEPEA): docs/data/cotacao/cepea.json."""
import pandas as pd
from .. import config
from ..transform import cepea as trata
from . import manifest
from .json_writer import gravar, serie, valor

TODOS = "todos"
PADROES = ("primeira", "segunda")          # padrão comercial do CEPEA


def _bloco(recorte: pd.DataFrame, igpdi: pd.Series) -> dict:
    """Tudo o que a tela mostra para uma variedade num local (ou na média dos produtores)."""
    s = trata.semanal(recorte)
    reais = s["preco"] * trata.deflator(s.index, igpdi)
    nominal, real = trata.mensal(s["preco"]), trata.mensal(reais)
    anos = sorted(int(a) for a in set(s.index.year))

    periodos = {}
    for periodo, ano in [(TODOS, anos[-1])] + [(str(a), a) for a in anos]:
        env = trata.envelope(s["preco"], ano)
        anos_saz = anos if periodo == TODOS else [ano]
        periodos[periodo] = {
            "envelope": {"anos": env["anos"], "ano_atual": env["ano_atual"],
                         **{k: serie(env[k], 2) for k in ("min", "media", "max")},
                         "atual": None if env["atual"] is None else serie(env["atual"], 2)},
            "sazonalidade": {"anos": anos_saz, "fator": serie(trata.sazonalidade(reais, anos_saz), 3)},
        }

    ultima = s.index[-1]
    return {
        "atual": {"data": ultima.date().isoformat(), "preco": valor(s["preco"].iloc[-1], 2),
                  "var_pct": valor(s["var_pct"].iloc[-1], 1),
                  "fator_sazonal": periodos[TODOS]["sazonalidade"]["fator"][ultima.month - 1]},
        "semanas": [[d.date().isoformat(), valor(v, 1)] for d, v in s["var_pct"].items()],
        "mensal": {"meses": list(nominal.index), "nominal": serie(nominal, 2), "real": serie(real, 2)},
        "periodos": periodos,
    }


def _tipologias(produtores: pd.DataFrame, pacova: pd.DataFrame) -> dict:
    """Gráfico fixo: preço mensal ao produtor de cada variedade, nos últimos 36 meses.
    `pacova` entra mesmo com poucas cotações (quase toda a série dela é por cento); quando são menos de 3 meses,
    a série leva uma nota dizendo de onde vêm os pontos."""
    base = pd.concat([produtores[produtores["variedade"] != "pacova"], pacova])
    medias = {v: trata.mensal(trata.semanal(base[base["variedade"] == v])["preco"])
              for v in trata.VARIEDADES if (base["variedade"] == v).any()}
    tabela = pd.DataFrame(medias).sort_index().tail(36)
    series = []
    for v in tabela.columns:
        if not tabela[v].notna().any():
            continue
        nota = None
        if tabela[v].count() < 3:
            pontos = pacova[pacova["data"].dt.strftime("%Y-%m").isin(tabela[v].dropna().index)]
            datas = ", ".join(f"{d:%d/%m/%Y} ({l})" for d, l in zip(pontos["data"], pontos["local"]))
            nota = f"{trata.VARIEDADES[v]}: há cotação em reais por quilo apenas em {datas}."
        series.append({"id": v, "nome": trata.VARIEDADES[v], "dados": serie(tabela[v], 2), "nota": nota})
    return {"meses": list(tabela.index), "series": series}


def gerar(df: pd.DataFrame, igpdi: pd.Series, pacova: pd.DataFrame, saida=None):
    saida = saida or config.OUT
    produtores = df[df["nivel"] == "produtor"]

    locais = df[["local", "nivel"]].drop_duplicates().sort_values(["nivel", "local"], ascending=[False, True],
                                                                  key=lambda c: c.map(trata.slug))
    produtos = {}
    for variedade, nome in trata.VARIEDADES.items():
        padroes = {}
        for padrao in PADROES:
            dv = df[(df["variedade"] == variedade) & (df["padrao"] == padrao)]
            blocos = {}
            if (dv["nivel"] == "produtor").any():
                blocos[TODOS] = _bloco(dv[dv["nivel"] == "produtor"], igpdi)
            for (local, _), recorte in dv.groupby(["local", "nivel"]):
                blocos[trata.slug(local)] = _bloco(recorte, igpdi)
            padroes[padrao] = {"locais": blocos}
        produtos[variedade] = {"nome": nome, "padroes": padroes}

    inflacao, mes = trata.inflacao_12m(igpdi)
    ultima = df["data"].max().date().isoformat()
    gravar(saida / "cotacao" / "cepea.json", {
        "meta": {"ultima_cotacao": ultima, "igpdi_ate": f"{mes // 100}-{mes % 100:02d}",
                 "inflacao_12m": valor(inflacao, 1), "anos": sorted(int(a) for a in set(df["data"].dt.year))},
        "locais": [{"id": trata.slug(l), "nome": l, "nivel": n} for l, n in locais.itertuples(index=False)],
        "tipologias": _tipologias(produtores, pacova),
        "produtos": produtos,
    })
    manifest.atualizar("cotacao", [{
        "id": "cotacao-cepea", "caminho": "cotacao/cepea.json", "fonte": "HF Brasil/Cepea — preços médios da banana",
        "periodicidade": "semanal", "ultimo_ano": int(ultima[:4]), "atualizado_em": ultima,
    }], saida=saida)
