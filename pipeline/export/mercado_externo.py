"""Gera o JSON da tela Mercado Externo · Mundo (FAOSTAT): produção, produtividade e comércio mundial."""
import pandas as pd
from .. import config
from ..transform.faostat import eh_pais
from .json_writer import gravar, serie, valor
from . import manifest

FONTE = "FAOSTAT (FAO/ONU) — Produção (QCL) e Comércio (TCL), item Bananas"
# Séries por continente exibidas nos gráficos de linha (ordem da legenda do protótipo)
CONTINENTES_AREA = ["Ásia", "África", "América", "Oceania"]
CONTINENTES_PRODUTIVIDADE = ["Ásia", "África", "América"]
REGIOES_DESEMPENHO = ["Mundo", "Brasil", "África", "América", "Ásia", "Europa", "Oceania"]
N_PAISES_PRODUTIVIDADE = 10      # maiores produtores (por volume) no gráfico de produtividade
N_FATIAS = 5                     # países no gráfico de rosca; o resto vira "Outros"


def _var_pct(atual, anterior):
    if atual is None or anterior is None or pd.isna(atual) or pd.isna(anterior) or anterior <= 0:
        return None
    return valor((atual / anterior - 1) * 100, 2)


def _serie_area(prod: pd.DataFrame, nome: str, anos: list) -> dict:
    """Área colhida (mil ha), produção (mil t) e produtividade (t/ha) de uma área, alinhadas a `anos`."""
    d = prod[prod["nome"] == nome].set_index("ano").reindex(anos)
    produtividade = d["producao"] / d["area_colhida"].where(d["area_colhida"] > 0)
    return {"area_colhida_mil_ha": serie(d["area_colhida"] / 1_000, 2),
            "producao_mil_t": serie(d["producao"] / 1_000, 2),
            "produtividade": serie(produtividade, 2)}


def _kpis(prod: pd.DataFrame, ano: int) -> dict:
    mundo = prod[prod["cod_fao"] == config.FAOSTAT_MUNDO].set_index("ano")
    atual, ant = mundo.loc[ano], mundo.loc[ano - 1]
    prod_atual = atual["producao"] / atual["area_colhida"]
    prod_ant = ant["producao"] / ant["area_colhida"]

    def posicao(a):
        p = prod[eh_pais(prod) & (prod["ano"] == a)].sort_values("producao", ascending=False).reset_index()
        achado = p.index[p["cod_fao"] == config.FAOSTAT_BRASIL]
        return int(achado[0]) + 1 if len(achado) else None

    return {
        "ano": ano,
        "producao_mundial": {"valor": valor(atual["producao"] / 1e6, 2), "unidade": "mi t",
                             "var_pct": _var_pct(atual["producao"], ant["producao"])},
        "area_colhida": {"valor": valor(atual["area_colhida"] / 1e6, 2), "unidade": "mi ha",
                         "var_pct": _var_pct(atual["area_colhida"], ant["area_colhida"])},
        "produtividade_mundial": {"valor": valor(prod_atual, 2), "unidade": "t/ha",
                                  "var_pct": _var_pct(prod_atual, prod_ant)},
        "posicao_brasil": {"valor": posicao(ano), "anterior": posicao(ano - 1)},
    }


def _produtividade_paises(prod: pd.DataFrame, ano: int) -> list:
    p = prod[eh_pais(prod) & (prod["ano"] == ano) & (prod["area_colhida"] > 0)].copy()
    p = p.sort_values("producao", ascending=False).head(N_PAISES_PRODUTIVIDADE)
    p["produtividade"] = p["producao"] / p["area_colhida"]
    p = p.sort_values("produtividade", ascending=False)
    return [{"nome": r.nome, "produtividade": valor(r.produtividade, 1), "producao_mil_t": valor(r.producao / 1e3, 1),
             "brasil": bool(r.cod_fao == config.FAOSTAT_BRASIL)} for r in p.itertuples()]


def _fatias(com: pd.DataFrame, ano: int, coluna: str) -> list:
    """Participação (%) de cada país no total MUNDIAL do FAOSTAT; top N + 'Outros'."""
    mundo = com[(com["cod_fao"] == config.FAOSTAT_MUNDO) & (com["ano"] == ano)][coluna]
    total = float(mundo.iloc[0]) if len(mundo) and mundo.iloc[0] > 0 else None
    p = com[eh_pais(com) & (com["ano"] == ano)].dropna(subset=[coluna]).sort_values(coluna, ascending=False)
    if total is None or p.empty:
        return []
    top = p.head(N_FATIAS)
    itens = [{"nome": r.nome, "pct": valor(getattr(r, coluna) / total * 100, 1)} for r in top.itertuples()]
    itens.append({"nome": "Outros", "pct": valor(max(0.0, 100 - sum(i["pct"] for i in itens)), 1)})
    return itens


def _desempenho(com: pd.DataFrame, ano: int, coluna: str) -> list:
    """Variação (%) do último ano contra o anterior, para Mundo, Brasil e continentes."""
    out = []
    for nome in REGIOES_DESEMPENHO:
        d = com[com["nome"] == nome].set_index("ano")[coluna]
        atual, anterior = d.get(ano), d.get(ano - 1)
        out.append({"nome": nome, "var_pct": _var_pct(atual, anterior),
                    "atual": valor(atual, 0), "anterior": valor(anterior, 0)})   # bases: explicam variações extremas
    return out


def _comercio_do_ano(com: pd.DataFrame, ano: int) -> dict:
    """Blocos do comércio mundial de um ano (rosca de exportadores/importadores e desempenho contra o ano anterior)."""
    return {
        "exportadores": {"volume": _fatias(com, ano, "exp_t"), "valor": _fatias(com, ano, "exp_usd_mil")},
        "importadores": {"volume": _fatias(com, ano, "imp_t"), "valor": _fatias(com, ano, "imp_usd_mil")},
        "desempenho_exportacao": {"volume": _desempenho(com, ano, "exp_t"), "valor": _desempenho(com, ano, "exp_usd_mil")},
        "desempenho_importacao": {"volume": _desempenho(com, ano, "imp_t"), "valor": _desempenho(com, ano, "imp_usd_mil")},
    }


def montar_mundo(prod: pd.DataFrame, com: pd.DataFrame, fonte_atualizada: dict, demo: bool = False) -> dict:
    """prod/com: tabelas largas do FAOSTAT já com a coluna 'nome' (português)."""
    mundo_p = prod[prod["cod_fao"] == config.FAOSTAT_MUNDO].dropna(subset=["producao"])
    ano_p = int(mundo_p["ano"].max())
    mundo_c = com[com["cod_fao"] == config.FAOSTAT_MUNDO].dropna(subset=["exp_t"])
    ano_c = int(mundo_c["ano"].max())
    anos = list(range(int(mundo_p["ano"].min()), ano_p + 1))
    anos_c = list(range(int(mundo_c["ano"].min()), ano_c + 1))     # anos com comércio (filtro de ano da tela)

    return {
        "meta": {"id": "me-mundo", "titulo": "Mercado Externo · Mundo", "fonte": FONTE, "periodicidade": "anual",
                 "ultimo_ano": ano_p, "ultimo_ano_comercio": ano_c, "atualizado_em": manifest.hoje(),
                 "fonte_atualizada_em": fonte_atualizada, **({"demo": True} if demo else {})},
        "unidades": {"area_colhida_mil_ha": "mil ha", "producao_mil_t": "mil t", "produtividade": "t/ha"},
        "producao": {
            "anos": anos,
            "mundo": _serie_area(prod, "Mundo", anos),
            "brasil": _serie_area(prod, "Brasil", anos),
            "continentes": {c: _serie_area(prod, c, anos) for c in config.FAOSTAT_CONTINENTES.values()},
            "kpis": _kpis(prod, ano_p),
            "produtividade_paises": {"ano": ano_p, "itens": _produtividade_paises(prod, ano_p)},
        },
        "comercio": {
            "ano": ano_c,
            # o mais recente também fica na raiz (compatibilidade); a tela usa "por_ano" (filtro de ano)
            **_comercio_do_ano(com, ano_c),
            "anos": anos_c,
            "por_ano": {str(a): _comercio_do_ano(com, a) for a in anos_c},
        },
    }


def gerar(prod: pd.DataFrame, com: pd.DataFrame, fonte_atualizada: dict, demo: bool = False, saida=None):
    saida = saida or config.OUT
    j = montar_mundo(prod, com, fonte_atualizada, demo)
    caminho = "mercado-externo/mundo.json"
    gravar(saida / caminho, j)
    manifest.atualizar("me-mundo", [{"id": "me-mundo", "caminho": caminho, "fonte": FONTE, "periodicidade": "anual",
                                "ultimo_ano": j["meta"]["ultimo_ano"],
                                "ultimo_ano_comercio": j["meta"]["ultimo_ano_comercio"],
                                "fonte_atualizada_em": fonte_atualizada}], demo=demo, saida=saida)
    print(f"JSON gravado: {saida / caminho}")
    return j
