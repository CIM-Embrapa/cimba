"""Executa o pipeline.  Uso:
    python -m pipeline.run_all --demo          # dados fictícios, sem internet
    python -m pipeline.run_all                 # dados reais (baixa do IBGE)
    python -m pipeline.run_all --reaproveitar  # reaproveita downloads já feitos em data/raw/sidra/
"""
import argparse
from . import referencia, demo
from .extract import sidra as extrai_sidra
from .transform import sidra as trata_sidra
from .extract import malha_ufs
from .export import mercado_interno
from .validate import validar


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--demo", action="store_true", help="usa dados fictícios (sem internet)")
    ap.add_argument("--reaproveitar", action="store_true", help="não baixa de novo o que já está em data/raw/sidra")
    args = ap.parse_args(argv)

    print("1/4 Referências (polos)…")
    polos = referencia.preparar(demo=args.demo)

    print("2/4 Dados…")
    if args.demo:
        dados = demo.gerar(polos)
    else:
        cod, ano_final = extrai_sidra.descobrir()
        print(f"  produto SIDRA = {cod}; último ano = {ano_final}")
        dados = trata_sidra.para_paineis(extrai_sidra.baixar_tudo(cod, ano_final, args.reaproveitar))

    print("3/4 Validação…")
    validar(dados, polos)

    print("4/4 Gravando JSON…")
    mercado_interno.gerar(dados, polos, demo=args.demo)

    if not args.demo:
        try:
            malha_ufs.baixar()
        except Exception as e:
            print(f"[AVISO] não consegui baixar o contorno dos estados ({e}). Veja o LEIAME (seção 'Mapas').")


if __name__ == "__main__":
    main()
