import { iniciar, aviso, TEXTO, GRADE, pontaFinal, ajustarLegenda } from './base.js';
import { COR } from '../config-site.js';
import { nf } from '../formatadores.js';

const SERIES = [
  ['area_destinada', 'Área plantada', COR.verde],
  ['produtividade', 'Rendimento', COR.banana],
  ['quantidade', 'Quantidade produzida', COR.azul],
  ['vbp', 'VBP', COR.azulMedio],
];

/** Linhas de índice base 100. ind = bloco "indice_base100" do JSON. */
export function desenharIndice(id, ind) {
  const g = iniciar(id);
  if (!g) return;
  if (!ind || !ind.anos) return aviso(id, 'Sem base válida para o índice neste recorte.');
  const series = SERIES.filter(([k]) => ind[k]).map(([k, nomeBase, cor]) => {
    const nome = k === 'vbp' && ind.vbp_deflacionado ? 'VBP (real)' : nomeBase;
    const dados = ind[k];
    let u = dados.length - 1;
    while (u > 0 && dados[u] == null) u -= 1;
    return { name: nome, type: 'line', data: dados, symbol: 'none', smooth: false, lineStyle: { width: 2.2, color: cor },
      itemStyle: { color: cor }, markPoint: pontaFinal(cor, ind.anos[u], dados[u]) };
  });
  g.setOption({
    animation: false,
    color: series.map((s) => s.itemStyle.color),
    legend: { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { ...TEXTO, color: '#454444', fontSize: 12 } },
    grid: { left: 40, right: 16, top: 40, bottom: 26 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => nf(v, 1) },
    xAxis: { type: 'category', data: ind.anos, boundaryGap: false, axisTick: { show: false }, axisLabel: TEXTO,
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', scale: true, axisLabel: { ...TEXTO, formatter: (v) => nf(v, 0) }, splitLine: GRADE },
    series,
  }, true);
  ajustarLegenda(g, series.map((s) => s.name));
}
