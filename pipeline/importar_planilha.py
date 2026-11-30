"""Converte a planilha .xlsx em CSV:  python -m pipeline.importar_planilha  [caminho/da/planilha.xlsx]"""
import sys
from pathlib import Path
from . import referencia

if __name__ == "__main__":
    referencia.importar_planilha(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
