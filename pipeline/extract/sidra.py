"""Download do SIDRA/IBGE (tabela 1613 — PAM, lavouras permanentes) via API.

Estratégia: Brasil e UF de uma vez; municípios por UF e blocos de anos (limite da API ≈ 100 mil valores).
Cada resposta é guardada em data/raw/sidra/ para poder retomar sem baixar tudo de novo.
"""
import json
import time
from concurrent.futures import ThreadPoolExecutor
import requests
from .. import config

BASE = "https://apisidra.ibge.gov.br/values"
HEADERS = {"User-Agent": "CIMBA/0.1 (Embrapa Mandioca e Fruticultura)"}
UFS = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29,
       31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53]


def _get(url: str, tentativas: int = 4):
    for i in range(tentativas):
        try:
            r = requests.get(url, headers=HEADERS, timeout=180)
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError):
            if i == tentativas - 1:
                raise
            time.sleep(3 * (i + 1))


def descobrir():
    """Descobre o código da banana e o último ano publicado, consultando a própria API."""
    t, c = config.SIDRA_TABELA, config.SIDRA_CLASSIFICACAO
    dados = _get(f"{BASE}/t/{t}/n1/all/v/214/p/last/c{c}/all")
    cab, linhas = dados[0], dados[1:]
    inv = {v: k for k, v in cab.items()}
    k_prod_cod = next(k for lab, k in inv.items() if lab.startswith("Produto") and lab.endswith("(Código)"))
    k_prod_nome = next(k for lab, k in inv.items() if lab.startswith("Produto") and not lab.endswith("(Código)"))
    k_ano = inv["Ano (Código)"]
    achados = [l for l in linhas if l[k_prod_nome] == config.SIDRA_PRODUTO]
    if not achados:
        achados = [l for l in linhas if l[k_prod_nome].startswith("Banana")]
    if not achados:
        raise RuntimeError(f"Produto '{config.SIDRA_PRODUTO}' não encontrado na tabela {t}. "
                           "Confira SIDRA_CLASSIFICACAO/SIDRA_PRODUTO em pipeline/config.py.")
    return achados[0][k_prod_cod], int(achados[0][k_ano])


def _pedido(nome: str, territorio: str, anos, cod_produto: str, reaproveitar: bool):
    arq = config.RAW / "sidra" / f"{nome}.json"
    if reaproveitar and arq.exists():
        return json.loads(arq.read_text(encoding="utf-8"))
    vars_ = ",".join(config.SIDRA_VARIAVEIS)
    periodos = ",".join(str(a) for a in anos)
    url = (f"{BASE}/t/{config.SIDRA_TABELA}/{territorio}/v/{vars_}/p/{periodos}"
           f"/c{config.SIDRA_CLASSIFICACAO}/{cod_produto}")
    dados = _get(url)
    arq.parent.mkdir(parents=True, exist_ok=True)
    arq.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    return dados


def baixar_tudo(cod_produto: str, ano_final: int, reaproveitar: bool = False, paralelos: int = 4):
    """Baixa Brasil, UFs e municípios. Os pedidos de municípios (~160, cada um com ~30 s de resposta
    do IBGE) rodam `paralelos` de cada vez, para o processo não levar horas."""
    anos = list(range(config.ANO_INICIO, ano_final + 1))
    blocos = [anos[i:i + config.ANOS_POR_PEDIDO] for i in range(0, len(anos), config.ANOS_POR_PEDIDO)]
    paginas = [
        _pedido("brasil", "n1/all", anos, cod_produto, reaproveitar),
        _pedido("uf", "n3/all", anos, cod_produto, reaproveitar),
    ]
    tarefas = [(uf, bloco) for uf in UFS for bloco in blocos]

    def baixar(i_tarefa):
        i, (uf, bloco) = i_tarefa
        pagina = _pedido(f"mun_{uf}_{bloco[0]}", f"n6/in n3 {uf}", bloco, cod_produto, reaproveitar)
        print(f"  SIDRA municípios [{i}/{len(tarefas)}]: UF {uf}, {bloco[0]}–{bloco[-1]}", flush=True)
        return pagina

    with ThreadPoolExecutor(max_workers=paralelos) as ex:
        paginas.extend(ex.map(baixar, enumerate(tarefas, 1)))   # map mantém a ordem original
    return paginas
