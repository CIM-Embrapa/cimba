"""CEPEA / HF Brasil (tela Cotação): lê as planilhas "preços médios" e calcula tudo o que o site só desenha.

Planilha exportada do site: colunas Produto, Região, Dia, Mês, Ano, Moeda, Unidade, Preço.
"Produto" junta a variedade e o nível de mercado (ex.: "Prata anã primeira - produtor")."""
import re
import unicodedata
import pandas as pd

VARIEDADES = {"nanica": "Nanica", "prata-ana": "Prata-anã", "prata-litoral": "Prata litoral", "pacova": "Pacovã"}
COLUNAS = ["Produto", "Região", "Dia", "Mês", "Ano", "Unidade", "Preço"]
MINIMO_COTACOES = 4         # recortes com menos cotações que isto não viram série
SEMANAS_VARIACAO = 26
ANOS_ENVELOPE = 3


def slug(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-")


def preco_por_quilo(preco: float, unidade: str) -> float | None:
    """R$/kg de uma cotação por quilo ou por caixa (20 ou 22 kg). "Cento" (de frutos) não tem conversão."""
    unidade = unidade.strip().lower()
    if unidade == "quilograma":
        return preco
    caixa = re.search(r"caixa (?:de )?(\d+) ?kg", unidade)
    return preco / int(caixa.group(1)) if caixa else None


def linhas_validas(df: pd.DataFrame) -> pd.Series:
    """Quais cotações usar, conforme a unidade que o CEPEA adota em cada série (variedade, nível, local):
      - cotada sobretudo por cento (Pacovã): a série toda fica de fora, inclusive linhas soltas marcadas como quilo;
      - atacado: só caixa (as raras linhas "quilograma" trazem valores de outra unidade);
      - produtor: caixa até a série passar a ser cotada por quilo (2012); daí em diante, só quilo."""
    serie = [df["variedade"], df["nivel"], df["local"]]
    unidade = df["unidade"].str.strip().str.lower()
    por_cento = (unidade == "cento").groupby(serie).transform("mean") > 0.5
    quilo = unidade == "quilograma"
    inicio_quilo = df["data"].where(quilo).groupby(serie).transform("min")
    produtor = quilo | inicio_quilo.isna() | (df["data"] < inicio_quilo)
    unidade_certa = produtor.where(df["nivel"] == "produtor", unidade.str.startswith("caixa"))
    return ~por_cento & unidade_certa.astype(bool)


def ler(planilhas: list, minimo: int = MINIMO_COTACOES) -> tuple[pd.DataFrame, dict]:
    """Junta as planilhas em (variedade, local, nivel, data, preco). Devolve também o resumo do que ficou de fora."""
    partes = []
    for arquivo in planilhas:
        df = pd.read_excel(arquivo)
        faltam = [c for c in COLUNAS if c not in df.columns]
        if faltam:
            raise ValueError(f"{arquivo}: colunas ausentes: {', '.join(faltam)}")
        partes.append(df[COLUNAS].dropna())                      # a última linha é só a nota "Fonte: ..."
    bruto = pd.concat(partes, ignore_index=True).drop_duplicates()

    produto = bruto["Produto"].str.strip().str.extract(r"^(.*?) (primeira|segunda) - (atacado|produtor)$")
    if produto.isna().any().any():
        raise ValueError(f"Produto não reconhecido: {sorted(bruto.loc[produto[0].isna(), 'Produto'].unique())}")
    df = pd.DataFrame({
        "variedade": produto[0].map(slug),
        "padrao": produto[1],
        "nivel": produto[2],
        "local": bruto["Região"].str.strip(),
        "data": pd.to_datetime(dict(year=bruto["Ano"].astype(int), month=bruto["Mês"].astype(int),
                                    day=bruto["Dia"].astype(int))),
        "unidade": bruto["Unidade"],
        "preco": [preco_por_quilo(p, u) for p, u in zip(bruto["Preço"], bruto["Unidade"])],
    })
    desconhecidas = sorted(set(df["variedade"]) - set(VARIEDADES))
    if desconhecidas:
        raise ValueError(f"Variedade não reconhecida: {desconhecidas}")

    usar = linhas_validas(df) & df["preco"].notna()
    fora_unidade = int((~usar).sum())
    df = df[usar]
    df = df.groupby(["variedade", "padrao", "nivel", "local", "data"], as_index=False)["preco"].mean()
    n = df.groupby(["variedade", "padrao", "nivel", "local"])["preco"].transform("size")
    raras = int((n < minimo).sum())
    return df[n >= minimo], {"unidade": fora_unidade, "poucas_cotacoes": raras}


def semanal(recorte: pd.DataFrame) -> pd.DataFrame:
    """Série semanal (preco, var_pct) de um recorte com um ou mais locais.
    A variação compara só os locais cotados nas duas semanas, para a entrada ou saída de um local
    não aparecer como alta ou queda de preço. Sem cotação na semana anterior, não há variação."""
    tabela = recorte.pivot_table(index="data", columns="local", values="preco").sort_index()
    anterior = tabela.shift(1)
    comum = tabela.notna() & anterior.notna()
    var = (tabela.where(comum).mean(axis=1) / anterior.where(comum).mean(axis=1) - 1) * 100
    seguidas = tabela.index.to_series().diff().dt.days <= 10
    return pd.DataFrame({"preco": tabela.mean(axis=1), "var_pct": var.where(seguidas)})


def deflator(datas: pd.DatetimeIndex, igpdi: pd.Series) -> pd.Series:
    """Fator que leva cada data a preços do último mês com IGP-DI. Mês ainda sem índice usa o último."""
    chave = pd.Index(datas.year * 100 + datas.month)
    if chave.min() < igpdi.index[0]:
        raise ValueError(f"IGP-DI começa em {igpdi.index[0]}, depois da primeira cotação ({chave.min()})")
    indice = igpdi.reindex(igpdi.index.union(chave.unique())).sort_index().ffill()
    return pd.Series(igpdi.iloc[-1] / indice.reindex(chave).values, index=datas)


def mensal(precos: pd.Series) -> pd.Series:
    """Média mensal, indexada por "AAAA-MM"."""
    return precos.groupby(precos.index.strftime("%Y-%m")).mean()


def envelope(precos: pd.Series, ano: int) -> dict:
    """Mínimo, média e máximo semanais de cada mês nos (até) 3 anos anteriores a `ano`, mais a média mensal de `ano`.
    Sem anos anteriores, a faixa é a do próprio ano e não há linha "atual"."""
    anteriores = sorted(a for a in set(precos.index.year) if ano - ANOS_ENVELOPE <= a < ano)
    base = precos[precos.index.year.isin(anteriores or [ano])]
    faixa = base.groupby(base.index.month).agg(["min", "mean", "max"]).reindex(range(1, 13))
    atual = precos[precos.index.year == ano]
    return {
        "anos": anteriores or [ano],
        "ano_atual": ano if anteriores else None,
        "min": faixa["min"], "media": faixa["mean"], "max": faixa["max"],
        "atual": atual.groupby(atual.index.month).mean().reindex(range(1, 13)) if anteriores else None,
    }


def sazonalidade(precos_reais: pd.Series, anos: list) -> pd.Series:
    """Fator de cada mês (1 = média do ano), calculado ano a ano e depois promediado.
    Ao juntar vários anos, os com menos de 10 meses cotados ficam de fora (a média anual deles é distorcida)."""
    base = precos_reais[precos_reais.index.year.isin(anos)]
    por_mes = base.groupby([base.index.year, base.index.month]).mean()
    completos = por_mes.groupby(level=0).transform("size") >= 10
    if completos.any():
        por_mes = por_mes[completos]
    fator = por_mes / por_mes.groupby(level=0).transform("mean")
    return fator.groupby(level=1).mean().reindex(range(1, 13))


def inflacao_12m(igpdi: pd.Series) -> tuple[float, int]:
    """IGP-DI acumulado em 12 meses até o último mês disponível: (percentual, AAAAMM)."""
    mes = int(igpdi.index[-1])
    return (igpdi.iloc[-1] / igpdi.loc[mes - 100] - 1) * 100, mes
