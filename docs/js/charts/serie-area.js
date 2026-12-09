import { iniciar, aviso, TEXTO, GRADE, pontaFinal } from './base.js';
import { COR } from '../config-site.js';
import { nf } from '../formatadores.js';

/** Série histórica em área (uma métrica). */
export function desenharSerie(id, anos, valores, { decimais = 0, unidade = '', cor = COR.verde } = {}) {
  const g = iniciar(id);
  if (!g) return;
  if (!anos?.length) return aviso(id, 'Dados indisponíveis.');
  let u = valores.length - 1;
  while (u > 0 && valores[u] == null) u -= 1;
  g.setOption({
    animation: false,
    grid: { left: 56, right: 18, top: 14, bottom: 26 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => `${nf(v, decimais)} ${unidade}` },
    xAxis: { type: 'category', data: anos, boundaryGap: false, axisTick: { show: false }, axisLabel: TEXTO,
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', scale: true, axisLabel: { ...TEXTO, formatter: (v) => nf(v, decimais) }, splitLine: GRADE },
    series: [{ type: 'line', data: valores, symbol: 'none', connectNulls: false, lineStyle: { width: 2.4, color: cor },
      areaStyle: { color: cor, opacity: 0.14 }, markPoint: pontaFinal(cor, anos[u], valores[u]) }],
  }, true);
}
