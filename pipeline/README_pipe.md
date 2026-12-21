# Pipeline de dados do CIMBA

Este pacote Python busca os dados nas fontes oficiais, trata, valida e grava os arquivos JSON que o site lê em `docs/data/`. Nenhuma conta ou token é necessário: todas as fontes são públicas.

## Visão geral

Cada fonte segue as mesmas etapas, e cada etapa tem a sua pasta:

```
extract/    baixa o dado bruto (API, FTP ou arquivo bulk)
transform/  limpa, filtra a banana e organiza em tabelas
derive/     calcula variáveis derivadas (produtividade, variações, índice base 100)
validate.py confere se os números são plausíveis; se falhar, nada é publicado
export/     grava os JSON em docs/data/ e registra no manifest.json
run_*.py    ponto de entrada de cada fonte, que encadeia as etapas acima
```

```
Fonte ─► extract ─► transform ─► (derive) ─► validate ─► export ─► docs/data/*.json
                                                 │
                                    erro: aborta e o site mantém a última versão boa
```

## Fontes e comandos

Rode sempre da raiz do repositório.

| Fonte | Tela | Comando | Automático? |
|---|---|---|---|
| PAM/IBGE (SIDRA 1613) | Mercado Interno | `python -m pipeline.run_all` | Sim |
| Comex Stat (MDIC) | Mercado Externo · Exportações e Importações | `python -m pipeline.run_comex` | Sim |
| FAOSTAT (FAO) | Mercado Externo · Mundo | `python -m pipeline.run_faostat` | Sim |
| Novo CAGED (MTE/PDET) | Mercado de Trabalho | `python -m pipeline.run_caged` | Sim |
| HF Brasil/Cepea | Cotação (preços) | `python -m pipeline.run_cepea` | Não, manual |
| Conab | Cotação (custos) | `python -m pipeline.run_conab` | Não, manual |
| Malha municipal (IBGE) | Mini-mapa dos polos | `python -m pipeline.run_malha_polos` | Não, manual |

Opções comuns aos pipelines automáticos:

- `--so-se-novo`: consulta a fonte e encerra sem baixar nem regravar nada se não houver dado novo. É o que os workflows usam.
- `--reaproveitar`: não baixa de novo e usa o que já está em `data/raw/` (ou, no CAGED, em `data/caged/`). Serve para refazer o JSON depois de mudar o código.
- `--demo` (só `run_all`): gera dados **fictícios** do Mercado Interno, sem internet.

---

## 1. Mercado Interno: PAM/IBGE

**Extração** ([extract/sidra.py](extract/sidra.py))
- Usa a API do SIDRA, tabela 1613 (lavouras permanentes), produto "Banana (cacho)". O código do produto e o último ano publicado são descobertos por uma consulta leve (`descobrir()`).
- Variáveis: área destinada à colheita (ha), área colhida (ha), quantidade produzida (t) e valor da produção (mil R$).
- Brasil e UF vêm em um pedido cada. Os municípios vêm por UF, em blocos de 10 anos, para não passar do limite de ~100 mil valores da API. Os pedidos rodam 4 em paralelo, com até 4 tentativas cada.
- Cada resposta fica em `data/raw/sidra/` (ignorado pelo git), o que permite retomar com `--reaproveitar`.

**Tratamento** ([transform/sidra.py](transform/sidra.py), [referencia.py](referencia.py), [derive/metrics.py](derive/metrics.py))
- As respostas da API viram painéis por nível (Brasil, UF e município) e por ano.
- **Polos**: a lista de municípios de cada polo fica em `data/referencia/polos.csv`, gerado a partir da planilha `Polos.xlsx` (`python -m pipeline.importar_planilha`). A planilha não vai para o GitHub. Linhas marcadas como "Distante" na observação são excluídas. Códigos IBGE faltantes são completados cruzando nome e UF com a tabela oficial de municípios, e o dígito verificador de cada código é conferido.
- **Agregação do polo**: soma os municípios e só depois divide. A produtividade do polo é a produção total dividida pela área colhida total, nunca a média das produtividades. Tudo ausente continua ausente e não vira zero.
- **Derivadas**: produtividade (t/ha), variações percentuais anuais e índice base 100 (base = último ano − 15).
- **Comparabilidade**: o site publica a série a partir de 2001. Antes disso, a PAM media banana em mil cachos, e a API rotula o valor como toneladas, então a quantidade só vale desde 2001. O valor da produção só vale desde 1994, porque antes estava em Cruzeiros. Anos anteriores viram "ausente".
- **Deflação**: o valor da produção é nominal. O índice base 100 usa o IGP-DI (média anual, [extract/bcb.py](extract/bcb.py)).

**Validação** (`validate.validar`) aborta se houver valores negativos, série do Brasil sem produção ou soma dos polos maior que o Brasil. Produtividade acima de 120 t/ha em um município apenas gera aviso, porque é provável erro de digitação na fonte.

**Saída** em `docs/data/`: `mercado-interno/` (`brasil`, `uf`, `municipios`, `municipios-demais`, `top-municipios`, `polos-serie` e um arquivo por polo em `polos/`), `referencia/polos.json` e `geo/br-uf.json` (contorno dos estados).

**Atualização**: a PAM sai uma vez por ano. O `--so-se-novo` compara o último ano do SIDRA com o do `manifest.json`.

## 2. Mercado Externo · Exportações e Importações: Comex Stat

- **Extração** ([extract/comex.py](extract/comex.py)): API pública do MDIC. Uma consulta por fluxo traz a série inteira (1997 até o último mês), detalhada por mês, NCM, país e via de transporte. A resposta bruta fica em `data/raw/comex/` (ignorado pelo git).
- **Tratamento** ([transform/comex.py](transform/comex.py)): cada código NCM vira um produto (`COMEX_PRODUTOS` em [config.py](config.py)). Só entram códigos **exclusivos** da banana:
  - banana: `08030000` e `08039000`;
  - banana-da-terra: `08031000`, separada da banana a partir de 2012;
  - purê de banana: `20079923`.
  
  A via de transporte vira Marítima, Rodoviária, Aérea, Fluvial ou Outras.
- **Validação** (`validar_comex`): valores sem negativos, dados que não passam do último mês publicado e preço médio de exportação plausível (US$ 0,05 a 5 por kg).
- **Saída**: `mercado-externo/exportacoes.json` e `importacoes.json`.
- **Atualização**: o `--so-se-novo` compara a data da carga do Comex Stat com a do último JSON publicado.

## 3. Mercado Externo · Mundo: FAOSTAT

- **Extração** ([extract/faostat.py](extract/faostat.py)): usa os arquivos "bulk" públicos de produção (QCL) e comércio (TCL), porque a API exige token. Os zips são grandes (o de comércio tem ~270 MB e ~2,4 GB descompactado). Por isso:
  1. o zip é baixado uma vez para `data/raw/faostat/` (ignorado pelo git);
  2. o CSV é lido de dentro do zip, em pedaços;
  3. só as linhas do item "Bananas" (código 486) são mantidas, e esse recorte pequeno fica salvo para reuso.
- **Tratamento** ([transform/faostat.py](transform/faostat.py)): converte para formato largo e junta os nomes dos países em português (`data/referencia/paises_pt.csv`). Os agregados da FAO (mundo, continentes) são separados dos países. O agregado "China" (código 351), que soma China continental, Taiwan, Hong Kong e Macau, fica fora dos rankings para não duplicar países.
- **Validação** (`validar_faostat`): sem valores negativos, produção mundial presente, produtividade mundial entre 5 e 60 t/ha e soma dos países sem passar do total mundial.
- **Saída**: `mercado-externo/mundo.json`.
- **Atualização**: o `--so-se-novo` compara o `Last-Modified` dos arquivos no servidor com o do último JSON publicado.

## 4. Mercado de Trabalho: Novo CAGED

- **Extração** ([extract/caged.py](extract/caged.py)): os microdados vêm do FTP público do PDET/MTE, com um `.7z` por mês e tipo de arquivo:

  | Arquivo | Conteúdo |
  |---|---|
  | `CAGEDMOV` | Movimentações declaradas no prazo |
  | `CAGEDFOR` | Movimentações declaradas fora do prazo |
  | `CAGEDEXC` | Movimentações excluídas (entram com sinal invertido) |

  Cada `.7z` (~50 MB, ~400 MB descompactado) é baixado para uma pasta temporária, lido em fluxo com o 7-Zip e apagado. **Só ficam as linhas da CNAE 0133-4/02 (cultivo de banana)**, em `data/caged/CAGEDxxxAAAAMM.csv.gz`. Esses recortes são versionados no git, então cada atualização baixa só os meses que ainda não têm recorte. Os arquivos publicados não mudam: as correções chegam nos arquivos FOR e EXC dos meses seguintes.
- **Tratamento** ([transform/caged.py](transform/caged.py)), com as mesmas regras do MTE:
  - cada movimentação conta na sua competência, venha do MOV ou do FOR;
  - as exclusões entram com o sinal invertido;
  - admissão = +1, desligamento = −1, saldo = admissões − desligamentos;
  - **salário médio de admissão**: sem trabalho intermitente e só entre 0,3 e 150 salários mínimos (descarta erros de digitação), deflacionado pelo IGP-DI mensal;
  - o perfil (idade, escolaridade, sexo × raça/cor) é o de quem foi **admitido** no período, porque o CAGED registra movimentações e não o estoque de empregados.
- **Validação** (`validar_caged`): período com admissões, sem admissões ou desligamentos negativos em algum mês, salário médio de admissão entre R$ 800 e R$ 6.000 e soma dos estados sem passar do Brasil.
- **Saída**: `mercado-trabalho/caged.json` e `caged-municipios.json`.
- **Requisito**: 7-Zip instalado (no Linux, `p7zip-full`).
- **Opção extra**: `--pasta "D:/CAGED/NOVO CAGED"` recorta a partir de uma cópia local, com a estrutura `AAAA/AAAAMM/*.7z`, em vez do FTP.

## 5. Cotação: Cepea e Conab (manual)

Estas duas fontes não têm API pública, então a atualização é manual.

### Preços (HF Brasil/Cepea)

1. Baixe a planilha de preços médios da banana no site do HF Brasil/Cepea.
2. Salve-a em `data/raw/cepea/`. Planilhas de períodos diferentes podem conviver, e as linhas repetidas são descartadas.
3. Rode `python -m pipeline.run_cepea`.

O [transform/cepea.py](transform/cepea.py) lê as planilhas e separa o produto em variedade, qualidade e nível de mercado (produtor ou atacado). Converte as cotações para R$/kg: preço por caixa é dividido pelos quilos da caixa, e a unidade "cento" não tem conversão e fica de fora. Cada série usa a unidade que o Cepea adota nela, e linhas em outra unidade são descartadas. Recortes com menos de 4 cotações não viram série. O IGP-DI mensal deflaciona os preços, e o pipeline calcula variações e o envelope dos últimos anos. Saída: `cotacao/cepea.json`.

### Custos de produção (Conab)

1. Baixe a "Série histórica - custos - banana" no portal da Conab.
2. Salve-a em `data/raw/conab/`. Deixe **só a versão mais recente**: o pipeline exige exatamente uma planilha.
3. Rode `python -m pipeline.run_conab`.

O [transform/conab.py](transform/conab.py) lê uma aba por local, variedade e ano (como "B. Prata-Brazópolis-MG-2025"). O layout das linhas muda ao longo dos anos, então os totais são achados pelo nome da linha, e o valor é o primeiro número à direita, em R$/ha. Os nomes abreviados de municípios são corrigidos. Os avisos aparecem no terminal. Saída: `cotacao/custos.json`.

## 6. Mapa dos polos

`python -m pipeline.run_malha_polos` baixa as malhas municipais do IBGE por UF, filtra os municípios de `data/referencia/polos.csv` e grava `docs/data/geo/polos-municipios.json`, com um polígono por município. Rode sempre que `polos.csv` mudar. Os textos do card "Conheça o polo" ficam em `data/referencia/polos_apresentacao.csv` e vão para `referencia/polos.json` quando o Mercado Interno roda.

---

## Arquivos de configuração e referência

| Arquivo | Para quê |
|---|---|
| [config.py](config.py) | Todas as constantes: tabela e variáveis do SIDRA, NCMs, códigos da FAO, CNAE, salários mínimos, URLs e anos de corte |
| `data/referencia/polos.csv` | Município de cada polo (gerado da planilha) |
| `data/referencia/polos_apresentacao.csv` | Texto de apresentação de cada polo |
| `data/referencia/ibge_municipios.csv` | Cópia local da tabela de municípios do IBGE |
| `data/referencia/paises_pt.csv` | Nomes dos países em português |
| `data/referencia/centroides.csv` | Centro dos municípios, usado no mapa de bolhas |

## O manifest

`docs/data/manifest.json` é o índice de tudo o que está publicado. Cada conjunto tem `id`, `caminho`, `fonte`, `periodicidade`, `atualizado_em` e `demo`. Cada pipeline troca **só as suas entradas** (por prefixo do `id`), então rodar o FAOSTAT não apaga a PAM. O manifest também serve ao `--so-se-novo`, que compara o que a fonte tem com o que já foi publicado. As telas leem o manifest para mostrar a data da última atualização.

## Automação (GitHub Actions)

Os workflows ficam em `.github/workflows/`. Todos rodam os testes (`pytest`), depois o pipeline com `--so-se-novo`, e só fazem commit se algo mudou. Um bloqueio (`concurrency`) impede duas atualizações de commitarem ao mesmo tempo.

| Workflow | Quando roda |
|---|---|
| `atualizacao-pam` | Segundas de setembro a dezembro e dia 15 dos demais meses |
| `atualizacao-comex` | Terças e sextas |
| `atualizacao-faostat` | Dia 10 de cada mês |
| `atualizacao-caged` | Segundas e quintas |
| `deploy-pages` | A cada push na `main` e quando uma atualização de dados termina com sucesso |

Cada atualização pode ser disparada manualmente (Run workflow), com a opção **forçar** para refazer o JSON mesmo sem dado novo. Os commits do robô não disparam `push`, e por isso o `deploy-pages` também escuta o fim das atualizações.

## Testes

```powershell
python -m pytest -q
```

Os testes ficam em `tests/` e cobrem a PAM, Comex, FAOSTAT, CAGED, Cepea e Conab. Eles rodam antes de cada atualização automática, e, se falharem, nada é publicado.

## Como adicionar uma nova fonte

1. Crie `extract/<fonte>.py` (download) e `transform/<fonte>.py` (limpeza).
2. Crie `export/<fonte>.py`, que grava o JSON e chama `manifest.atualizar("<prefixo>", [...])`.
3. Se fizer sentido, adicione uma função `validar_<fonte>` em `validate.py`.
4. Crie `run_<fonte>.py` com `--so-se-novo` e `--reaproveitar`.
5. Adicione as constantes em `config.py`, um teste em `tests/` e um workflow em `.github/workflows/`.
6. Inclua o `workflow` na lista `workflow_run` do `deploy-pages.yml` e cite a fonte na página **Sobre**.
