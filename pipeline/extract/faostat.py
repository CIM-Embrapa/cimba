"""Download do FAOSTAT (produção QCL e comércio TCL) pelos arquivos "bulk" públicos.

A API do FAOSTAT exige token; os arquivos bulk não. Eles são grandes (o de comércio tem
~270 MB zipado e ~2,4 GB descompactado), então:
  - o zip é baixado uma vez para data/raw/faostat/ (ignorado pelo git);
  - o CSV é lido DE DENTRO do zip, em pedaços, guardando só as linhas da banana;
  - o recorte da banana (poucos MB) fica salvo em CSV para reuso (--reaproveitar).
"""
import io
import time
import zipfile
import pandas as pd
import requests
from .. import config

BASE = "https://bulks-faostat.fao.org/production/"
HEADERS = {"User-Agent": "CIMBA/0.1 (Embrapa Mandioca e Fruticultura)"}
COLUNAS = ["Area Code", "Area Code (M49)", "Area", "Item Code", "Element Code", "Year", "Value", "Flag"]


def _baixar_zip(nome: str, tentativas: int = 3):
    destino = config.RAW / "faostat" / nome
    destino.parent.mkdir(parents=True, exist_ok=True)
    for i in range(tentativas):
        try:
            with requests.get(BASE + nome, headers=HEADERS, timeout=600, stream=True) as r:
                r.raise_for_status()
                tmp = destino.with_suffix(".parcial")
                with open(tmp, "wb") as f:
                    for bloco in r.iter_content(chunk_size=1 << 20):
                        f.write(bloco)
                tmp.replace(destino)
            return destino
        except requests.RequestException:
            if i == tentativas - 1:
                raise
            time.sleep(10 * (i + 1))


def ultima_atualizacao(nome: str) -> str:
    """Data (cabeçalho Last-Modified) do arquivo bulk no servidor — consulta leve, sem baixar."""
    r = requests.head(BASE + nome, headers=HEADERS, timeout=60, allow_redirects=True)
    r.raise_for_status()
    return r.headers.get("Last-Modified", "")


def _recortar(zip_path, item: int, elementos: dict) -> pd.DataFrame:
    """Lê o CSV de dentro do zip em pedaços e devolve só o item/elementos pedidos."""
    pedacos = []
    with zipfile.ZipFile(zip_path) as z:
        membro = next(n for n in z.namelist() if n.endswith("(Normalized).csv"))
        with z.open(membro) as bruto:
            texto = io.TextIOWrapper(bruto, encoding="utf-8", errors="replace")
            for df in pd.read_csv(texto, usecols=COLUNAS, dtype=str, chunksize=500_000):
                df = df[(df["Item Code"] == str(item)) & df["Element Code"].isin(elementos)]
                if len(df):
                    pedacos.append(df)
    df = pd.concat(pedacos, ignore_index=True)
    return pd.DataFrame({
        "cod_fao": df["Area Code"].astype(int),
        "m49": df["Area Code (M49)"].str.lstrip("'"),
        "area": df["Area"],
        "ano": df["Year"].astype(int),
        "variavel": df["Element Code"].map(elementos),
        "valor": pd.to_numeric(df["Value"], errors="coerce"),
    })


def baixar(conjunto: str, reaproveitar: bool = False) -> pd.DataFrame:
    """conjunto = 'producao' ou 'comercio'. Devolve tabela longa: cod_fao, m49, area, ano, variavel, valor."""
    nome_zip, elementos = config.FAOSTAT[conjunto]
    recorte = config.RAW / "faostat" / f"banana_{conjunto}.csv"
    if reaproveitar and recorte.exists():
        return pd.read_csv(recorte, dtype={"m49": str})
    zip_path = config.RAW / "faostat" / nome_zip
    if not (reaproveitar and zip_path.exists()):
        print(f"  baixando {nome_zip}…", flush=True)
        _baixar_zip(nome_zip)
    print(f"  recortando banana de {nome_zip}…", flush=True)
    df = _recortar(zip_path, config.FAOSTAT_ITEM, elementos)
    df.to_csv(recorte, index=False)
    return df
