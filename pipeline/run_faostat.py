"""Pipeline do FAOSTAT (tela Mercado Externo · Mundo).  Uso:
    python -m pipeline.run_faostat                 # baixa os arquivos bulk e gera o JSON
    python -m pipeline.run_faostat --so-se-novo    # só roda se o FAOSTAT publicou arquivo novo
    python -m pipeline.run_faostat --reaproveitar  # usa downloads/recortes já feitos em data/raw/faostat/
"""
import argparse
from . import config, referencia
from .extract import faostat as extrai
from .transform import faostat as trata
from .export import mercado_externo, manifest
from .validate import validar_faostat


def fonte_publicada() -> dict:
    """Data dos arquivos bulk usados na última publicação REAL (do manifest), ou {}."""
    for d in manifest.ler().get("datasets", []):
        if d.get("id") == "me-mundo" and not d.get("demo"):
            return d.get("fonte_atualizada_em") or {}
    return {}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--so-se-novo", action="store_true", help="só continua se algum arquivo bulk mudou")
    ap.add_argument("--reaproveitar", action="store_true", help="reaproveita downloads em data/raw/faostat")
    args = ap.parse_args(argv)

    print("1/4 Verificando o FAOSTAT…")
    no_servidor = {c: extrai.ultima_atualizacao(arq) for c, (arq, _) in config.FAOSTAT.items()}
    print(f"  arquivos no servidor: {no_servidor}")
    if args.so_se_novo and no_servidor == fonte_publicada():
        print("Nada novo: os arquivos do FAOSTAT são os mesmos já publicados. Encerrando sem baixar.")
        return False

    print("2/4 Dados (produção e comércio)…")
    nomes = referencia.nomes_paises()
    prod = trata.nomear(trata.largo(extrai.baixar("producao", args.reaproveitar)), nomes)
    com = trata.nomear(trata.largo(extrai.baixar("comercio", args.reaproveitar)), nomes)

    print("3/4 Validação…")
    validar_faostat(prod, com)

    print("4/4 Gravando JSON…")
    mercado_externo.gerar(prod, com, no_servidor)
    return True


if __name__ == "__main__":
    main()
