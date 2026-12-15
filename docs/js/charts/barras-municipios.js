import { iniciar, aviso, TEXTO } from './base.js';
import { nf, escapar } from '../formatadores.js';

/** Barras horizontais: municípios do polo, do maior para o menor. itens = [{ nome, valor }] (já ordenado; valor null = sem dado). */
export function desenharBarrasMunicipios(id, itens, { cor, decimais = 0, unidade = '' }) {
  const g = iniciar(id);
  if (!g) return;
  if (!itens.length) return aviso(id, 'Sem dados de municípios para este polo.');
  g.resize();
  const lista = [...itens].reverse();   // o eixo y do ECharts começa por baixo
  g.setOption({
    animation: false,
    grid: { left: 8, right: 64, top: 6, bottom: 6, containLabel: true },
    tooltip: { trigger: 'item', formatter: (p) => `${escapar(p.name)}<br><b>${p.data.sem ? 'sem dado' : nf(p.value, decimais)}</b>${p.data.sem ? '' : ` ${unidade}`}` },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', data: lista.map((i) => i.nome), axisTick: { show: false }, axisLine: { show: false },
      axisLabel: { ...TEXTO, color: '#454444', fontSize: 12, interval: 0 } },
    series: [{ type: 'bar', barWidth: 18, data: lista.map((i) => ({ value: i.valor ?? 0, sem: i.valor == null })),
      itemStyle: { color: cor, borderRadius: [0, 3, 3, 0] },
      label: { show: true, position: 'right', fontWeight: 700, fontSize: 12, color: '#3a3a3a',
        formatter: (p) => (p.data.sem ? '—' : nf(p.value, decimais)) } }],
  }, true);
}
