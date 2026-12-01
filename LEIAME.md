# CIMBA — etapa 1: dados do Mercado Interno (IBGE/SIDRA) em JSON

O que este pacote faz: lê a planilha de referências, baixa a Produção Agrícola Municipal (SIDRA 1613),
calcula as variáveis derivadas e grava os JSON que a página `docs/mercado-interno.html` lê para desenhar os gráficos.

## 1. Colocar no repositório
Descompacte o .zip **dentro da pasta do repositório `cimba`** (as pastas `pipeline/`, `docs/`, `tests/`, `.github/` e os
arquivos `requirements.txt`, `.gitignore` e este LEIAME ficam na raiz). Se já tiver criado as pastas vazias, pode misturar.

Copie a planilha `Polos.xlsx` para `data/referencia/Polos.xlsx`. Ela **fica só no seu computador**
(o `.gitignore` impede que vá para o GitHub). O programa usa o CSV gerado a partir dela:
```bash
python -m pipeline.importar_planilha       # gera data/referencia/polos.csv
```
Rode esse comando de novo sempre que alterar a planilha. O `polos.csv` **vai** para o GitHub (é dele que o programa
e a rotina diária leem). Linhas marcadas como "Distante" na observação são excluídas e listadas em `polos_excluidos.csv`.
Você também pode corrigir o `polos.csv` direto, se preferir.

## 2. Preparar o Python (uma vez)
```bash
python -m venv .venv
source .venv/bin/activate          # Windows (Git Bash): source .venv/Scripts/activate
pip install -r requirements.txt
```

## 3. Testar (sem internet)
```bash
python -m pytest -q                       # 9 testes devem passar
python -m pipeline.run_all --demo         # gera JSON com dados FICTÍCIOS em docs/data/
python -m http.server -d docs 8000        # abra http://localhost:8000/mercado-interno.html
```
A página mostra uma faixa amarela "Dados de demonstração" enquanto os dados forem fictícios.
(`fetch` não funciona abrindo o arquivo direto; por isso o `http.server`.)

## 4. Dados reais
```bash
python -m pipeline.run_all
```
Na primeira vez baixa o IBGE (vários minutos: 27 UFs × blocos de anos) e guarda os arquivos em `data/raw/sidra/`.
Se interromper, use `python -m pipeline.run_all --reaproveitar` para não baixar de novo.
Recarregue a página: a faixa amarela some e os números passam a ser reais.

## 5. Publicar
```bash
git add .
git commit -m "etapa 1: pipeline SIDRA e página Mercado Interno"
git push
```
Depois do push, o workflow `atualizacao-diaria` roda todo dia e também pode ser disparado em Actions → Run workflow.

## Pontos que precisam da sua conferência (não foram testados contra a API real)
1. `pipeline/config.py`: `SIDRA_CLASSIFICACAO = "82"` e os códigos das variáveis (`2313`, `216`, `214`, `215`).
   Confira no seletor da tabela 1613 em sidra.ibge.gov.br. O código da banana é descoberto sozinho pelo nome "Banana (cacho)".
2. O programa avisa se algum código IBGE de município não passa na conferência do dígito verificador
   (hoje: Buriti de Goiás, 5203939 — confirme no site do IBGE).
3. Se algum município ficar sem código IBGE, o programa completa por nome + UF e grava os códigos em `polos.csv`;
   os que não casarem ficam em `polos_pendencias.csv` (preencha à mão).
4. O guia do Project usa `pct_change(fill_method=None)`; com pandas 3 isso quebra. Use o código deste pacote (`derive/metrics.py`).
5. VBP é nominal (sem deflação). A deflação pelo IGP-DI entra na etapa da Cotação.

## Se der erro
Copie a mensagem completa do terminal e me envie.

## Front-end (pasta `docs/`)

Páginas prontas: `index.html` (Início), `sobre.html` (Sobre) e `mercado-interno.html` (Mercado Interno · Brasil).
As demais seções do menu abrem `em-construcao.html`; a tela de cada polo (`mercado-interno.html?polo=...`) mostra um aviso.

```
docs/
  css/estilo.css            estilos (cores e medidas vêm do protótipo)
  js/config-site.js         menu, polos, cores e métricas (ajuste aqui)
  js/componentes/           navbar, rodapé, cabeçalho, subnav, KPIs, cartão, tabela
  js/charts/                gráficos ECharts (um arquivo por tipo)
  js/paginas/               um script por página
  data/                     JSON gerados pelo pipeline
  img/                      logos e fotos
```

Para ver o site localmente (precisa do Python; ou use a extensão Live Server do VS Code apontando para `docs/`):

```
python -m http.server -d docs 8000      # abra http://localhost:8000
```

Os arquivos em `docs/data/` que acompanham este pacote são **dados de demonstração (fictícios)**; o pipeline real os substitui.

### Mapas
Os mapas usam o contorno dos estados em `docs/data/geo/br-uf.json`. O pipeline tenta baixá-lo sozinho. Se não conseguir, abra no navegador
`https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=UF`
e salve como `docs/data/geo/br-uf.json`. Sem esse arquivo, os mapas mostram um aviso e o resto da página funciona.

### Imagens
Exporte do Figma para `docs/img/`: `hero.jpg` (topo do Início), `projeto.jpg` e `mapa.jpg`. Sem elas aparece um degradê.
Textos de contato e endereço do rodapé (`js/componentes/rodape.js`) e notícias do Início são provisórios.
