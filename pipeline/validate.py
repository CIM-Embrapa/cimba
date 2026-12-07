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
