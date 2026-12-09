"""Pipeline do Comex Stat (telas Mercado Externo · Exportações e Importações Brasileiras).  Uso:
    python -m pipeline.run_comex                 # consulta a API e gera os JSON
    python -m pipeline.run_comex --so-se-novo    # só roda se o Comex Stat publicou um mês novo
    python -m pipeline.run_comex --reaproveitar  # usa as respostas já salvas em data/raw/comex/
"""
import argparse
from . import config
from .extract import comex as extrai
from .transform import comex as trata
from .export import comercio_brasil, manifest
from .validate import validar_comex


def fonte_publicada() -> str | None:
    """Data da carga do Comex Stat usada na última publicação REAL (do manifest), ou None."""
    for d in manifest.ler().get("datasets", []):
        if d.get("id") == "me-exportacoes" and not d.get("demo"):
            return d.get("fonte_atualizada_em")
    return None


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--so-se-novo", action="store_true", help="só continua se o Comex Stat tiver carga nova")
    ap.add_argument("--reaproveitar", action="store_true", help="reaproveita as respostas em data/raw/comex")
    args = ap.parse_args(argv)

    print("1/4 Verificando o Comex Stat…")
    atualizacao = extrai.ultima_atualizacao()
    print(f"  última carga: {atualizacao.get('updated')} (dados até {atualizacao.get('monthNumber')}/{atualizacao.get('year')})")
    if args.so_se_novo and atualizacao.get("updated") == fonte_publicada():
        print("Nada novo: o Comex Stat não publicou dados desde a última atualização. Encerrando.")
        return False

    print("2/4 Exportações e importações…")
    ano_final = int(atualizacao["year"])
    dados = {f: trata.classificar(extrai.baixar(f, ano_final, args.reaproveitar)) for f in config.COMEX_FLUXOS}

    print("3/4 Validação…")
    validar_comex(dados, atualizacao)

    print("4/4 Gravando JSON…")
    comercio_brasil.gerar(dados, atualizacao)
    return True


if __name__ == "__main__":
    main()
