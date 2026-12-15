"""Gera docs/data/mercado-trabalho/caged.json (tela Mercado de Trabalho).

Formato (Brasil em "brasil" e cada estado em "ufs"[sigla], com o mesmo bloco):
  mensal = {adm, desl, sal_n, sal_soma, sal_soma_real}  -> uma posição por mês desde jan/primeiro_ano;
           meses ainda não publicados = null. A página soma os meses do período (ano inteiro ou jan–mês).
           Salário médio = sal_soma ÷ sal_n (nominal) ou sal_soma_real ÷ sal_n (R$ do mês base_deflator).
  idade[ano], escolaridade[ano] = contagens de admitidos na ordem de meta.faixas_idade / meta.escolaridade
  sexo_raca[ano] = {homens: [...], mulheres: [...]} na ordem de meta.racas (só raça-cor informada),
                   sexo = [homens, mulheres] com qualquer raça-cor, sem_raca = admitidos sem raça-cor informada
"""
from .. import config
from ..transform.caged import FAIXAS_IDADE, ESCOLARIDADE, RACAS
from .json_writer import gravar
from . import manifest

FONTE = "Novo CAGED (MTE/PDET), microdados — CNAE 0133-4/02 Cultivo de banana"


def gerar(dados: dict, saida=None) -> list:
    saida = saida or config.OUT
    meta = {"fonte": FONTE, "cnae": "0133-4/02", "primeiro_ano": dados["primeiro_ano"],
            "ultimo_ano": dados["ultimo_ano"], "ultimo_mes": dados["ultimo_mes"],
            "base_deflator": dados["base_deflator"], "deflator": "IGP-DI (FGV)",
            "faixas_idade": [f[0] for f in FAIXAS_IDADE], "escolaridade": [e[0] for e in ESCOLARIDADE],
            "racas": [r[0] for r in RACAS],
            "salario_criterio": f"admissões não intermitentes com salário entre {config.CAGED_SALARIO_MIN_SM:g} e "
                                f"{config.CAGED_SALARIO_MAX_SM:g} salários mínimos"}
    arq = saida / "mercado-trabalho" / "caged.json"
    # catálogo dos municípios no arquivo principal (filtro da tela); os blocos completos ficam em outro arquivo,
    # que a tela só baixa quando alguém escolhe um município
    meta["municipios"] = dados.get("lista_municipios", [])
    gravar(arq, {"meta": meta, "anos": dados["anos"], "brasil": dados["brasil"], "ufs": dados["ufs"]})
    arq_mun = saida / "mercado-trabalho" / "caged-municipios.json"
    gravar(arq_mun, {"meta": {"id": "mt-caged-municipios", "fonte": FONTE}, "municipios": dados.get("municipios", {})})
    entradas = [{"id": "mt-caged", "caminho": "mercado-trabalho/caged.json", "fonte": FONTE,
                 "periodicidade": "mensal", "ultimo_ano": dados["ultimo_ano"], "ultimo_mes": dados["ultimo_mes"]}]
    manifest.atualizar("mt-", entradas, demo=False, saida=saida)
    return [arq, arq_mun]
