"""Custos de produção da banana (Conab), para a tela Cotação.  Uso:
    1. Baixe a "Série histórica - custos - banana" no portal da Conab.
    2. Salve-a em data/raw/conab/ (só a versão mais recente).
    3. python -m pipeline.run_conab
"""
from . import config
from .export import custos
from .transform import conab


def main():
    planilhas = sorted(p for p in (config.RAW / "conab").glob("*.xlsx") if not p.name.startswith("~$"))
    if len(planilhas) != 1:
        raise SystemExit(f"Deixe exatamente uma planilha em {config.RAW / 'conab'} (há {len(planilhas)}).")
    locais, avisos = conab.ler(planilhas[0])
    for aviso in avisos:
        print(f"  aviso: {aviso}")
    custos.gerar(locais)
    print(f"{len(locais)} locais, {sum(len(l['anos']) for l in locais)} safras gravadas.")


if __name__ == "__main__":
    main()
