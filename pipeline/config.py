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
# O SITE publica a série a partir deste ano (a PAM só tem quantidade comparável desde 2001; ver abaixo).
ANO_INICIO_SITE = 2001
# Anos anteriores a estes NÃO são comparáveis e viram "ausente" (ver planilha de referências):
#  - quantidade: até 2000 a PAM media banana em MIL CACHOS (a API rotula como toneladas);
#    em toneladas só a partir de 2001 (o salto de ~0,57 mi para ~6,2 mi em 2001 é a troca de unidade).
#  - vbp: antes de 1994 os valores estão em Cruzeiros/Cruzeiros Reais.
ANO_INICIO_VARIAVEL = {"quantidade": 2001, "vbp": 1994}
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
    "Alto do Rodrigues",
    "Baixo Sul Baiano", "Bom Jesus da Lapa", 
    "Centro Goiano", 
    "Delfinópolis",
    "Jacinto Machado",
    "Limoeiro do Norte", "Linhares", "Missão Velha", 
    "Norte de Minas Gerais", "Norte de Santa Catarina",
    "Sudoeste Paraense", 
    "Vale do Ribeira", "Vale do São Francisco", "Vicência",
]

# --- FAOSTAT (mercado externo · mundo) ---------------------------------------
FAOSTAT_ITEM = 486                     # "Bananas" (CPC 01312); plátanos (489) ficam de fora
# conjunto -> (arquivo bulk, {código do elemento: nome interno})
FAOSTAT = {
    "producao": ("Production_Crops_Livestock_E_All_Data_(Normalized).zip",
                 {"5312": "area_colhida", "5510": "producao"}),          # ha, t (produtividade é calculada)
    "comercio": ("Trade_CropsLivestock_E_All_Data_(Normalized).zip",
                 {"5910": "exp_t", "5922": "exp_usd_mil", "5610": "imp_t", "5622": "imp_usd_mil"}),
}
FAOSTAT_MUNDO = 5000
FAOSTAT_BRASIL = 21
# Continentes (códigos de agregado do FAOSTAT) -> nome exibido
FAOSTAT_CONTINENTES = {5100: "África", 5200: "América", 5300: "Ásia", 5400: "Europa", 5500: "Oceania"}
# Agregados que duplicariam países nos rankings ("China" = continental + Taiwan + Hong Kong + Macau)
FAOSTAT_EXCLUIR_RANKING = {351}

# --- Comex Stat (mercado externo · exportações e importações brasileiras) ------
# API pública do MDIC (sem token). Atualização MENSAL: os dados do mês saem no início do mês seguinte.
COMEX_API = "https://api-comexstat.mdic.gov.br"
COMEX_ANO_INICIAL = 1997
# Produto exibido -> códigos NCM. Só entram códigos EXCLUSIVOS da banana:
#   - 0803 é "banana fresca OU seca": a NCM não separa a seca da fresca;
#   - 1106.30.00 (farinhas de frutas do capítulo 8) mistura outras frutas (açaí etc.), por isso fica de fora;
#   - 0803.00.00 vale até 2011 e incluía a banana-da-terra, separada em 0803.10.00 a partir de 2012.
COMEX_PRODUTOS = {
    "banana": {"nome": "Banana", "ncm": ["08030000", "08039000"]},
    "banana-da-terra": {"nome": "Banana-da-terra", "ncm": ["08031000"]},
    "pure": {"nome": "Purê de banana", "ncm": ["20079923"]},
}
# Via de transporte (como a API devolve) -> grupo exibido. O que não estiver aqui vira "Outras".
COMEX_VIAS = {"MARITIMA": "Marítima", "RODOVIARIA": "Rodoviária", "AEREA": "Aérea", "FLUVIAL": "Fluvial"}
COMEX_VIAS_ORDEM = ["Marítima", "Rodoviária", "Aérea", "Fluvial", "Outras"]
COMEX_FLUXOS = {"export": "exportacoes", "import": "importacoes"}

# --- Novo CAGED (mercado de trabalho) ------------------------------------------
# Microdados baixados direto do FTP público do PDET/MTE (só os arquivos que ainda não têm recorte).
CAGED_FTP_HOST = "ftp.mtps.gov.br"
CAGED_FTP_DIR = "/pdet/microdados/NOVO CAGED"
CAGED_RECORTES = ROOT / "data" / "caged"     # recortes da CNAE da banana (.csv.gz), versionados no git
CAGED_SUBCLASSE = 133402            # CNAE 0133-4/02 "Cultivo de banana" (o CAGED grava sem o zero inicial)
CAGED_ANO_INICIAL = 2020            # o Novo CAGED começa em jan/2020 (antes disso o CAGED antigo não é comparável)
# Salário médio de admissão: como o MTE, ficam de fora o trabalho intermitente e salários
# abaixo de 0,3 ou acima de 150 salários mínimos (erros de digitação).
CAGED_SALARIO_MIN_SM, CAGED_SALARIO_MAX_SM = 0.3, 150
SALARIO_MINIMO = {2020: 1045, 2021: 1100, 2022: 1212, 2023: 1320, 2024: 1412, 2025: 1518, 2026: 1621}
# IGP-DI (FGV), variação % mensal, série 190 do SGS/Banco Central — usado para deflacionar salários
IGPDI_SGS = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.190/dados?formato=json&dataInicial=01/01/2019"
# Mesma série, desde 2000: deflaciona o VBP no índice base 100 do Mercado Interno (média anual do IGP-DI)
IGPDI_SGS_LONGO = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.190/dados?formato=json&dataInicial=01/01/2000"
