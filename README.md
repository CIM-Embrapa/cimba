# CIMBA — Centro de Inteligência e Mercado da Banana

Aplicação web da **Embrapa Mandioca e Fruticultura** que reúne dados de fontes oficiais e os transforma em informações estratégicas para apoiar a tomada de decisão de produtores e empresários do agronegócio da banana.

O site é estático (HTML, CSS e JavaScript em `docs/`) e publicado no GitHub Pages. Os números vêm de arquivos JSON gerados por um pipeline em Python, que roda automaticamente pelo GitHub Actions.

## O que o CIMBA mostra

| Eixo | Conteúdo | Fonte principal |
|---|---|---|
| **Mercado Interno** | Área, produção, rendimento e valor da produção por Brasil, estado, município e **polo produtor** | PAM/IBGE (SIDRA, tabela 1613) |
| **Mercado Externo** | Exportações e importações brasileiras (país, via de transporte) e produção e comércio mundiais | Comex Stat (MDIC), FAOSTAT (FAO) |
| **Mercado de Trabalho** | Admissões, desligamentos, salários e perfil dos trabalhadores do cultivo de banana | Novo CAGED (MTE/PDET) |
| **Cotação** | Preços semanais por variedade (Nanica, Prata-anã, Prata litoral e Pacovã) e custos de produção | HF Brasil/Cepea, Conab |

Os valores monetários são deflacionados pelo IGP-DI (FGV, série 190 do SGS/Banco Central). A página **Sobre** do site lista todas as fontes e explica que os números são reprocessados pelo CIMBA, então podem diferir em recortes e arredondamentos dos originais.

## Estrutura do repositório

```
cimba/
├── docs/                 Site publicado no GitHub Pages
│   ├── *.html            Uma página por tela
│   ├── js/ e css/        Páginas, componentes, gráficos e estilos
│   ├── img/              Imagens e logos
│   └── data/             JSON gerados pelo pipeline (o site só lê daqui)
├── pipeline/             Extração, tratamento e exportação dos dados (veja pipeline/README.md)
├── data/
│   ├── raw/              Dados brutos (parte vai para o git, parte é ignorada)
│   ├── caged/            Recortes do Novo CAGED para a CNAE da banana
│   └── referencia/       Polos, municípios do IBGE, centroides e nomes de países
├── tests/                Testes automatizados (pytest)
└── .github/workflows/    Atualizações automáticas de dados e deploy
```

## Como o dado chega ao site

```
Fontes oficiais ──► pipeline (Python) ──► docs/data/*.json ──► site (docs/)
(APIs, FTP,         extrai, trata,         + manifest.json      gráficos e
 planilhas)         valida e exporta                            mapas no navegador
```

A documentação completa de cada etapa está em **[pipeline/README.md](pipeline/README.md)**.

## Atualização dos dados

| Fonte | Frequência | Como atualiza |
|---|---|---|
| PAM/IBGE | Anual (setembro a dezembro) | Automática (`atualizacao-pam`) |
| Comex Stat | Mensal | Automática, terças e sextas (`atualizacao-comex`) |
| FAOSTAT | Mensal | Automática, dia 10 (`atualizacao-faostat`) |
| Novo CAGED | Mensal | Automática, segundas e quintas (`atualizacao-caged`) |
| Cepea (preços) | Manual | Salvar a planilha em `data/raw/cepea/` e rodar `python -m pipeline.run_cepea` |
| Conab (custos) | Manual | Salvar a planilha em `data/raw/conab/` e rodar `python -m pipeline.run_conab` |

Cada atualização automática só publica se houver dado novo e se os dados passarem nas validações. Se algo falhar, o site continua com a última versão boa. Depois de cada atualização, o workflow `deploy-pages` republica o site.

## Rodando localmente

Requisitos: Python 3.11 ou mais novo (os workflows usam 3.14) e, para o Novo CAGED, o [7-Zip](https://www.7-zip.org/) instalado.

```powershell
pip install -r requirements.txt
python -m pytest -q
python -m pipeline.run_all --demo
```

O modo `--demo` gera dados **fictícios** do Mercado Interno, sem internet, só para ver o site funcionando. Os comandos de cada fonte estão em [pipeline/README.md](pipeline/README.md).

Para ver o site, sirva a pasta `docs/` com qualquer servidor estático. Abrir o `index.html` direto do disco não funciona, porque o navegador bloqueia a leitura dos JSON.

```powershell
python -m http.server 8000 --directory docs
```

Depois acesse `http://localhost:8000`.

## Card "Conheça o polo"

O texto de cada polo fica em `data/referencia/polos_apresentacao.csv` (colunas `slug` e `apresentacao`) e vai para `docs/data/referencia/polos.json` quando o pipeline do Mercado Interno roda.

Os contornos do mini-mapa vêm da malha municipal do IBGE. Rode `python -m pipeline.run_malha_polos` sempre que mudar `data/referencia/polos.csv`. O comando gera `docs/data/geo/polos-municipios.json`.

## Licença

[MIT](LICENSE).
