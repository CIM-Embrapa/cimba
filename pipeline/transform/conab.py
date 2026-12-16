"""Planilha "Série histórica - custos - banana" da Conab: uma aba por local e ano ("B. Prata-Brazópolis-MG-2025").
O layout das linhas muda ao longo dos anos; os totais são achados pelo nome e o valor é o primeiro número
à direita (R$ por hectare)."""
import re
import openpyxl
from .cepea import slug

ABA = re.compile(r"^B\. (Terra|Prata|Caturra)-(.+)-([A-Z]{2})-(\d{4})$")
MUNICIPIOS = {"Bom Jesus Lapa": "Bom Jesus da Lapa", "A. Chaves": "Alfredo Chaves", "D. Martins": "Domingos Martins",
              "M. do Sul": "Morrinhos do Sul", "T. Cachoeiras": "Três Cachoeiras", "J. Machado": "Jacinto Machado"}


def total(linhas: list, nome: str) -> float | None:
    for linha in linhas:
        for i, celula in enumerate(linha):
            if isinstance(celula, str) and " ".join(celula.split()).upper().startswith(nome):
                return next((float(v) for v in linha[i + 1:] if isinstance(v, (int, float))), None)
    return None


def etapa(linhas: list) -> str | None:
    """"Implantação" quando a aba não se refere ao bananal em produção (o custo não é comparável)."""
    texto = " ".join(str(c) for linha in linhas[:12] for c in linha if isinstance(c, str)).upper()
    return "implantação" if re.search(r"ETAPA[^A-Z]*IMPLANTA", texto) else None


def ler(arquivo) -> tuple[list, list]:
    """Devolve (locais, avisos). Cada local: variedade, municipio, uf e anos = [{ano, operacional, ...}]."""
    pasta = openpyxl.load_workbook(arquivo, data_only=True)
    locais, avisos = {}, []
    for aba in pasta.worksheets:
        m = ABA.match(aba.title.strip())
        if not m:
            if aba.title.strip() != "Índice":
                avisos.append(f"aba ignorada: {aba.title}")
            continue
        variedade, municipio, uf, ano = m.groups()
        municipio = MUNICIPIOS.get(municipio, municipio)
        linhas = [list(l) for l in aba.iter_rows(max_row=100, max_col=12, values_only=True)]
        custo = {k: total(linhas, n) for k, n in (("variavel", "CUSTO VARI"), ("fixo", "CUSTO FIXO"),
                                                  ("operacional", "CUSTO OPERACIONAL"))}
        if custo["operacional"] is None:
            raise ValueError(f"{aba.title}: sem a linha de custo operacional")
        if None not in custo.values() and abs(custo["variavel"] + custo["fixo"] - custo["operacional"]) > 1:
            avisos.append(f"{aba.title}: custo variável + fixo difere do operacional na planilha original")
        local = locais.setdefault((uf, municipio, variedade), {
            "id": slug(f"{uf}-{municipio}-{variedade}"), "uf": uf, "municipio": municipio,
            "variedade": variedade, "anos": []})
        local["anos"].append({"ano": int(ano), "etapa": etapa(linhas), **custo})
    for local in locais.values():
        local["anos"].sort(key=lambda a: a["ano"])
    return [locais[k] for k in sorted(locais, key=lambda k: (k[0], slug(k[1]), k[2]))], avisos
