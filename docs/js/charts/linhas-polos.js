import { iniciar, aviso, TEXTO, GRADE, pontaFinal, ajustarLegenda } from './base.js';
import { COR_POLO } from '../config-site.js';
import { nf } from '../formatadores.js';

/** Uma linha por polo (volume em mil t). polos = lista de polos-serie.json; recorte já aplicado em anos/valores. */
export function desenharLinhasPolos(id, anos, polos) {
  const g = iniciar(id);
  if (!g) return;
  if (!anos.length || !polos.length) return aviso(id, 'Dados indisponíveis.');
  const ordenados = [...polos].sort((a, b) => (b.valores.at(-1) ?? 0) - (a.valores.at(-1) ?? 0));
  const series = ordenados.map((p) => {
    const cor = COR_POLO[p.slug] || '#8e8e8d';
    let u = p.valores.length - 1;
    while (u > 0 && p.valores[u] == null) u -= 1;
    return { name: p.nome, type: 'line', data: p.valores, symbol: 'none', lineStyle: { width: 2.2, color: cor },
      itemStyle: { color: cor }, markPoint: pontaFinal(cor, anos[u], p.valores[u]) };
  });
  g.setOption({
    animation: false,
    color: series.map((s) => s.itemStyle.color),
    legend: { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, itemGap: 18,
      textStyle: { ...TEXTO, color: '#454444', fontSize: 12 } },
    grid: { left: 44, right: 16, top: 56, bottom: 26 },
    tooltip: { trigger: 'axis', order: 'valueDesc', valueFormatter: (v) => `${nf(v, 1)} mil t` },
    xAxis: { type: 'category', data: anos, boundaryGap: false, axisTick: { show: false }, axisLabel: TEXTO,
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', axisLabel: { ...TEXTO, formatter: (v) => nf(v, 0) }, splitLine: GRADE },
    series,
  }, true);
  ajustarLegenda(g, series.map((s) => s.name), { itemGap: 18 });
}
