import { iniciar, aviso, TEXTO, GRADE } from './base.js';
import { METRICAS } from '../config-site.js';
import { nf, compacto } from '../formatadores.js';

const ORDEM = ['area_destinada', 'area_colhida', 'produtividade', 'quantidade_mil_t', 'vbp_milhoes'];
// Áreas em mil hectares (k ha): valor ÷ 1000, com 1 casa decimal. As demais métricas ficam como estão.
const EM_MIL_HA = ['area_destinada', 'area_colhida'];
const itensDe = (valores) => ORDEM.map((k) => {
  const m = METRICAS[k];
  return EM_MIL_HA.includes(k)
    ? { k, v: valores[k] == null ? null : valores[k] / 1000, m: { ...m, unidade: 'k ha', decimais: 1 } }
    : { k, v: valores[k], m };
}).filter((i) => i.v != null && i.v > 0);

/**
 * Versão mobile do comparativo: barras horizontais em HTML, comprimento proporcional ao valor (escala linear,
 * em nível). Rótulo acima e valor à direita. valores = { chave: número } do ano (ou da média do período).
 */
export function comparativoBarrasHTML(valores) {
  const itens = itensDe(valores);
  if (!itens.length) return '<div class="aviso-grafico">Dados indisponíveis.</div>';
  const max = Math.max(...itens.map((i) => i.v));
  return itens.map(({ v, m }) => `<div class="comp-item">
      <div class="comp-topo"><span>${m.rotulo}</span><b>${nf(v, m.decimais)} ${m.unidade}</b></div>
      <div class="comp-trilho"><i style="width:${Math.max(1, (v / max) * 100)}%;background:${m.cor}"></i></div>
    </div>`).join('');
}

/** Barras do comparativo das variáveis, em escala LINEAR (níveis, sem logaritmo). valores = { chave: número }. */
export function desenharComparativo(id, valores) {
  const g = iniciar(id);
  if (!g) return;
  const itens = itensDe(valores);
  if (!itens.length) return aviso(id, 'Dados indisponíveis.');
  g.setOption({
    animation: false,
    grid: { left: 64, right: 12, top: 24, bottom: 28 },
    tooltip: { trigger: 'item', formatter: (p) => `${p.name}<br><b>${nf(p.value, p.data.m.decimais)}</b> ${p.data.m.unidade}` },
    xAxis: { type: 'category', data: itens.map((i) => i.m.rotulo), axisTick: { show: false }, axisLabel: { ...TEXTO, interval: 0 },
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', min: 0, axisLabel: { ...TEXTO, formatter: (v) => compacto(v) }, splitLine: GRADE },
    series: [{
      type: 'bar', barWidth: 48,
      data: itens.map((i) => ({ value: i.v, m: i.m, itemStyle: { color: i.m.cor, borderRadius: [3, 3, 0, 0] } })),
      label: { show: true, position: 'top', fontWeight: 700, fontSize: 11, color: '#3a3a3a',
        formatter: (p) => nf(p.value, p.data.m.decimais) },
    }],
  }, true);
}
