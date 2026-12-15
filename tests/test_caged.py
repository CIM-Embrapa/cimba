"""Testes do pipeline do Novo CAGED (Mercado de Trabalho) com dados pequenos e fictícios."""
import pandas as pd
from pipeline.transform import caged as t
from pipeline.validate import validar_caged

COLUNAS = ["arquivo", "sinal", "competênciamov", "competênciadec", "uf", "saldomovimentação", "salário",
           "indtrabintermitente", "idade", "graudeinstrução", "sexo", "raçacor"]


def _bruto():
    linhas = [  # arquivo, sinal, comp, dec, uf, saldo, salário, intermitente, idade, instrução, sexo, raça
        ("MOV", 1, 202501, 202501, 29, 1, 1500.0, 0, 25, 7, 1, 3),     # admissão BA
        ("MOV", 1, 202501, 202501, 29, 1, 2500.0, 0, 41, 9, 3, 1),     # admissão BA, superior completo
        ("MOV", 1, 202501, 202501, 29, 1, 9.0, 0, 30, 5, 1, 3),        # salário absurdo: fora da média
        ("MOV", 1, 202502, 202502, 31, -1, 1600.0, 0, 50, 7, 1, 6),    # desligamento MG
        ("FOR", 1, 202501, 202502, 31, 1, 1700.0, 1, 18, 2, 1, 6),     # fora do prazo, intermitente, sem raça
        ("EXC", -1, 202501, 202502, 29, 1, 9.0, 0, 30, 5, 1, 3),       # exclui a admissão do salário absurdo
        ("MOV", 1, 202602, 202602, 29, 1, 1800.0, 0, 33, 7, 1, 3),     # último mês publicado: fev/2026
    ]
    return pd.DataFrame(linhas, columns=COLUNAS)


IGPDI = pd.Series({202501: 1.0, 202502: 1.0, 202602: 1.1, 202603: 1.2})


def test_agregar_saldo_salario_e_perfil():
    d = t.agregar(_bruto(), IGPDI)
    assert d["anos"][0] == 2020 and (d["ultimo_ano"], d["ultimo_mes"]) == (2026, 2)
    m = d["brasil"]["mensal"]
    i = (2025 - 2020) * 12                       # jan/2025
    assert m["adm"][i] == 3                      # 4 admissões declaradas − 1 excluída (o FOR conta em jan)
    assert m["desl"][i + 1] == 1
    assert m["sal_n"][i] == 2                    # intermitente e salário absurdo ficam fora
    assert m["sal_soma"][i] == 4000.0
    assert m["sal_soma_real"][i] == 4000.0 * 1.2  # base = último mês do IGP-DI
    assert m["adm"][(2026 - 2020) * 12 + 2] is None   # mar/2026 ainda não publicado
    assert d["ufs"]["BA"]["mensal"]["adm"][i] == 2 and d["ufs"]["MG"]["mensal"]["adm"][i] == 1
    p = d["brasil"]["sexo_raca"][2025]
    assert p["sexo"] == [2, 1] and p["sem_raca"] == 1
    assert p["homens"][0] == 1 and p["mulheres"][1] == 1    # parda (homem) e branca (mulher)
    assert d["brasil"]["escolaridade"][2025][-2] == 1         # superior completo (só graduação)
    assert d["brasil"]["escolaridade"][2025][-1] == 0         # pós-graduação (mestrado, doutorado e pós)
    assert d["brasil"]["idade"][2025][0] == 1                 # até 19
    validar_caged(d)
