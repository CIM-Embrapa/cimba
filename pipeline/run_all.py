"""Executa o pipeline.  Uso:
    python -m pipeline.run_all                 # dados reais (baixa do IBGE)
    python -m pipeline.run_all --reaproveitar  # reaproveita downloads já feitos em data/raw/sidra/
    python -m pipeline.run_all --so-se-novo    # só baixa se o IBGE publicou um ano que o site ainda não tem
"""
import argparse
import json
from . import config, referencia
from .extract import sidra as extrai_sidra
from .transform import sidra as trata_sidra
from .extract import malha_ufs, bcb
from .export import mercado_interno
from .validate import validar


def ultimo_ano_publicado(manifest=None):
    """Último ano de dados REAIS já publicado no site (lido de docs/data/manifest.json).
    Devolve None se não houver manifest."""
    manifest = manifest or config.OUT / "manifest.json"
    if not manifest.exists():
        return None
    m = json.loads(manifest.read_text(encoding="utf-8"))
    anos = [d.get("ultimo_ano") for d in m.get("datasets", [])
            if d.get("id") == "mi-brasil"]
    return anos[0] if anos else None


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--reaproveitar", action="store_true", help="não baixa de novo o que já está em data/raw/sidra")
    ap.add_argument("--so-se-novo", action="store_true",
                    help="consulta o último ano no SIDRA e só continua se for mais novo que o publicado")
    args = ap.parse_args(argv)

    cod, ano_final = extrai_sidra.descobrir()          # 1 consulta leve à API
    print(f"  produto SIDRA = {cod}; último ano no IBGE = {ano_final}")
    if args.so_se_novo:
        publicado = ultimo_ano_publicado()
        if publicado is not None and ano_final <= publicado:
            print(f"Nada novo: o site já tem {publicado}. Encerrando sem baixar.")
            return False

    print("1/4 Referências (polos)…")
    polos = referencia.preparar()

    print("2/4 Dados…")
    dados = trata_sidra.para_paineis(extrai_sidra.baixar_tudo(cod, ano_final, args.reaproveitar))

    print("3/4 Validação…")
    validar(dados, polos)

    print("4/4 Gravando JSON…")
    deflator = None
    try:
        deflator = bcb.igpdi_anual(args.reaproveitar)       # só para o índice base 100 do VBP
    except Exception as e:
        print(f"[AVISO] sem IGP-DI ({e}): o índice base 100 usará o VBP nominal.")
    mercado_interno.gerar(dados, polos, deflator=deflator)

    try:
        malha_ufs.baixar()
    except Exception as e:
        print(f"[AVISO] não consegui baixar o contorno dos estados ({e}). Veja o LEIAME (seção 'Mapas').")
    return True


if __name__ == "__main__":
    main()
