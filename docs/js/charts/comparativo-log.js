import { iniciar, aviso, TEXTO, GRADE } from './base.js';
import { METRICAS } from '../config-site.js';
import { nf } from '../formatadores.js';

const ORDEM = ['area_destinada', 'area_colhida', 'produtividade', 'quantidade_mil_t', 'vbp_milhoes'];

/**
 * Versão mobile do comparativo (Figma "Mobile · Mercado Interno"): barras horizontais em HTML,
 * comprimento proporcional ao log10 do valor, com rótulo acima e valor à direita.
 */
export function comparativoBarrasHTML(kpis) {
  const itens = ORDEM.map((k) => ({ v: kpis[k]?.valor, m: METRICAS[k] })).filter((i) => i.v > 0);
  if (!itens.length) return '<div class="aviso-grafico">Dados indisponíveis.</div>';
  const maxLog = Math.max(...itens.map((i) => Math.log10(Math.max(i.v, 1))), 1);
  return itens.map(({ v, m }) => `<div class="comp-item">
      <div class="comp-topo"><span>${m.rotulo}</span><b>${nf(v, m.decimais)} ${m.unidade}</b></div>
      <div class="comp-trilho"><i style="width:${Math.max(2, (Math.log10(Math.max(v, 1)) / maxLog) * 100)}%;background:${m.cor}"></i></div>
    </div>`).join('');
}

/** Barras em escala logarítmica comparando as métricas do último ano. kpis = bloco "kpis" do JSON. */
export function desenharComparativo(id, kpis) {
  const g = iniciar(id);
  if (!g) return;
  const itens = ORDEM.map((k) => ({ k, v: kpis[k]?.valor, m: METRICAS[k] })).filter((i) => i.v > 0);
  if (!itens.length) return aviso(id, 'Dados indisponíveis.');
  g.setOption({
    animation: false,
    grid: { left: 64, right: 12, top: 24, bottom: 28 },
    tooltip: { trigger: 'item', formatter: (p) => `${p.name}<br><b>${nf(p.value, p.data.m.decimais)}</b> ${p.data.m.unidade}` },
    xAxis: { type: 'category', data: itens.map((i) => i.m.rotulo), axisTick: { show: false }, axisLabel: { ...TEXTO, interval: 0 },
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'log', min: 1, logBase: 10, axisLabel: { ...TEXTO, formatter: (v) => nf(v, 0) }, splitLine: GRADE },
    series: [{
      type: 'bar', barWidth: 48,
      data: itens.map((i) => ({ value: i.v, m: i.m, itemStyle: { color: i.m.cor, borderRadius: [3, 3, 0, 0] } })),
      label: { show: true, position: 'top', fontWeight: 700, fontSize: 11, color: '#3a3a3a',
        formatter: (p) => nf(p.value, p.data.m.decimais) },
    }],
  }, true);
}
