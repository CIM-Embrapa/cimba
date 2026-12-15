import { iniciar, aviso, TEXTO, GRADE, pontaFinal, trechoContinuo } from './base.js';
import { COR } from '../config-site.js';
import { nf } from '../formatadores.js';

/**
 * Série histórica em área (uma métrica). Sem valores ausentes: se a série tiver buracos, mostra o trecho contínuo
 * mais recente e ajusta a escala. destaque = ano a marcar com uma linha vertical (opcional).
 */
export function desenharSerie(id, anosTodos, valoresTodos, { decimais = 0, unidade = '', cor = COR.verde, destaque = null } = {}) {
  const g = iniciar(id);
  if (!g) return;
  const { anos, valores } = trechoContinuo(anosTodos || [], valoresTodos || []);
  if (!anos.length) return aviso(id, 'Dados indisponíveis.');
  const i = destaque == null ? -1 : anos.indexOf(destaque);
  g.setOption({
    animation: false,
    grid: { left: 56, right: 18, top: 14, bottom: 26 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => `${nf(v, decimais)} ${unidade}` },
    xAxis: { type: 'category', data: anos, boundaryGap: false, axisTick: { show: false }, axisLabel: TEXTO,
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', scale: true, axisLabel: { ...TEXTO, formatter: (v) => nf(v, decimais) }, splitLine: GRADE },
    series: [{ type: 'line', data: valores, symbol: 'none', lineStyle: { width: 2.4, color: cor },
      areaStyle: { color: cor, opacity: 0.14 },
      markPoint: pontaFinal(cor, anos[anos.length - 1], valores[valores.length - 1]),
      ...(i >= 0 ? { markLine: { silent: true, symbol: 'none', animation: false, label: { show: false },
        lineStyle: { color: '#001f47', type: 'dashed', width: 1 }, data: [{ xAxis: i }] } } : {}) }],
  }, true);
}
