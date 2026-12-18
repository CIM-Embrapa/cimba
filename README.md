# CIMBA
Aplicação web que tem o propósito de fornecer subsídios e informações estratégicas para apoiar a tomada de decisão dos produtores e empresários do agronegócio da banana.

## Cotação (CEPEA)
A atualização é manual: salve a planilha de preços médios do HF Brasil/Cepea em `data/raw/cepea/`
(planilhas de períodos diferentes podem conviver) e rode `python -m pipeline.run_cepea`.

Custos de produção (Conab): salve a série histórica de custos da banana em `data/raw/conab/`
(só a versão mais recente) e rode `python -m pipeline.run_conab`.

## Card "Conheça o polo"
O texto de cada polo fica em `data/referencia/polos_apresentacao.csv` (slug, apresentacao) e vai para
`docs/data/referencia/polos.json` quando o pipeline do Mercado Interno roda.
Os contornos do mini-mapa vêm da malha municipal do IBGE: rode `python -m pipeline.run_malha_polos`
sempre que mudar `data/referencia/polos.csv` (gera `docs/data/geo/polos-municipios.json`).
