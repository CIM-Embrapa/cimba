"""Novo CAGED -> agregados do mercado de trabalho do cultivo de banana (CNAE 0133-4/02).

Regras (as mesmas do MTE):
  - cada movimentação conta na sua competência (competênciamov), venha ela do MOV ou do FOR;
  - as exclusões (EXC) entram com o sinal invertido;
  - admissão = saldomovimentação +1; desligamento = −1; saldo = admissões − desligamentos;
  - salário médio de admissão: sem intermitentes e só salários entre 0,3 e 150 salários mínimos.
O perfil (idade, escolaridade, sexo × raça-cor) é o de quem foi ADMITIDO no período: o CAGED registra
movimentações, não o estoque de empregados.
"""
import numpy as np
import pandas as pd
from .. import config
from ..ufs import UFS

# Faixas de idade (rótulo, idade mínima, idade máxima)
FAIXAS_IDADE = [("até 19", 0, 19), ("20–24", 20, 24), ("25–29", 25, 29), ("30–34", 30, 34), ("35–39", 35, 39),
                ("40–44", 40, 44), ("45–49", 45, 49), ("50–54", 50, 54), ("55–59", 55, 59), ("60–64", 60, 64),
                ("65+", 65, 200)]
ESCOLARIDADE = [("Analfabeto", [1]), ("Fundamental incompleto", [2, 3, 4]), ("Fundamental completo", [5]),
                ("Médio incompleto", [6]), ("Médio completo", [7]), ("Superior incompleto", [8]),
                ("Superior completo", [9]), ("Pós-graduação", [10, 11, 80])]    # 10 mestrado, 11 doutorado, 80 pós-graduação
RACAS = [("Parda", 3), ("Branca", 1), ("Preta", 2), ("Indígena", 5), ("Amarela", 4)]   # ordem do protótipo
SEXOS = [("homens", 1), ("mulheres", 3)]


def preparar(df: pd.DataFrame, igpdi: pd.Series) -> tuple[pd.DataFrame, int]:
    """Filtra o período válido e marca admissões, desligamentos e salários válidos."""
    ultimo = int(df.loc[df["arquivo"] == "MOV", "competênciadec"].astype(int).max())
    ini = config.CAGED_ANO_INICIAL * 100 + 1
    df = df[(df["competênciamov"] >= ini) & (df["competênciamov"] <= ultimo)].copy()
    df["ano"] = df["competênciamov"] // 100
    df["sigla"] = df["uf"].map(lambda c: UFS.get(str(int(c)), (None,))[0] if pd.notna(c) else None)
    df["adm"] = np.where(df["saldomovimentação"] == 1, df["sinal"], 0)
    df["desl"] = np.where(df["saldomovimentação"] == -1, df["sinal"], 0)
    # ano ainda sem salário mínimo em config.SALARIO_MINIMO: usa o último conhecido (é só uma faixa
    # de plausibilidade; atualizar o dicionário quando sair o novo valor)
    ultimo_sm = config.SALARIO_MINIMO[max(config.SALARIO_MINIMO)]
    sm = df["ano"].map(lambda a: config.SALARIO_MINIMO.get(a, ultimo_sm))
    ok = ((df["saldomovimentação"] == 1) & (df["indtrabintermitente"] != 1) & df["salário"].notna()
          & (df["salário"] >= config.CAGED_SALARIO_MIN_SM * sm) & (df["salário"] <= config.CAGED_SALARIO_MAX_SM * sm))
    base = igpdi.index.max()
    fator = df["competênciamov"].map(lambda c: igpdi.get(base) / igpdi.get(c) if c in igpdi.index else np.nan)
    df["sal_n"] = np.where(ok, df["sinal"], 0)
    df["sal_soma"] = np.where(ok, df["sinal"] * df["salário"], 0.0)
    df["sal_soma_real"] = np.where(ok, df["sinal"] * df["salário"] * fator, 0.0)
    return df, ultimo


def _mensal(df: pd.DataFrame, ano0: int, ultimo: int) -> dict:
    """Uma posição por mês desde jan/ano0 (índice = (ano − ano0) × 12 + mês − 1); meses não publicados = null."""
    n = (ultimo // 100 - ano0 + 1) * 12
    publicado = (ultimo // 100 - ano0) * 12 + ultimo % 100
    g = df.groupby("competênciamov")[["adm", "desl", "sal_n", "sal_soma", "sal_soma_real"]].sum()
    out = {}
    for col in g.columns:
        serie = [0] * n
        for comp, v in g[col].items():
            i = (comp // 100 - ano0) * 12 + comp % 100 - 1
            serie[i] = round(float(v), 2) if col.startswith("sal_soma") else int(v)
        out[col] = [v if i < publicado else None for i, v in enumerate(serie)]
    return out


def _perfil(df: pd.DataFrame, anos: list) -> dict:
    """Perfil dos admitidos por ano: idade, escolaridade e sexo × raça-cor (contagens líquidas de exclusões)."""
    adm = df[df["adm"] != 0]
    idade, escol, sexo_raca = {}, {}, {}
    for ano in anos:
        a = adm[adm["ano"] == ano]
        idade[ano] = [int(a.loc[a["idade"].between(lo, hi), "adm"].sum()) for _, lo, hi in FAIXAS_IDADE]
        escol[ano] = [int(a.loc[a["graudeinstrução"].isin(c), "adm"].sum()) for _, c in ESCOLARIDADE]
        sexo_raca[ano] = {s: [int(a.loc[(a["sexo"] == cs) & (a["raçacor"] == cr), "adm"].sum()) for _, cr in RACAS]
                          for s, cs in SEXOS}
        # totais por sexo com qualquer raça-cor (inclusive "não informada") e quantos ficaram sem raça-cor
        sexo_raca[ano]["sexo"] = [int(a.loc[a["sexo"] == cs, "adm"].sum()) for _, cs in SEXOS]
        sexo_raca[ano]["sem_raca"] = int(a.loc[a["sexo"].isin([1, 3]) & ~a["raçacor"].isin([c for _, c in RACAS]), "adm"].sum())
    return {"idade": idade, "escolaridade": escol, "sexo_raca": sexo_raca}


def agregar(df: pd.DataFrame, igpdi: pd.Series, nomes_municipios: dict | None = None) -> dict:
    """nomes_municipios = {código IBGE de 6 dígitos: (nome, UF)} (opcional). Com ele, `municipios` traz o mesmo bloco
    de cada município (e `lista_municipios` o catálogo para o filtro da tela)."""
    df, ultimo = preparar(df, igpdi)
    ano0 = config.CAGED_ANO_INICIAL
    anos = list(range(ano0, ultimo // 100 + 1))
    bloco = lambda d: {"mensal": _mensal(d, ano0, ultimo), **_perfil(d, anos)}   # noqa: E731
    ufs = {}
    for sigla, d in df.groupby("sigla"):
        nome = next(n for s, n in UFS.values() if s == sigla)
        ufs[sigla] = {"nome": nome, **bloco(d)}
    municipios, lista = {}, []
    if "município" in df.columns:
        for cod, d in df.dropna(subset=["município"]).groupby("município"):
            cod6 = str(int(cod)).zfill(6)
            if cod6.endswith("9999"):          # 999999 etc.: município ignorado no CAGED (fica só no total do estado)
                continue
            nome, uf = (nomes_municipios or {}).get(cod6, (f"Município {cod6}", d["sigla"].dropna().iloc[0] if d["sigla"].notna().any() else None))
            municipios[cod6] = {"nome": nome, "uf": uf, **bloco(d)}
            lista.append({"c": cod6, "n": nome, "u": uf})
        lista.sort(key=lambda m: (m["u"] or "", m["n"]))
    base = int(igpdi.index.max())
    return {"anos": anos, "primeiro_ano": ano0, "ultimo_ano": ultimo // 100, "ultimo_mes": ultimo % 100,
            "base_deflator": base, "brasil": bloco(df), "ufs": ufs, "municipios": municipios, "lista_municipios": lista}
