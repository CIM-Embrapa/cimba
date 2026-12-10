"""Microdados do Novo CAGED (MTE/PDET), baixados direto do FTP público do Ministério do Trabalho.

ftp://ftp.mtps.gov.br/pdet/microdados/NOVO CAGED/AAAA/AAAAMM/ tem um .7z por mês e tipo de arquivo:
  CAGEDMOV  movimentações declaradas no prazo
  CAGEDFOR  movimentações declaradas fora do prazo (competênciamov pode ser de meses anteriores)
  CAGEDEXC  movimentações excluídas (entram com o sinal invertido no saldo)
Cada .7z (~50 MB; ~400 MB descompactado) é baixado para uma pasta temporária, lido em fluxo
(7-Zip -> stdout) e apagado; só ficam o cabeçalho e as linhas da subclasse CNAE do cultivo de banana.
O recorte de cada arquivo fica em data/caged/CAGEDxxxAAAAMM.csv.gz, versionado no repositório, então
cada atualização só baixa os arquivos que ainda não têm recorte (os arquivos publicados não mudam:
correções de meses anteriores chegam nos FOR/EXC dos meses seguintes).
Também aceita uma pasta local com a mesma estrutura AAAA/AAAAMM/ (opção --pasta do run_caged).
"""
import ftplib
import gzip
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
import pandas as pd
from .. import config

TIPOS = ("MOV", "FOR", "EXC")


def _sete_zip() -> str:
    for c in (shutil.which("7z"), shutil.which("7za"), r"C:\Program Files\7-Zip\7z.exe",
              r"C:\Program Files (x86)\7-Zip\7z.exe"):
        if c and Path(c).exists():
            return c
    raise RuntimeError("7-Zip não encontrado: instale o 7-Zip (https://www.7-zip.org; no Linux, p7zip-full).")


def _destino(nome: str) -> Path:
    """data/caged/CAGEDMOV202610.csv.gz para 'CAGEDMOV202610.7z'."""
    return config.CAGED_RECORTES / f"{Path(nome).stem}.csv.gz"


def _valido(nome: str) -> bool:
    stem = Path(nome).stem
    return (nome.endswith(".7z") and stem.startswith("CAGED") and stem[5:8] in TIPOS
            and stem[8:].isdigit() and int(stem[8:12]) >= config.CAGED_ANO_INICIAL)


def _recortar(arq: Path, destino: Path, sete: str) -> int:
    """Descompacta em fluxo e grava (gzip) só o cabeçalho e as linhas da subclasse escolhida."""
    alvo = str(config.CAGED_SUBCLASSE).encode()
    proc = subprocess.Popen([sete, "e", "-so", str(arq)], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    destino.parent.mkdir(parents=True, exist_ok=True)
    tmp = destino.with_name(destino.name + ".parcial")
    n = 0
    with open(tmp, "wb") as bruto, gzip.GzipFile(fileobj=bruto, mode="wb", mtime=0, filename="") as saida:
        cab = proc.stdout.readline()
        saida.write(cab)
        col = cab.decode("utf-8", "replace").strip().split(";").index("subclasse")
        for linha in proc.stdout:
            if alvo in linha and linha.split(b";")[col] == alvo:
                saida.write(linha)
                n += 1
    if proc.wait() != 0:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"7-Zip falhou ao ler {arq}")
    tmp.replace(destino)
    return n


# --- FTP ----------------------------------------------------------------------------------------

def _conectar() -> ftplib.FTP:
    ftp = ftplib.FTP(config.CAGED_FTP_HOST, timeout=180, encoding="latin-1")
    ftp.login()
    ftp.set_pasv(True)
    return ftp


def _tentar(funcao, *args, tentativas: int = 4):
    """O FTP do governo às vezes derruba a conexão: reconecta e tenta de novo."""
    for i in range(1, tentativas + 1):
        try:
            with _conectar() as ftp:
                return funcao(ftp, *args)
        except (ftplib.all_errors) as e:
            if i == tentativas:
                raise RuntimeError(f"FTP do PDET indisponível ({config.CAGED_FTP_HOST}): {e}") from e
            espera = 30 * i
            print(f"  FTP falhou ({e}); nova tentativa em {espera}s…", flush=True)
            time.sleep(espera)


def _nomes(ftp: ftplib.FTP, caminho: str) -> list[str]:
    try:
        return sorted(Path(n).name for n in ftp.nlst(caminho))
    except ftplib.error_perm:          # pasta vazia ou inexistente
        return []


def listar_ftp() -> list[str]:
    """Caminhos remotos de todos os CAGEDMOV/FOR/EXC .7z do Novo CAGED."""
    def _listar(ftp):
        base = config.CAGED_FTP_DIR
        arquivos = []
        for ano in _nomes(ftp, base):
            if not (ano.isdigit() and int(ano) >= config.CAGED_ANO_INICIAL):
                continue
            for mes in _nomes(ftp, f"{base}/{ano}"):
                if mes.isdigit():
                    arquivos += [f"{base}/{ano}/{mes}/{n}" for n in _nomes(ftp, f"{base}/{ano}/{mes}") if _valido(n)]
        return arquivos
    return _tentar(_listar)


def _baixar(remoto: str, local: Path):
    def _get(ftp):
        with open(local, "wb") as f:
            ftp.retrbinary(f"RETR {remoto}", f.write, blocksize=1 << 20)
    _tentar(_get)


def pendentes_ftp() -> list[str]:
    """Arquivos do FTP que ainda não têm recorte em data/caged/."""
    return [r for r in listar_ftp() if not _destino(r).exists()]


def recortar_ftp(remotos: list[str]) -> int:
    """Baixa cada arquivo para uma pasta temporária, recorta e apaga o .7z. Devolve quantos processou."""
    sete = _sete_zip()
    with tempfile.TemporaryDirectory(prefix="caged-") as tmp:
        for i, remoto in enumerate(remotos, 1):
            local = Path(tmp) / Path(remoto).name
            t0 = time.time()
            _baixar(remoto, local)
            mb = local.stat().st_size / 1e6
            n = _recortar(local, _destino(remoto), sete)
            local.unlink()
            print(f"  [{i}/{len(remotos)}] {local.stem}: {mb:.0f} MB, {n} linhas ({time.time() - t0:.0f}s)", flush=True)
    return len(remotos)


# --- pasta local (opcional) ---------------------------------------------------------------------

def recortar_pasta(pasta: Path) -> int:
    """Mesmo recorte, a partir de uma pasta local 'NOVO CAGED' com AAAA/AAAAMM/*.7z."""
    if not pasta.exists():
        raise FileNotFoundError(f"Pasta dos microdados do Novo CAGED não encontrada: {pasta}")
    arquivos = sorted(p for p in pasta.glob("20[0-9][0-9]/[0-9]*/CAGED*.7z") if _valido(p.name))
    if not arquivos:
        raise FileNotFoundError(f"Nenhum CAGEDMOV/FOR/EXC .7z em {pasta}/AAAA/AAAAMM/")
    novos = [a for a in arquivos if not _destino(a.name).exists()]
    print(f"  {len(arquivos)} arquivos na pasta; {len(novos)} ainda não recortados")
    sete = _sete_zip() if novos else None
    for i, arq in enumerate(novos, 1):
        n = _recortar(arq, _destino(arq.name), sete)
        print(f"  [{i}/{len(novos)}] {arq.stem}: {n} linhas", flush=True)
    return len(novos)


# --- leitura ------------------------------------------------------------------------------------

def ler(pasta: Path | None = None) -> pd.DataFrame:
    """Junta os recortes numa tabela só, com a coluna 'sinal' (+1; −1 nas exclusões)."""
    pasta = pasta or config.CAGED_RECORTES
    partes = []
    for arq in sorted(pasta.glob("CAGED*.csv.gz")):
        tipo = arq.name[5:8]
        df = pd.read_csv(arq, sep=";", dtype=str, encoding="utf-8")
        if df.empty:
            continue
        df["arquivo"] = tipo
        df["sinal"] = -1 if tipo == "EXC" else 1
        partes.append(df)
    if not partes:
        raise FileNotFoundError(f"Nenhum recorte do CAGED em {pasta}: rode python -m pipeline.run_caged")
    df = pd.concat(partes, ignore_index=True)
    for c in ("saldomovimentação", "graudeinstrução", "idade", "raçacor", "sexo", "uf",
              "indtrabintermitente", "competênciamov", "município"):
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["salário"] = pd.to_numeric(df["salário"].str.replace(",", ".", regex=False), errors="coerce")
    return df
