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


def test_gera_json_valido(tmp_path):
    """Fixture mínima de teste (não é dado do site): confere só a estrutura dos JSON gerados."""
    polos = pd.DataFrame({"polo": ["Teste"] * 3, "slug": ["teste"] * 3, "uf": ["BA"] * 3,
                          "municipio": ["A", "B", "C"], "cod_municipio": ["1", "2", "3"]})
    anos = range(1994, 2026)

    def painel(codigo, nome, fator):
        return pd.DataFrame([{"codigo": codigo, "nome": nome, "ano": a, "area_destinada": 11.0 * fator,
                              "area_colhida": 10.0 * fator, "quantidade": 150.0 * fator, "vbp": 90.0 * fator}
                             for a in anos])
    mun = pd.concat([painel("1", "A", 1), painel("2", "B", 2), painel("3", "C", 3)], ignore_index=True)
    uf = painel("29", "Bahia", 20)
    dados = {"mun": mun, "br": painel("1", "Brasil", 100), "uf": uf,
             "coords": {"1": (-40.0, -12.0), "2": (-41.0, -13.0), "3": (-42.0, -14.0)}}
    validar(dados, polos)
    mercado_interno.gerar(dados, polos, saida=tmp_path)
    def sem_nan(x): raise ValueError(f"constante inválida no JSON: {x}")
    for arq in tmp_path.rglob("*.json"):
        json.loads(arq.read_text(encoding="utf-8"), parse_constant=sem_nan)
    j = json.loads((tmp_path / "mercado-interno" / "polos" / "teste.json").read_text(encoding="utf-8"))
    assert len(j["anos"]) == len(j["series"]["produtividade"])
    assert j["indice_base100"]["anos"][0] == j["indice_base100"]["ano_base"]


def test_codigo_ibge_valido():
    assert referencia.codigo_ibge_valido("3550308")        # São Paulo
    assert referencia.codigo_ibge_valido("5203906")        # Buriti Alegre
    assert not referencia.codigo_ibge_valido("3550309") and not referencia.codigo_ibge_valido("123")


def test_importar_planilha_uma_aba_por_polo(tmp_path, monkeypatch):
    import openpyxl
    from pipeline import config
    monkeypatch.setattr(config, "REF", tmp_path)
    wb = openpyxl.Workbook()
    wb.active.title = "Polos"                                   # aba de links: deve ser ignorada
    wb.active.append(["Linhares"])
    wb.create_sheet("Critérios").append(["Critérios para exclusão:"])
    cab = ["Nome polo", "UF", "Município", "Código IBGE Município", "Observação (vizinhos limítrofes)"]
    a = wb.create_sheet("Sudoeste Paraense")
    a.append(cab)
    a.append(["Transamazônica ", "PA", " Altamira ", "1500602", None])
    a.append(["Transamazônica", "PA", "Longe", 1500000, "Distante"])
    b = wb.create_sheet("Linhares")
    b.append(cab)
    b.append(["Linhares", "ES", "Linhares", 3203205, None])
    xlsx = tmp_path / "p.xlsx"
    wb.save(xlsx)
    referencia.importar_planilha(xlsx)
    polos = referencia.carregar_polos()
    assert list(polos["municipio"]) == ["Altamira", "Linhares"]            # 'Distante' fora, espaços limpos
    assert list(polos["polo"]) == ["Sudoeste Paraense", "Linhares"]        # renomeado
    assert list(polos["cod_municipio"]) == ["1500602", "3203205"]
    assert (tmp_path / "polos_excluidos.csv").exists()


def test_polo_tem_ranking_com_as_cinco_metricas():
    import json
    from pathlib import Path
    arq = next(Path("docs/data/mercado-interno/polos").glob("*.json"))
    r = json.loads(arq.read_text(encoding="utf-8"))["ranking_municipios"]
    assert r, "polo sem ranking"
    for k in ("area_destinada", "area_colhida", "produtividade", "quantidade_mil_t", "vbp_milhoes"):
        assert k in r[0]


def test_ultimo_ano_publicado(tmp_path):
    from pipeline.run_all import ultimo_ano_publicado
    arq = tmp_path / "manifest.json"
    assert ultimo_ano_publicado(arq) is None                       # sem manifest
    ds = [{"id": "mi-brasil", "ultimo_ano": 2024}]
    arq.write_text(json.dumps({"datasets": ds}), encoding="utf-8")
    assert ultimo_ano_publicado(arq) == 2024


def test_so_se_novo_nao_baixa_quando_ano_ja_publicado(monkeypatch):
    from pipeline import run_all
    monkeypatch.setattr(run_all.extrai_sidra, "descobrir", lambda: ("2913", 2024))
    monkeypatch.setattr(run_all, "ultimo_ano_publicado", lambda: 2024)
    def nao_chamar(*a, **k):
        raise AssertionError("não deveria baixar")
    monkeypatch.setattr(run_all.extrai_sidra, "baixar_tudo", nao_chamar)
    monkeypatch.setattr(run_all.referencia, "preparar", nao_chamar)
    assert run_all.main(["--so-se-novo"]) is False


def test_quantidade_antes_de_2001_vira_ausente():
    """Até 2000 a banana era medida em mil cachos: não pode entrar na série em toneladas."""
    pag = [{"D1C": "Brasil (Código)", "D1N": "Brasil", "D2C": "Variável (Código)", "D2N": "Variável",
            "D3C": "Ano (Código)", "D3N": "Ano", "V": "Valor"},
           {"D1C": "1", "D1N": "Brasil", "D2C": "214", "D2N": "q", "D3C": "2000", "D3N": "2000", "V": "566336"},
           {"D1C": "1", "D1N": "Brasil", "D2C": "214", "D2N": "q", "D3C": "2001", "D3N": "2001", "V": "6177293"}]
    df = t.parse_pagina(pag).set_index("ano")["valor"]
    assert np.isnan(df.loc[2000]) and df.loc[2001] == 6177293
