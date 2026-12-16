import openpyxl
from pipeline.transform import conab


def test_ler_junta_as_abas_de_um_local_e_avisa_inconsistencia(tmp_path):
    wb = openpyxl.Workbook()
    wb.active.title = "Índice"
    for ano, fixo, etapa in ((2025, 10, "ETAPA: IMPLANTAÇÃO"), (2024, 99, "ETAPA: PRODUÇÃO")):
        ws = wb.create_sheet(f"B. Prata-Bom Jesus Lapa-BA-{ano}")
        ws.append([etapa])
        ws.append(["CUSTO VARIÁVEL  (A+B+C = D)", 100])
        ws.append(["CUSTO FIXO (E+F=G)", fixo])
        ws.append(["CUSTO OPERACIONAL  (D+G = H) ", 110])
    arq = tmp_path / "custos.xlsx"
    wb.save(arq)
    locais, avisos = conab.ler(arq)
    assert locais[0]["id"] == "ba-bom-jesus-da-lapa-prata"
    assert [(a["ano"], a["operacional"], a["etapa"]) for a in locais[0]["anos"]] == [
        (2024, 110.0, None), (2025, 110.0, "implantação")]
    assert len(avisos) == 1 and "2024" in avisos[0]
