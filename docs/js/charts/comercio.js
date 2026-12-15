// Gráficos das telas Mercado Externo · Exportações e Importações Brasileiras (Comex Stat).
import { iniciar, aviso, TEXTO, GRADE, pontaFinal, ajustarLegenda } from './base.js';
import { COR } from '../config-site.js';
import { nf, escapar } from '../formatadores.js';

const GRAFITE = '#454444';
const AZUL_CLARO = '#a3ccee';
export const COR_VIA = { 'Marítima': COR.azulMedio, 'Rodoviária': COR.verde, 'Aérea': COR.banana, 'Fluvial': AZUL_CLARO, 'Outras': '#c9ced6' };
/** Número com `dec` casas; valor positivo que arredondaria para zero vira "<0,1" (ou "<1"). */
export function rotulo(v, dec) {
  if (v == null) return '—';
  const minimo = 10 ** -dec;
  return v > 0 && v < minimo / 2 ? `<${nf(minimo, dec)}` : nf(v, dec);
}
// Ano mais recente primeiro (ordem da legenda do protótipo)
export const COR_ANOS = [COR.verde, COR.azulMedio, '#f5a033', COR.banana, '#8e8e8d'];

/**
 * Barras horizontais empilhadas: valor por país, cada pedaço é uma via.
 * linhas = [{ pais, partes: [valor por via] }] (maior primeiro); un = { div, dec, rotulo }.
 */
export function desenharPaisesVias(id, linhas, vias, un) {
  const g = iniciar(id);
  if (!g) return;
  if (!linhas.length) return aviso(id, 'Sem registros para a combinação escolhida.');
  const ordem = [...linhas].reverse();                        // ECharts desenha de baixo para cima
  const totais = ordem.map((l) => l.partes.reduce((a, b) => a + b, 0) / un.div);
  g.setOption({
    animation: false,
    grid: { left: 8, right: 52, top: 6, bottom: 6, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (p) => {
        const l = ordem[p[0].dataIndex];
        const partes = vias.map((v, k) => [v, l.partes[k]]).filter(([, x]) => x > 0)
          .map(([v, x]) => `<span style="color:${COR_VIA[v]}">●</span> ${v}: ${rotulo(x / un.div, un.dec)}`).join('<br>');
        return `<b>${escapar(l.pais)}</b> · ${rotulo(totais[p[0].dataIndex], un.dec)} ${un.curto || un.rotulo}<br>${partes}`;
      } },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', data: ordem.map((l) => l.pais), axisTick: { show: false }, axisLine: { show: false },
      axisLabel: { ...TEXTO, color: GRAFITE, fontSize: 12 } },
    series: vias.map((v, k) => ({
      name: v, type: 'bar', stack: 'total', barWidth: 18, itemStyle: { color: COR_VIA[v] || '#c9ced6' },
      data: ordem.map((l) => l.partes[k] / un.div),
      // o rótulo do total vai na última via (fica na ponta da barra)
      label: k === vias.length - 1 ? { show: true, position: 'right', ...TEXTO, color: GRAFITE, fontWeight: 700,
        formatter: (p) => rotulo(totais[p.dataIndex], un.dec) } : { show: false },
    })),
  }, true);
}

/** Barras verticais de volume por produto; o maior em azul-escuro, os demais em azul-claro. itens = [{nome, valor}] */
export function desenharVolumeProdutos(id, itens, un) {
  const g = iniciar(id);
  if (!g) return;
  if (!itens.some((i) => i.valor > 0)) return aviso(id, 'Sem registros para a combinação escolhida.');
  const maior = Math.max(...itens.map((i) => i.valor));
  g.setOption({
    animation: false,
    grid: { left: 40, right: 12, top: 28, bottom: 40 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
      valueFormatter: (v) => `${nf(v, un.dec)} ${un.curto || un.rotulo}` },
    xAxis: { type: 'category', data: itens.map((i) => i.nome), axisTick: { show: false },
      // quebra nomes longos em duas linhas (celular): "Banana-/da-terra", "Purê/de banana"
      axisLabel: { ...TEXTO, interval: 0, lineHeight: 13,
        formatter: (v) => (v.length <= 10 ? v : v.replace(/[\s-](?=\S)/, (s) => (s === '-' ? '-\n' : '\n'))) },
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', axisLabel: { ...TEXTO, formatter: (v) => nf(v, 0) }, splitLine: GRADE },
    series: [{ type: 'bar', barMaxWidth: 48,
      data: itens.map((i) => ({ value: i.valor, itemStyle: { color: i.valor === maior ? COR.azul : AZUL_CLARO } })),
      label: { show: true, position: 'top', ...TEXTO, color: GRAFITE, fontWeight: 700, formatter: (p) => rotulo(p.value, un.dec) } }],
  }, true);
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/** Uma linha por ano (jan–dez). series = [{ ano, dados: [12 valores ou null] }], mais recente primeiro. */
export function desenharMensal(id, series, un) {
  const g = iniciar(id);
  if (!g) return;
  if (!series.some((s) => s.dados.some((v) => v > 0))) return aviso(id, 'Sem registros para a combinação escolhida.');
  g.setOption({
    animation: false,
    color: series.map((_, k) => COR_ANOS[k % COR_ANOS.length]),
    legend: { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { ...TEXTO, color: GRAFITE, fontSize: 12 } },
    grid: { left: 44, right: 18, top: 40, bottom: 26 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '—' : `${nf(v, un.dec)} ${un.curto || un.rotulo}`) },
    xAxis: { type: 'category', data: MESES, boundaryGap: false, axisTick: { show: false }, axisLabel: TEXTO,
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', scale: true, axisLabel: { ...TEXTO, formatter: (v) => nf(v, un.dec) }, splitLine: GRADE },
    series: series.map((s, k) => {
      const cor = COR_ANOS[k % COR_ANOS.length];
      let u = s.dados.length - 1;
      while (u > 0 && s.dados[u] == null) u -= 1;
      return { name: String(s.ano), type: 'line', data: s.dados, symbol: 'none', connectNulls: false, z: 10 - k,
        lineStyle: { width: k === 0 ? 2.6 : 1.8, color: cor }, itemStyle: { color: cor },
        markPoint: pontaFinal(cor, MESES[u], s.dados[u]) };
    }),
  }, true);
  ajustarLegenda(g, series.map((s) => String(s.ano)));
}
