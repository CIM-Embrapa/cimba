import { iniciar, aviso, TEXTO } from './base.js';
import { nf, escapar } from '../formatadores.js';

/** Barras horizontais: municípios do polo ordenados pela métrica. itens = [{ nome, valor }] (já ordenado). */
export function desenharBarrasMunicipios(id, itens, { cor, decimais = 0, unidade = '' }) {
  const g = iniciar(id);
  if (!g) return;
  if (!itens.length) return aviso(id, 'Sem dados de municípios para este polo.');
  const lista = [...itens].reverse();   // o eixo y do ECharts começa por baixo
  g.setOption({
    animation: false,
    grid: { left: 8, right: 56, top: 6, bottom: 6, containLabel: true },
    tooltip: { trigger: 'item', formatter: (p) => `${escapar(p.name)}<br><b>${nf(p.value, decimais)}</b> ${unidade}` },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', data: lista.map((i) => i.nome), axisTick: { show: false }, axisLine: { show: false },
      axisLabel: { ...TEXTO, color: '#454444', fontSize: 12 } },
    series: [{ type: 'bar', barWidth: 20, data: lista.map((i) => i.valor),
      itemStyle: { color: cor, borderRadius: [0, 3, 3, 0] },
      label: { show: true, position: 'right', fontWeight: 700, fontSize: 12, color: '#3a3a3a', formatter: (p) => nf(p.value, decimais) } }],
  }, true);
}
