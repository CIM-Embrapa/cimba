"""Leitura da planilha de referências (abas Polos e Conversões) e completude dos códigos IBGE."""
import re
import unicodedata
import pandas as pd
import requests
from . import config

URL_MUNICIPIOS = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"


def normalizar(txt) -> str:
    """minúsculas, sem acento e sem pontuação — para comparar nomes de município."""
    txt = unicodedata.normalize("NFKD", str(txt)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", txt.lower())


def slugify(txt) -> str:
    txt = unicodedata.normalize("NFKD", str(txt)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", txt).strip("-")


def _cod(v):
    if v is None or (isinstance(v, float) and pd.isna(v)) or str(v).strip() in ("", "nan", "<NA>", "None"):
        return None
    return str(int(float(v))).zfill(7)


def _limpar_polos(df: pd.DataFrame) -> pd.DataFrame:
    for c in ["polo", "uf", "municipio"]:
        df[c] = df[c].astype("string").str.strip()
    df = df.dropna(subset=["polo", "municipio"]).copy()
    df["polo"] = df["polo"].replace(config.RENOMEAR_POLOS)
    df["slug"] = df["polo"].map(slugify)
    df["cod_municipio"] = df["cod_municipio"].map(_cod)
    return df[["polo", "slug", "uf", "municipio", "cod_municipio"]].reset_index(drop=True)


def codigo_ibge_valido(cod) -> bool:
    """Confere o dígito verificador do código de município do IBGE (7 dígitos)."""
    cod = str(cod)
    if not (cod.isdigit() and len(cod) == 7):
        return False
    soma = 0
    for d, peso in zip(cod[:6], (1, 2, 1, 2, 1, 2)):
        soma += sum(int(x) for x in str(int(d) * peso))
    return int(cod[6]) == (10 - soma % 10) % 10


def importar_planilha(planilha=None):
    """Lê o Polos.xlsx (uma aba por polo) e grava data/referencia/polos.csv.
    Linhas marcadas como 'Distante' na observação são excluídas (critério da aba Critérios)
    e listadas em polos_excluidos.csv. Rode de novo sempre que alterar a planilha."""
    planilha = planilha or config.PLANILHA
    if not planilha.exists():
        raise FileNotFoundError(
            f"Planilha não encontrada em {planilha}. Copie 'Polos.xlsx' para a pasta data/referencia/ "
            "(ela não vai para o GitHub)."
        )
    xl = pd.ExcelFile(planilha)
    partes = []
    for aba in xl.sheet_names:
        df = xl.parse(aba, dtype=object)
        df.columns = [str(c).strip() for c in df.columns]
        if not {"Nome polo", "UF", "Município", "Código IBGE Município"} <= set(df.columns):
            continue                                   # abas "Polos" (links) e "Critérios" não entram
        obs = [c for c in df.columns if c.startswith("Observação")]
        df["observacao"] = df[obs].astype("string").fillna("").agg(" | ".join, axis=1).str.strip(" |") if obs else ""
        partes.append(df.rename(columns={"Nome polo": "polo", "UF": "uf", "Município": "municipio",
                                         "Código IBGE Município": "cod_municipio"}))
    if not partes:
        raise ValueError("Nenhuma aba com as colunas 'Nome polo', 'UF', 'Município' e 'Código IBGE Município'.")
    bruto = pd.concat(partes, ignore_index=True)
    bruto = bruto.dropna(subset=["polo", "municipio"])
    excluir = bruto["observacao"].str.casefold().str.contains("|".join(config.EXCLUIR_OBSERVACOES), na=False)
    polos = _limpar_polos(bruto.loc[~excluir, ["polo", "uf", "municipio", "cod_municipio"]].copy())
    excluidos = _limpar_polos(bruto.loc[excluir, ["polo", "uf", "municipio", "cod_municipio"]].copy())

    # conferências (avisos; nada é descartado por causa delas)
    invalidos = polos[polos["cod_municipio"].notna() & ~polos["cod_municipio"].map(
        lambda c: codigo_ibge_valido(c) if c else False)]
    if len(invalidos):
        print(f"[AVISO] {len(invalidos)} código(s) IBGE com dígito verificador inválido: "
              + ", ".join(f"{r.municipio}/{r.uf} ({r.cod_municipio})" for r in invalidos.itertuples()))
    dup = polos[polos.duplicated("cod_municipio", keep=False) & polos["cod_municipio"].notna()]
    if len(dup):
        print("[AVISO] município em mais de um polo: " + ", ".join(sorted(set(dup["municipio"]))))
    sem_cod = int(polos["cod_municipio"].isna().sum())
    if sem_cod:
        print(f"[AVISO] {sem_cod} município(s) sem código IBGE (serão completados na execução com dados reais)")

    config.REF.mkdir(parents=True, exist_ok=True)
    polos.to_csv(config.REF / "polos.csv", index=False)
    excl_arq = config.REF / "polos_excluidos.csv"
    if len(excluidos):
        excluidos.to_csv(excl_arq, index=False)
    elif excl_arq.exists():
        excl_arq.unlink()
    print(f"polos.csv gravado: {len(polos)} municípios em {polos['polo'].nunique()} polos; "
          f"{len(excluidos)} excluído(s) como 'Distante'" + (f" ({excl_arq.name})" if len(excluidos) else ""))
    return polos


def carregar_polos(arquivo=None) -> pd.DataFrame:
    arquivo = arquivo or (config.REF / "polos.csv")
    if not arquivo.exists():
        raise FileNotFoundError(
            f"{arquivo} não existe. Copie a planilha para data/referencia/ e rode: python -m pipeline.importar_planilha"
        )
    df = pd.read_csv(arquivo, dtype=str, keep_default_na=False, na_values=[""])
    return _limpar_polos(df)


def baixar_municipios_ibge(cache=None) -> pd.DataFrame:
    """Tabela oficial de municípios (código, nome, UF). Guarda cópia local para reuso."""
    cache = cache or (config.REF / "ibge_municipios.csv")
    if cache.exists():
        return pd.read_csv(cache, dtype={"cod_municipio": str})
    r = requests.get(URL_MUNICIPIOS, timeout=120)
    r.raise_for_status()
    linhas = []
    for m in r.json():
        micro = m.get("microrregiao") or {}
        uf = ((micro.get("mesorregiao") or {}).get("UF")
              or ((m.get("regiao-imediata") or {}).get("regiao-intermediaria") or {}).get("UF") or {})
        linhas.append({"cod_municipio": str(m["id"]), "nome": m["nome"], "uf": uf.get("sigla")})
    out = pd.DataFrame(linhas)
    cache.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(cache, index=False)
    return out


def completar_codigos(polos: pd.DataFrame, municipios_ibge: pd.DataFrame):
    """Preenche cod_municipio vazio cruzando nome + UF. Devolve (polos, pendencias)."""
    ref = municipios_ibge.copy()
    ref["chave"] = ref["nome"].map(normalizar) + "|" + ref["uf"].astype(str)
    mapa = dict(zip(ref["chave"], ref["cod_municipio"]))
    polos = polos.copy()
    chave = polos["municipio"].map(normalizar) + "|" + polos["uf"].astype(str)
    vazio = polos["cod_municipio"].isna()
    polos.loc[vazio, "cod_municipio"] = chave[vazio].map(mapa)
    pendencias = polos[polos["cod_municipio"].isna()]
    return polos, pendencias


def preparar(demo: bool = False) -> pd.DataFrame:
    polos = carregar_polos()
    if demo:  # sem internet: códigos fictícios só para os vazios
        vazios = polos["cod_municipio"].isna()
        polos.loc[vazios, "cod_municipio"] = [f"9{i:06d}" for i in range(vazios.sum())]
    else:
        pend = polos.iloc[0:0]
        if polos["cod_municipio"].isna().any():
            polos, pend = completar_codigos(polos, baixar_municipios_ibge())
            polos.to_csv(config.REF / "polos.csv", index=False)      # guarda os códigos encontrados
        pend_arq = config.REF / "polos_pendencias.csv"
        if len(pend):
            pend.to_csv(pend_arq, index=False)
            print(f"[AVISO] {len(pend)} município(s) sem código IBGE — preencha à mão em data/referencia/polos.csv "
                  "(lista em polos_pendencias.csv)")
        elif pend_arq.exists():
            pend_arq.unlink()
        polos = polos.dropna(subset=["cod_municipio"])
    faltam = [p for p in config.POLOS_ESPERADOS if p not in set(polos["polo"])]
    if faltam:
        print(f"[AVISO] Polos do protótipo sem municípios em polos.csv: {', '.join(faltam)}")
    return polos


URL_PAISES = "https://servicodados.ibge.gov.br/api/v1/localidades/paises"
# Nomes do IBGE longos demais para gráficos -> forma curta (como no protótipo)
NOMES_CURTOS = {840: "EUA", 643: "Rússia", 826: "Reino Unido", 410: "Coreia do Sul", 408: "Coreia do Norte",
                784: "Emirados Árabes", 158: "Taiwan", 344: "Hong Kong", 446: "Macau", 834: "Tanzânia",
                180: "RD Congo", 178: "Congo", 862: "Venezuela", 68: "Bolívia", 364: "Irã", 760: "Síria",
                704: "Vietnã", 418: "Laos", 498: "Moldávia", 583: "Micronésia"}


def nomes_paises(cache=None) -> dict:
    """{código M49 (int): nome em português}. Usa a lista oficial do IBGE (cache em data/referencia)."""
    cache = cache or (config.REF / "paises_pt.csv")
    if cache.exists():
        df = pd.read_csv(cache)
    else:
        r = requests.get(URL_PAISES, timeout=120)
        r.raise_for_status()
        df = pd.DataFrame([{"m49": p["id"]["M49"], "nome": p["nome"]} for p in r.json()])
        cache.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(cache, index=False)
    nomes = dict(zip(df["m49"].astype(int), df["nome"]))
    nomes.update(NOMES_CURTOS)
    return nomes
