"""Testes do pipeline do FAOSTAT (Mercado Externo · Mundo) com dados pequenos e fictícios."""
import json
import pandas as pd
import pytest
from pipeline.transform import faostat as t
from pipeline.export import mercado_externo, manifest
from pipeline.validate import validar_faostat, ErroValidacao

# cod_fao, m49, area, nome
AREAS = [(5000, "001", "World", "Mundo"), (5100, "002", "Africa", "África"), (5200, "019", "Americas", "América"),
         (5300, "142", "Asia", "Ásia"), (5400, "150", "Europe", "Europa"), (5500, "009", "Oceania", "Oceania"),
         (21, "076", "Brazil", "Brasil"), (100, "356", "India", "Índia"), (58, "218", "Ecuador", "Equador"),
         (351, "159", "China", "China (agregado)"), (265, "159.03", "China (excluding intra-trade)", "x")]


def _producao():
    linhas = []
    for ano, fator in ((2023, 1.0), (2024, 1.1)):
        valores = {5000: (100, 2000), 5100: (30, 500), 5200: (30, 500), 5300: (35, 900), 5400: (1, 20), 5500: (4, 80),
                   21: (10, 150), 100: (20, 800), 58: (5, 250), 351: (8, 300), 265: (8, 300)}
        for cod, m49, area, nome in AREAS:
            a, p = valores[cod]
            linhas.append({"cod_fao": cod, "m49": m49, "area": area, "nome": nome, "ano": ano,
                           "area_colhida": a * 1000, "producao": p * 1000 * fator})
    return pd.DataFrame(linhas)


def _comercio():
    linhas = []
    for ano, imp_br in ((2023, 50), (2024, 300)):
        for cod, m49, area, nome in AREAS:
            exp = {5000: 1000, 58: 400, 21: 20, 100: 5}.get(cod, 10)
            linhas.append({"cod_fao": cod, "m49": m49, "area": area, "nome": nome, "ano": ano,
                           "exp_t": exp, "exp_usd_mil": exp * 0.6, "imp_t": imp_br if cod == 21 else 900 if cod == 5000 else 50,
                           "imp_usd_mil": 1.0})
    return pd.DataFrame(linhas)


def test_eh_pais_exclui_agregados_e_china_duplicada():
    df = _producao()
    paises = set(df[t.eh_pais(df)]["cod_fao"])
    assert paises == {21, 100, 58}          # sem mundo, continentes, 'China' (351) e 'excluding intra-trade'


def test_mundo_kpis_ranking_e_fatias():
    j = mercado_externo.montar_mundo(_producao(), _comercio(), {"producao": "x", "comercio": "y"})
    k = j["producao"]["kpis"]
    assert k["ano"] == 2024 and k["producao_mundial"]["var_pct"] == pytest.approx(10.0)
    assert k["posicao_brasil"] == {"valor": 3, "anterior": 3}      # Índia 800, Equador 250, Brasil 150
    fatias = j["comercio"]["exportadores"]["volume"]
    assert fatias[0]["nome"] == "Equador" and fatias[0]["pct"] == pytest.approx(40.0)
    assert fatias[-1]["nome"] == "Outros" and sum(f["pct"] for f in fatias) == pytest.approx(100, abs=0.2)
    brasil = next(d for d in j["comercio"]["desempenho_importacao"]["volume"] if d["nome"] == "Brasil")
    assert brasil["var_pct"] == pytest.approx(500.0) and brasil["anterior"] == 50   # base exposta para a nota


def test_manifest_preserva_outras_fontes(tmp_path):
    (tmp_path / "manifest.json").write_text(json.dumps(
        {"gerado_em": "2026-01-01", "demo": False, "datasets": [{"id": "mi-brasil", "atualizado_em": "2026-01-01"}]}),
        encoding="utf-8")
    manifest.atualizar("me-", [{"id": "me-mundo"}], saida=tmp_path)
    m = json.loads((tmp_path / "manifest.json").read_text(encoding="utf-8"))
    assert [d["id"] for d in m["datasets"]] == ["mi-brasil", "me-mundo"]
    assert m["demo"] is False


def test_validacao_faostat_pega_paises_maiores_que_mundo():
    prod = _producao()
    prod.loc[prod["cod_fao"] == 100, "producao"] = 10_000_000
    with pytest.raises(ErroValidacao):
        validar_faostat(prod, _comercio())
