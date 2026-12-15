"""Pipeline do Novo CAGED (tela Mercado de Trabalho).  Uso:
    python -m pipeline.run_caged                  # baixa do FTP do PDET só o que falta e refaz o JSON
    python -m pipeline.run_caged --so-se-novo     # idem, mas encerra sem refazer nada se não houver mês novo
    python -m pipeline.run_caged --reaproveitar   # não acessa o FTP nem o BCB: usa data/caged/ e o cache do IGP-DI
    python -m pipeline.run_caged --pasta "D:/CAGED/NOVO CAGED"   # recorta de uma cópia local (AAAA/AAAAMM/*.7z)

Os recortes (só a CNAE 0133-4/02) ficam em data/caged/ e são versionados; cada execução baixa só os
arquivos novos (~50 MB por mês). Precisa do 7-Zip instalado (no Linux, p7zip-full).
"""
import argparse
from pathlib import Path
from . import referencia
from .extract import caged as extrai, bcb
from .transform import caged as trata
from .export import mercado_trabalho
from .validate import validar_caged


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--pasta", type=Path, help="pasta local 'NOVO CAGED' com AAAA/AAAAMM/*.7z (em vez do FTP)")
    ap.add_argument("--so-se-novo", action="store_true", help="só refaz o JSON se houver arquivo novo no FTP")
    ap.add_argument("--reaproveitar", action="store_true", help="não baixa nada; usa data/caged/ e o cache do IGP-DI")
    args = ap.parse_args(argv)

    print("1/4 Recortando os microdados (CNAE 0133-4/02)…")
    if args.reaproveitar:
        novos = 0
    elif args.pasta:
        novos = extrai.recortar_pasta(args.pasta)
    else:
        pendentes = extrai.pendentes_ftp()
        print(f"  {len(pendentes)} arquivo(s) novo(s) no FTP do PDET")
        novos = extrai.recortar_ftp(pendentes)
    if args.so_se_novo and not novos:
        print("Nada novo: o PDET não publicou microdados desde a última atualização. Encerrando.")
        return False
    df = extrai.ler()
    print(f"  {len(df)} movimentações")

    print("2/4 IGP-DI e agregados…")
    nomes = None
    if "município" in df.columns:
        try:
            ibge = referencia.baixar_municipios_ibge()
            nomes = {str(r.cod_municipio)[:6]: (r.nome, r.uf) for r in ibge.itertuples()}
        except Exception as e:
            print(f"[AVISO] sem a lista de municípios do IBGE ({e}): os nomes dos municípios ficam como código.")
    dados = trata.agregar(df, bcb.igpdi(args.reaproveitar), nomes)

    print("3/4 Validação…")
    validar_caged(dados)

    print("4/4 Gravando JSON…")
    for arq in mercado_trabalho.gerar(dados):
        print(f"  {arq}")
    return True


if __name__ == "__main__":
    main()
