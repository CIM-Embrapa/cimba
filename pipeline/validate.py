"""Checagens antes de publicar. Se falhar, o workflow para e o site segue com a última versão boa."""
import pandas as pd
from .derive import metrics


class ErroValidacao(Exception):
    pass


def validar(dados: dict, polos: pd.DataFrame):
    erros = []
    for nivel in ("br", "uf", "mun"):
        df = dados.get(nivel)
        if df is None or df.empty:
            continue
        for c in metrics.BASE:
            if (df[c] < 0).any():
                erros.append(f"[{nivel}] valores negativos em {c}")
    br = dados["br"]
    if br["quantidade"].notna().sum() == 0:
        erros.append("série do Brasil sem produção")
    # produtividade plausível (t/ha) nos municípios
    m = dados["mun"]
    prod = m["quantidade"] / m["area_colhida"].where(m["area_colhida"] > 0)
    # Registros isolados implausíveis (erro de digitação na fonte) só geram aviso:
    # um município num ano não deve impedir a publicação de todo o resto.
    if (prod > 120).any():
        suspeitos = m.loc[prod > 120, ["nome", "ano"]].astype(str).agg(" ".join, axis=1).tolist()
        print(f"[AVISO] produtividade > 120 t/ha (provável erro na fonte): {', '.join(suspeitos[:10])}")
    # soma dos polos não pode passar do Brasil
    agreg = metrics.agregar_polos(m, polos).groupby("ano")["quantidade"].sum(min_count=1)
    comp = pd.concat([agreg.rename("polos"), br.set_index("ano")["quantidade"].rename("brasil")], axis=1).dropna()
    if (comp["polos"] > comp["brasil"] * 1.001).any():
        anos = comp.index[comp["polos"] > comp["brasil"] * 1.001].tolist()
        erros.append(f"soma dos polos maior que o Brasil em {anos[:5]}")
    if erros:
        raise ErroValidacao("; ".join(erros))


def validar_faostat(prod: pd.DataFrame, com: pd.DataFrame):
    """Checagens do FAOSTAT antes de publicar (mesma lógica: falhou, o site fica com a versão anterior)."""
    from . import config
    from .transform.faostat import eh_pais
    erros = []
    for nome, df, cols in (("produção", prod, ["area_colhida", "producao"]),
                           ("comércio", com, ["exp_t", "exp_usd_mil", "imp_t", "imp_usd_mil"])):
        for c in cols:
            if c not in df:
                erros.append(f"[{nome}] coluna ausente: {c}")
            elif (df[c] < 0).any():
                erros.append(f"[{nome}] valores negativos em {c}")
    mundo = prod[prod["cod_fao"] == config.FAOSTAT_MUNDO].dropna(subset=["producao"])
    if mundo.empty:
        erros.append("produção mundial ausente")
    else:
        ult = mundo.loc[mundo["ano"].idxmax()]
        produtividade = ult["producao"] / ult["area_colhida"]
        if not 5 <= produtividade <= 60:
            erros.append(f"produtividade mundial implausível: {produtividade:.1f} t/ha")
        paises = prod[eh_pais(prod) & (prod["ano"] == ult["ano"])]["producao"].sum()
        if paises > ult["producao"] * 1.02:          # países não podem somar mais que o mundo
            erros.append(f"soma dos países ({paises:,.0f} t) maior que o mundo ({ult['producao']:,.0f} t)")
    if com[com["cod_fao"] == config.FAOSTAT_MUNDO]["exp_t"].notna().sum() == 0:
        erros.append("exportação mundial ausente")
    if erros:
        raise ErroValidacao("; ".join(erros))


def validar_comex(dados: dict, atualizacao: dict | None = None):
    """Checagens do Comex Stat antes de publicar. dados = {'export': df, 'import': df} já classificados."""
    erros = []
    for fluxo, df in dados.items():
        if df.empty:
            erros.append(f"[{fluxo}] nenhuma linha")
            continue
        for c in ("fob", "kg"):
            if (df[c] < 0).any():
                erros.append(f"[{fluxo}] valores negativos em {c}")
        if atualizacao and atualizacao.get("year"):
            ano, mes = int(atualizacao["year"]), int(atualizacao["monthNumber"])
            depois = df[(df["ano"] > ano) | ((df["ano"] == ano) & (df["mes"] > mes))]
            if not depois.empty:
                erros.append(f"[{fluxo}] há dados depois do último mês publicado ({mes:02d}/{ano})")
    exp = dados.get("export")
    if exp is not None and not exp.empty:
        ano = int(exp["ano"].max())             # dois últimos anos: o atual pode ter só janeiro
        ultimo = exp[(exp["ano"] >= ano - 1) & (exp["produto"] == "banana")]
        if ultimo["kg"].sum() <= 0:
            erros.append(f"exportação de banana zerada em {ano - 1}–{ano}")
        else:                                   # banana exportada custa da ordem de US$ 0,1 a 3 por kg
            preco = ultimo["fob"].sum() / ultimo["kg"].sum()
            if not 0.05 <= preco <= 5:
                erros.append(f"preço médio de exportação implausível em {ano - 1}–{ano}: US$ {preco:.2f}/kg")
    if erros:
        raise ErroValidacao("; ".join(erros))


def validar_caged(dados: dict):
    """Checagens do Novo CAGED antes de publicar (dados = saída de transform.caged.agregar)."""
    erros = []
    m = dados["brasil"]["mensal"]
    pub = [i for i, v in enumerate(m["adm"]) if v is not None]
    if not pub or sum(m["adm"][i] for i in pub) <= 0:
        erros.append("nenhuma admissão no período")
    if any(v is not None and v < 0 for v in m["adm"] + m["desl"]):
        erros.append("admissões ou desligamentos negativos em algum mês (exclusões maiores que o declarado)")
    n = sum(m["sal_n"][i] for i in pub)
    if n > 0:                                      # salário de admissão no campo: da ordem de 1 a 3 salários mínimos
        medio = sum(m["sal_soma"][i] for i in pub) / n
        if not 800 <= medio <= 6000:
            erros.append(f"salário médio de admissão implausível: R$ {medio:.0f}")
    soma_ufs = sum(sum(v for v in u["mensal"]["adm"] if v) for u in dados["ufs"].values())
    if soma_ufs > sum(m["adm"][i] for i in pub):
        erros.append("a soma dos estados passa o total do Brasil")
    if erros:
        raise ErroValidacao("; ".join(erros))
