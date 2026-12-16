"""Pipeline da tela Cotação (fonte CEPEA).  Uso:
    1. Baixe a planilha de preços médios da banana no site do HF Brasil/Cepea.
    2. Salve-a em data/raw/cepea/ (pode haver várias, de períodos diferentes).
    3. python -m pipeline.run_cepea                  # busca o IGP-DI e gera o JSON
       python -m pipeline.run_cepea --reaproveitar   # usa o IGP-DI já salvo
"""
import argparse
from . import config
from .extract import bcb
from .transform import cepea as trata
from .export import cotacao


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--reaproveitar", action="store_true", help="reaproveita o IGP-DI salvo em data/raw")
    args = ap.parse_args(argv)

    planilhas = sorted(p for p in (config.RAW / "cepea").glob("*.xlsx") if not p.name.startswith("~$"))
    if not planilhas:
        raise SystemExit(f"Nenhuma planilha em {config.RAW / 'cepea'}.")
    print(f"1/3 Lendo {len(planilhas)} planilha(s) do CEPEA…")
    df, fora = trata.ler(planilhas)
    print(f"  {len(df)} cotações de {df['data'].min():%d/%m/%Y} a {df['data'].max():%d/%m/%Y}")
    print(f"  fora: {fora['unidade']} por unidade sem conversão ou fora do padrão da série, {fora['poucas_cotacoes']} em recortes com "
          f"menos de {trata.MINIMO_COTACOES} cotações")
    print("2/3 IGP-DI…")
    indice = bcb.igpdi(args.reaproveitar, longo=True)
    print("3/3 Gravando JSON…")
    todas, _ = trata.ler(planilhas, minimo=1)      # a Pacovã do gráfico por tipologia aceita cotações isoladas
    cotacao.gerar(df, indice, todas[(todas["variedade"] == "pacova") & (todas["nivel"] == "produtor")])


if __name__ == "__main__":
    main()
