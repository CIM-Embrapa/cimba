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


def carregar_polos(planilha=None) -> pd.DataFrame:
    planilha = planilha or config.PLANILHA
    if not planilha.exists():
        raise FileNotFoundError(
            f"Planilha não encontrada em {planilha}. Copie 'Referencias_Observatorio_da_Banana_v3.xlsx' "
            "para a pasta data/referencia/."
        )
    df = pd.read_excel(planilha, sheet_name="Polos", dtype=object)
    df = df.rename(columns={
        "Nome polo": "polo", "UF": "uf", "Município": "municipio", "Código IBGE Município": "cod_municipio",
    })[["polo", "uf", "municipio", "cod_municipio"]]
    for c in ["polo", "uf", "municipio"]:
        df[c] = df[c].astype("string").str.strip()
    df = df.dropna(subset=["polo", "municipio"]).copy()
    df["polo"] = df["polo"].replace(config.RENOMEAR_POLOS)
    df["slug"] = df["polo"].map(slugify)

    def _cod(v):
        if v is None or (isinstance(v, float) and pd.isna(v)) or str(v).strip() in ("", "nan", "<NA>"):
            return None
        return str(int(float(v))).zfill(7)

    df["cod_municipio"] = df["cod_municipio"].map(_cod)
    return df.reset_index(drop=True)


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
        polos, pend = completar_codigos(polos, baixar_municipios_ibge())
        config.REF.mkdir(parents=True, exist_ok=True)
        if len(pend):
            pend.to_csv(config.REF / "polos_pendencias.csv", index=False)
            print(f"[AVISO] {len(pend)} município(s) sem código IBGE — veja data/referencia/polos_pendencias.csv")
        polos = polos.dropna(subset=["cod_municipio"])
        polos.to_csv(config.REF / "polos.csv", index=False)
        pd.read_excel(config.PLANILHA, sheet_name="Conversões").to_csv(config.REF / "conversoes.csv", index=False)
    faltam = [p for p in config.POLOS_ESPERADOS if p not in set(polos["polo"])]
    if faltam:
        print(f"[AVISO] Polos do protótipo sem municípios na planilha: {', '.join(faltam)}")
    return polos
