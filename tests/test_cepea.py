import pandas as pd
import pytest
from pipeline.transform import cepea


def _planilha(tmp_path, linhas):
    df = pd.DataFrame(linhas, columns=["Produto", "Região", "Dia", "Mês", "Ano", "Unidade", "Preço"])
    df.loc[len(df)] = ["Fonte: Hortifruti/Cepea", None, None, None, None, None, None]
    arq = tmp_path / "precos.xlsx"
    df.to_excel(arq, index=False)
    return [arq]


def test_ler_converte_caixa_no_atacado_e_descarta_o_que_nao_converte(tmp_path):
    linhas = []
    for dia in (2, 9, 16, 23):
        linhas.append(["Nanica primeira - atacado", "São Paulo (capital)", dia, 1, 2026, "caixa de 22 Kg", 44.0])
        linhas.append(["Nanica primeira - produtor", "Linhares", dia, 1, 2026, "quilograma", 1.5])
    linhas.append(["Nanica primeira - produtor", "Linhares", 30, 1, 2026, "Cento", 2.0])
    linhas.append(["Nanica primeira - produtor", "Delfinópolis", 2, 1, 2026, "quilograma", 1.0])
    df, fora = cepea.ler(_planilha(tmp_path, linhas))
    assert set(df["local"]) == {"São Paulo (capital)", "Linhares"}
    assert df.loc[df["nivel"] == "atacado", "preco"].tolist() == [2.0] * 4
    assert fora == {"unidade": 1, "poucas_cotacoes": 1}


def test_ler_recusa_produto_desconhecido(tmp_path):
    with pytest.raises(ValueError):
        cepea.ler(_planilha(tmp_path, [["Maçã", "Linhares", 2, 1, 2026, "quilograma", 1.0]]))


def test_variacao_compara_so_locais_das_duas_semanas():
    recorte = pd.DataFrame({
        "local": ["A", "A", "B", "A"],
        "data": pd.to_datetime(["2026-01-02", "2026-01-09", "2026-01-09", "2026-01-30"]),
        "preco": [1.0, 1.1, 3.0, 2.0],
    })
    s = cepea.semanal(recorte)
    assert s["preco"].tolist() == pytest.approx([1.0, 2.05, 2.0])
    assert s["var_pct"].iloc[1] == pytest.approx(10.0)
    assert pd.isna(s["var_pct"].iloc[2])                        # três semanas sem cotação


def test_deflator_usa_o_ultimo_indice_para_mes_sem_dado():
    igpdi = pd.Series([100.0, 110.0], index=[202601, 202602])
    f = cepea.deflator(pd.DatetimeIndex(["2026-01-02", "2026-02-06", "2026-03-06"]), igpdi)
    assert f.tolist() == pytest.approx([1.1, 1.0, 1.0])


def test_envelope_usa_anos_anteriores_quando_existem():
    precos = pd.Series([1.0, 2.0, 5.0], index=pd.to_datetime(["2025-01-03", "2025-01-10", "2026-01-02"]))
    env = cepea.envelope(precos, 2026)
    assert (env["anos"], env["ano_atual"]) == ([2025], 2026)
    assert (env["min"][1], env["max"][1], env["atual"][1]) == (1.0, 2.0, 5.0)
    so_um = cepea.envelope(precos, 2025)
    assert so_um["ano_atual"] is None and so_um["atual"] is None


def test_produtor_usa_caixa_ate_passar_a_cotar_por_quilo(tmp_path):
    base = ["Nanica primeira - produtor", "Vale do Ribeira"]
    linhas = [base + [dia, 6, 2011, "caixa de 22 Kg", 11.0] for dia in (3, 10, 17, 24)]
    linhas += [base + [dia, 6, 2012, "quilograma", 0.8] for dia in (1, 8)]
    linhas.append(base + [15, 6, 2012, "caixa de 22 Kg", 0.8])     # valor por quilo rotulado como caixa
    df, fora = cepea.ler(_planilha(tmp_path, linhas))
    assert df["preco"].tolist() == pytest.approx([0.5] * 4 + [0.8] * 2)
    assert fora["unidade"] == 1


def test_serie_cotada_por_cento_fica_de_fora(tmp_path):
    base = ["Pacovã primeira - produtor", "Vale do São Francisco"]
    linhas = [base + [dia, 6, 2019, "Cento", 25.0] for dia in (7, 14, 21, 28)]
    linhas.append(base + [5, 7, 2019, "quilograma", 24.0])
    df, fora = cepea.ler(_planilha(tmp_path, linhas))
    assert df.empty and fora["unidade"] == 5
