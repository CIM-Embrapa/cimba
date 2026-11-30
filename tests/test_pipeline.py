import json
import pandas as pd
import numpy as np
import pytest
from pipeline.transform import sidra as t
from pipeline.derive import metrics
from pipeline import referencia
from pipeline.export import mercado_interno
from pipeline.validate import validar, ErroValidacao

CAB = {"NC": "Nível Territorial (Código)", "NN": "Nível Territorial", "MC": "Unidade de Medida (Código)",
       "MN": "Unidade de Medida", "V": "Valor", "D1C": "Município (Código)", "D1N": "Município",
       "D2C": "Variável (Código)", "D2N": "Variável", "D3C": "Ano (Código)", "D3N": "Ano",
       "D4C": "Produto das lavouras permanentes (Código)", "D4N": "Produto das lavouras permanentes"}


def linha(cod, nome, var, ano, v):
    return {"NC": "6", "NN": "Município", "MC": "1", "MN": "x", "V": v, "D1C": cod, "D1N": nome,
            "D2C": var, "D2N": "v", "D3C": str(ano), "D3N": str(ano), "D4C": "2688", "D4N": "Banana (cacho)"}


def test_converter_valor():
    s = pd.Series(["10", "-", "..", "...", "X", "3.5"])
    r = t.converter_valor(s)
    assert r[0] == 10 and r[1] == 0 and np.isnan(r[2]) and np.isnan(r[3]) and np.isnan(r[4]) and r[5] == 3.5


def test_parse_e_painel_largo():
    pag = [CAB, linha("2904506", "Bom Jesus da Lapa", "216", 2024, "100"),
           linha("2904506", "Bom Jesus da Lapa", "214", 2024, "2500"),
           linha("2904506", "Bom Jesus da Lapa", "215", 2024, "..")]
    p = t.para_paineis([pag])["mun"]
    r = p.iloc[0]
    assert r["area_colhida"] == 100 and r["quantidade"] == 2500 and np.isnan(r["vbp"])


def test_produtividade_do_polo_e_soma_sobre_soma():
    muni = pd.DataFrame({"codigo": ["1", "2"], "nome": ["a", "b"], "ano": [2020, 2020],
                         "area_destinada": [np.nan] * 2, "area_colhida": [10.0, 90.0],
                         "quantidade": [300.0, 900.0], "vbp": [np.nan] * 2})
    polos = pd.DataFrame({"cod_municipio": ["1", "2"], "slug": ["p", "p"]})
    ag = metrics.agregar_polos(muni, polos)
    d = metrics.painel(ag[["ano"] + metrics.BASE])
    assert d.at[2020, "produtividade"] == pytest.approx(1200 / 100)       # 12, e não a média (30+10)/2 = 20


def test_variacao_e_indice():
    df = pd.DataFrame({"ano": range(2000, 2021), "area_destinada": np.nan, "area_colhida": np.arange(100, 121.0),
                       "quantidade": np.arange(1000, 1021.0), "vbp": np.nan})
    d = metrics.painel(df)
    assert d.at[2001, "area_colhida_var_pct"] == pytest.approx(1.0)
    idx = metrics.indice_base100(d["area_colhida"], 15)
    assert idx.index.min() == 2005 and idx.at[2005] == 100 and idx.at[2020] == pytest.approx(120 / 105 * 100)


def test_completar_codigos():
    polos = pd.DataFrame({"polo": ["x"], "uf": ["BA"], "municipio": ["Presidente Tancredo Neves"], "cod_municipio": [None]})
    ibge = pd.DataFrame({"cod_municipio": ["2925204"], "nome": ["Presidente Tancredo Neves"], "uf": ["BA"]})
    out, pend = referencia.completar_codigos(polos, ibge)
    assert out.at[0, "cod_municipio"] == "2925204" and pend.empty


def test_validacao_pega_polo_maior_que_brasil():
    muni = pd.DataFrame({"codigo": ["1"], "nome": ["a"], "ano": [2020], "area_destinada": [1.0],
                         "area_colhida": [1.0], "quantidade": [50.0], "vbp": [1.0]})
    br = pd.DataFrame({"codigo": ["1"], "nome": ["Brasil"], "ano": [2020], "area_destinada": [1.0],
                       "area_colhida": [1.0], "quantidade": [10.0], "vbp": [1.0]})
    polos = pd.DataFrame({"cod_municipio": ["1"], "slug": ["p"]})
    with pytest.raises(ErroValidacao):
        validar({"mun": muni, "br": br, "uf": br.iloc[0:0]}, polos)


def test_demo_gera_json_valido(tmp_path):
    from pipeline import demo
    polos = pd.DataFrame({"polo": ["Teste"] * 3, "slug": ["teste"] * 3, "uf": ["BA"] * 3,
                          "municipio": ["A", "B", "C"], "cod_municipio": ["1", "2", "3"]})
    dados = demo.gerar(polos)
    validar(dados, polos)
    mercado_interno.gerar(dados, polos, demo=True, saida=tmp_path)
    def sem_nan(x): raise ValueError(f"constante inválida no JSON: {x}")
    for arq in tmp_path.rglob("*.json"):
        json.loads(arq.read_text(encoding="utf-8"), parse_constant=sem_nan)
    j = json.loads((tmp_path / "mercado-interno" / "polos" / "teste.json").read_text(encoding="utf-8"))
    assert len(j["anos"]) == len(j["series"]["produtividade"]) and j["meta"]["demo"] is True
    assert j["indice_base100"]["anos"][0] == j["indice_base100"]["ano_base"]


def test_importar_planilha_e_ler_csv(tmp_path, monkeypatch):
    import openpyxl
    from pipeline import config
    monkeypatch.setattr(config, "REF", tmp_path)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Polos"
    ws.append(["Nome polo", "UF", "Código IBGE UF", "Município", "Código IBGE Município"])
    ws.append(["Transamazônica ", "PA", 15, " Altamira ", None])
    ws.append(["Linhares", "ES", 32, "Linhares", 3203205])
    c = wb.create_sheet("Conversões")
    c.append(["Cultura", "cx", "kg"])
    c.append(["Banana Nanica", 1, 22])
    xlsx = tmp_path / "p.xlsx"
    wb.save(xlsx)
    referencia.importar_planilha(xlsx)
    assert (tmp_path / "conversoes.csv").exists()
    polos = referencia.carregar_polos()
    assert list(polos["polo"]) == ["Sudoeste Paraense", "Linhares"]        # renomeado e sem espaços
    assert polos.at[0, "municipio"] == "Altamira" and pd.isna(polos.at[0, "cod_municipio"])
    assert polos.at[1, "cod_municipio"] == "3203205" and polos.at[1, "slug"] == "linhares"
