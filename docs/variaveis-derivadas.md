# Variáveis derivadas — levantamento a partir do protótipo (Figma)

Base: protótipo no Figma (página "Telas", lida em 30/11/2026) × planilha de referências (versão de 30/11/2026). "Primárias" = linhas da aba Referências.

## Mercado Interno (Brasil, estado, município e polo) — SIDRA 1613
| Derivada | Cálculo | Onde aparece |
|---|---|---|
| Produtividade (t/ha) | quantidade (t) ÷ área colhida (ha) | KPI, comparativo, seletor, tabela |
| Produtividade do polo/UF | Σ quantidade ÷ Σ área colhida (não média das produtividades) | telas Brasil e polo |
| Agregados do polo | Σ área, Σ quantidade, Σ VBP dos municípios da aba Polos | tela de polo, "Principais regiões" |
| Agregados por UF | Σ por estado | mapa por estado |
| Variação anual (%) | X_t ÷ X_t−1 − 1 (área, produtividade, volume, VBP) | KPIs |
| Índice base 100 | X_t ÷ X_(t−15) × 100 | "Evolução da área e do volume" |
| Rankings | ordenação de municípios (no polo e no Brasil, top 15) e classificação polo × "fora dos polos" | barras do polo, mapa de bolhas |
| Conversões de unidade | t → mil t; mil R$ → R$ milhões | KPIs, tabelas |
| Classes do mapa | faixas (ex.: quintis) de cada métrica | mapas coropléticos |

## Mercado Externo — Exportações e Importações (Comex Stat)
| Derivada | Cálculo | Onde aparece |
|---|---|---|
| Preço médio (US$/t) | valor FOB ÷ volume (t), total e por produto | KPI, "Panorama dos produtos" |
| Totais anuais | Σ dos meses (valor, volume) | KPIs, barras |
| Volume em mil t | kg ÷ 1.000.000 | KPIs, volume por produto |
| Variação anual (%) | valor, volume, preço | KPIs |
| Agregação por produto/país/via | Σ por grupo (produto = grupo de NCM) | filtros, barras, panorama |
| Produto que "paga mais"/"maior volume" | máximo do preço médio / do volume entre produtos | panorama |

## Mercado Externo — Mundo (FAOSTAT)
| Derivada | Cálculo | Onde aparece |
|---|---|---|
| Produtividade mundial, continentes e países | produção ÷ área colhida (Σ/Σ nos agregados) | KPI, linhas, colunas |
| Conversões | t → mi t; ha → mi ha | KPIs |
| Variação anual (%) | produção, área, produtividade | KPIs |
| Posição do Brasil | ranking dos países por produção | KPI |
| Participação no comércio mundial (%) | volume do país ÷ volume mundial; "Outros" = 100% − top 5 | pizzas exportadores/importadores |
| Variação do volume exportado/importado | último ano disponível ÷ ano anterior − 1, por continente, Mundo e Brasil | "Desempenho quantitativo" |

## Mercado de Trabalho (CAGED e SEBRAE)
| Derivada | Cálculo | Onde aparece |
|---|---|---|
| Saldo de empregos | admissões − desligamentos (anual = Σ meses) | KPI, colunas |
| Variação anual (%) | saldo, admissões, salário | KPIs |
| Salário deflacionado | nominal × (índice IGP-DI da data-base ÷ índice do período) | seletor deflacionado × nominal |
| Perfil sexo × raça-cor | % de cada célula no total, % por sexo, totais de linha e coluna | gráfico cruzado |
| Faixas etárias de 5 anos | agrupar idades em 15–19 … 65–70 | colunas por idade |
| Conversão | pessoas → mil pessoas | idade, escolaridade |

## Cotação (CEPEA e CEAGESP) e custos
| Derivada | Cálculo | Onde aparece |
|---|---|---|
| Preço em R$/kg | R$/cx ÷ kg por caixa (aba Conversões) | todas as telas de preço |
| Preço semanal / mensal | média dos preços do período (CEAGESP diário → semana; ambos → mês) | KPIs semanais, gráfico mensal |
| Média Brasil | média entre polos/praças (simples ou ponderada — a definir) | "Média de preços" |
| Variação semanal (%) | P_s ÷ P_s−1 − 1 | KPI, colunas (26 semanas) |
| Número-índice IGP-DI | encadear a variação mensal (%) em índice | base para deflação |
| Preço deflacionado (real) | nominal × IGP-DI(out/2026) ÷ IGP-DI(t) | seletor, projeção "preço real" |
| Inflação em 12 meses | Π(1 + i_m) − 1 dos últimos 12 meses | KPI |
| Envelope histórico | mín, média e máx por semana/mês do ano, últimos 3 anos | envelope |
| Fator sazonal mensal | média do mês ÷ média anual (ou decomposição sazonal) | sazonalidade, KPI do mês |
| Projeção 1 e 2 semanas + IC 80% | modelo (ETS/ARIMA) sobre o preço real | KPIs e gráfico de projeção (Cotação e polo) |
| Variação da projeção (%) | projeção ÷ preço atual − 1 | KPIs |
