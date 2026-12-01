"""Configurações centrais do pipeline do CIMBA."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
REF = ROOT / "data" / "referencia"
OUT = ROOT / "docs" / "data"          # pasta publicada pelo GitHub Pages

PLANILHA = REF / "Polos.xlsx"          # uma aba por polo; fica só no seu computador

# --- SIDRA / PAM (IBGE) ---------------------------------------------------
SIDRA_TABELA = "1613"
SIDRA_CLASSIFICACAO = "82"            # "Produto das lavouras permanentes" (confira no seletor da tabela)
SIDRA_PRODUTO = "Banana (cacho)"
# código da variável no SIDRA -> nome interno (confira os códigos no seletor da tabela)
SIDRA_VARIAVEIS = {
    "2313": "area_destinada",   # Área destinada à colheita (ha)
    "216": "area_colhida",      # Área colhida (ha)
    "214": "quantidade",        # Quantidade produzida (t)
    "215": "vbp",               # Valor da produção (mil R$, nominal)
}
ANO_INICIO = 1974
ANOS_POR_PEDIDO = 10            # evita estourar o limite de ~100 mil valores da API

# --- Derivadas -------------------------------------------------------------
JANELA_INDICE = 15              # índice base 100: base = último ano − 15

# --- Polos -----------------------------------------------------------------
# Linhas cuja observação contém estes termos são excluídas (critério "Distante" da aba Critérios)
EXCLUIR_OBSERVACOES = ("distante",)
# A planilha ainda usa nomes antigos; aqui eles são mapeados para os nomes do protótipo.
RENOMEAR_POLOS = {
    "Transamazônica": "Sudoeste Paraense",
    "Norte de Minas": "Norte de Minas Gerais",
}
# Polos que existem no protótipo (para avisar se faltar algum na planilha)
POLOS_ESPERADOS = [
    "Baixo Sul Baiano", "Bom Jesus da Lapa", "Centro Goiano", "Delfinópolis", "Linhares",
    "Norte de Minas Gerais", "Norte de Santa Catarina", "Sudoeste Paraense",
    "Vale do Ribeira", "Vale do São Francisco",
]
