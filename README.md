# CIMBA
Aplicação web que tem o propósito de fornecer subsídios e informações estratégicas para apoiar a tomada de decisão dos produtores e empresários do agronegócio da banana.

## Cotação (CEPEA)
A atualização é manual: salve a planilha de preços médios do HF Brasil/Cepea em `data/raw/cepea/`
(planilhas de períodos diferentes podem conviver) e rode `python -m pipeline.run_cepea`.

Custos de produção (Conab): salve a série histórica de custos da banana em `data/raw/conab/`
(só a versão mais recente) e rode `python -m pipeline.run_conab`.
