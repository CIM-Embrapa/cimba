"""Testes do pipeline do Comex Stat (Exportações/Importações Brasileiras) com dados pequenos e fictícios."""
import json
import pandas as pd
import pytest
from pipeline import config
from pipeline.transform import comex as t
from pipeline.export import comercio_brasil, manifest
from pipeline.validate import validar_comex, ErroValidacao

ATUALIZACAO = {"updated": "2026-12-04", "year": "2026", "monthNumber": "11"}


def _bruto():
    linhas = [  # ncm, ano, mes, pais, via, fob, kg
        ("08039000", 2025, 1, "Uruguai", "RODOVIARIA", 1000, 3000),
        ("08039000", 2025, 1, "Países Baixos (Holanda)", "MARITIMA", 500, 1000),
        ("08030000", 2011, 5, "Argentina", "RODOVIARIA", 200, 800),     # NCM antiga, mesmo produto
        ("08031000", 2025, 2, "Uruguai", "VIA NAO DECLARADA", 50, 100),
        ("20079923", 2026, 11, "Chile", "MARITIMA", 300, 100),
        ("99999999", 2025, 3, "Chile", "MARITIMA", 9, 9),                # fora da lista: ignorado
    ]
    return pd.DataFrame(linhas, columns=["ncm", "ano", "mes", "pais", "via_api", "fob", "kg"])


def test_classificar_produto_via_e_pais():
    df = t.classificar(_bruto())
    assert set(df["produto"]) == {"banana", "banana-da-terra", "pure"}
    assert set(df["via"]) == {"Rodoviária", "Marítima", "Outras"}
    assert "Países Baixos" in set(df["pais"])
    assert len(df) == 5


def test_mensal_indices_e_meses_nao_publicados():
    j = comercio_brasil.montar(t.classificar(_bruto()), "export", ATUALIZACAO)
    a0 = config.COMEX_ANO_INICIAL
    rod = j["mensal"]["banana"]["Rodoviária"]
    assert rod["fob"][(2025 - a0) * 12 + 0] == 1000           # jan/2025
    assert rod["kg"][(2011 - a0) * 12 + 4] == 800             # mai/2011 (NCM antiga)
    assert rod["fob"][(2026 - a0) * 12 + 10] == 0             # nov/2026 publicado, sem venda
    assert rod["fob"][(2026 - a0) * 12 + 11] is None          # dez/2026 ainda não publicado
    assert len(rod["fob"]) == (2026 - a0 + 1) * 12
    assert j["meta"]["ultimo_mes"] == 11 and j["meta"]["periodicidade"] == "mensal"


def test_paises_ordenados_com_soma_de_produtos():
    j = comercio_brasil.montar(t.classificar(_bruto()), "export", ATUALIZACAO)
    todos = j["paises"]["2025"]["todos"]
    assert todos[0][0] == "Uruguai" and sum(todos[0][1]) == 1050     # banana + banana-da-terra
    assert len(todos[0][1]) == len(j["vias"])


def test_manifest_preserva_mundo(tmp_path):
    (tmp_path / "manifest.json").write_text(json.dumps({"gerado_em": "2026-12-08", "demo": False, "datasets": [
        {"id": "me-mundo", "atualizado_em": "2026-12-08", "demo": False},
        {"id": "mi-brasil", "atualizado_em": "2026-12-07", "demo": False}]}), encoding="utf-8")
    df = t.classificar(_bruto())
    comercio_brasil.gerar({"export": df, "import": df}, ATUALIZACAO, saida=tmp_path)
    m = manifest.ler(tmp_path)
    ids = {d["id"]: d for d in m["datasets"]}
    assert set(ids) == {"me-mundo", "mi-brasil", "me-exportacoes", "me-importacoes"}
    assert ids["me-mundo"]["atualizado_em"] == "2026-12-08"
    assert ids["me-exportacoes"]["fonte_atualizada_em"] == "2026-12-04"


def test_validacao_barra_negativo_e_mes_futuro():
    df = t.classificar(_bruto())
    validar_comex({"export": df}, ATUALIZACAO)
    ruim = df.copy()
    ruim.loc[0, "fob"] = -1
    with pytest.raises(ErroValidacao):
        validar_comex({"export": ruim}, ATUALIZACAO)
    with pytest.raises(ErroValidacao):
        validar_comex({"export": df}, {"year": "2026", "monthNumber": "10"})
