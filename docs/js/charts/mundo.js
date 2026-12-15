// Gráficos da tela Mercado Externo · Mundo (FAOSTAT). Mesmo padrão visual dos gráficos do Mercado Interno.
import { iniciar, aviso, TEXTO, GRADE, pontaFinal, ajustarLegenda } from './base.js';
import { COR } from '../config-site.js';
import { nf, escapar } from '../formatadores.js';

export const CINZA = '#8e8e8d';
export const GRAFITE = '#454444';
const BAIXA = '#c0392b';                     // status/baixa do design system
const LEGENDA = { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { ...TEXTO, color: GRAFITE, fontSize: 12 } };
const sinal = (v, d = 1) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${nf(Math.abs(v), d)}%`);

/** Linhas com um ponto no último valor. series = [{ nome, dados, cor }]. */
export function desenharLinhas(id, anos, series, { decimais = 1, unidade = '' } = {}) {
  const g = iniciar(id);
  if (!g) return;
  const validas = series.filter((s) => s.dados && s.dados.some((v) => v != null));
  if (!validas.length) return aviso(id, 'Sem dados para o período escolhido.');
  g.setOption({
    animation: false,
    color: validas.map((s) => s.cor),
    legend: LEGENDA,
    grid: { left: 44, right: 18, top: 40, bottom: 26 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '—' : `${nf(v, decimais)} ${unidade}`) },
    xAxis: { type: 'category', data: anos, boundaryGap: false, axisTick: { show: false }, axisLabel: TEXTO,
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', axisLabel: { ...TEXTO, formatter: (v) => nf(v, decimais) }, splitLine: GRADE },
    series: validas.map((s) => {
      let u = s.dados.length - 1;
      while (u > 0 && s.dados[u] == null) u -= 1;
      return { name: s.nome, type: 'line', data: s.dados, symbol: 'none', connectNulls: false,
        lineStyle: { width: 2.2, color: s.cor }, itemStyle: { color: s.cor }, markPoint: pontaFinal(s.cor, anos[u], s.dados[u]) };
    }),
  }, true);
  ajustarLegenda(g, validas.map((s) => s.nome));
}

/** Barras verticais de rendimento (t/ha) por país; o Brasil em amarelo (destaque). */
export function desenharProdutividadePaises(id, itens) {
  const g = iniciar(id);
  if (!g) return;
  if (!itens || !itens.length) return aviso(id, 'Sem dados de rendimento por país.');
  // Celular (Figma "Mobile · Mundo"): barras horizontais, um país por linha, com o nome à esquerda.
  const el = document.getElementById(id);
  const deitado = matchMedia('(max-width: 640px)').matches;
  el.style.height = deitado ? `${itens.length * 26 + 16}px` : '';
  g.resize();
  const categorias = { type: 'category', data: itens.map((i) => i.nome), axisTick: { show: false },
    axisLabel: { ...TEXTO, interval: 0, ...(deitado ? { color: GRAFITE, fontSize: 11,
      rich: { b: { fontWeight: 700, color: '#000', fontSize: 11 } },
      formatter: (v) => (itens.find((i) => i.nome === v)?.brasil ? `{b|${v}}` : v) } : {}) },
    axisLine: { show: !deitado, lineStyle: { color: '#e6e6e6' } }, inverse: deitado };
  const valores = { type: 'value', axisLabel: { ...TEXTO, show: !deitado }, splitLine: { ...GRADE, show: !deitado } };
  g.setOption({
    animation: false,
    grid: deitado ? { left: 4, right: 40, top: 4, bottom: 4, containLabel: true } : { left: 40, right: 16, top: 28, bottom: 30 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (p) => { const i = itens[p[0].dataIndex];
        return `<b>${escapar(i.nome)}</b><br>${nf(i.produtividade, 1)} t/ha<br>Produção: ${nf(i.producao_mil_t, 0)} mil t`; } },
    xAxis: deitado ? valores : categorias,
    yAxis: deitado ? categorias : valores,
    series: [{ type: 'bar', barMaxWidth: deitado ? 16 : 42,
      data: itens.map((i) => ({ value: i.produtividade, itemStyle: { color: i.brasil ? COR.banana : COR.verde } })),
      label: { show: true, position: deitado ? 'right' : 'top', ...TEXTO, color: GRAFITE, fontWeight: 700, formatter: (p) => nf(p.value, 1) } }],
  }, true);
}

const CORES_ROSCA = [COR.verde, COR.azulMedio, COR.banana, COR.verdeClaro, COR.azul];

/** Rosca de participação (%) + legenda em lista ao lado. itens = [{nome, pct}] com "Outros" por último. */
export function desenharRosca(idGrafico, idLegenda, itens) {
  const leg = document.getElementById(idLegenda);
  const g = iniciar(idGrafico);
  if (!g) return;
  if (!itens || !itens.length) { if (leg) leg.innerHTML = ''; return aviso(idGrafico, 'Sem dados de comércio.'); }
  const cor = (i, nome) => (nome === 'Outros' ? CINZA : CORES_ROSCA[i % CORES_ROSCA.length]);
  const lider = itens[0];
  const pequena = g.getWidth() < 200;   // rosca menor no celular
  g.setOption({
    animation: false,
    tooltip: { trigger: 'item', formatter: (p) => `${escapar(p.name)}: ${nf(p.value, 1)}%` },
    graphic: [
      { type: 'text', left: 'center', top: '40%', style: { text: `${nf(lider.pct, 0)}%`, font: `700 ${pequena ? 22 : 30}px Roboto, sans-serif`, fill: '#000', textAlign: 'center' } },
      { type: 'text', left: 'center', top: '58%', style: { text: lider.nome, font: `${pequena ? 11 : 13}px Roboto, sans-serif`, fill: GRAFITE, textAlign: 'center' } },
    ],
    series: [{ type: 'pie', radius: ['56%', '92%'], center: ['50%', '50%'], startAngle: 90, label: { show: false },
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      data: itens.map((i, k) => ({ name: i.nome, value: i.pct, itemStyle: { color: cor(k, i.nome) } })) }],
  }, true);
  if (leg) {
    leg.innerHTML = itens.map((i, k) => `<li><i style="background:${cor(k, i.nome)}"></i><span>${escapar(i.nome)}</span>
      <b>${nf(i.pct, 0)}%</b></li>`).join('');
  }
}

/**
 * Barras de variação (%) com verde para alta e vermelho para queda.
 * Regiões com base muito pequena (< 0,1% do mundo no ano anterior) não definem a escala:
 * se passarem do limite, a barra é cortada no limite e o rótulo mostra o valor real com "*".
 * Devolve a lista de nomes cortados (para a nota de rodapé).
 */
export function desenharDesempenho(id, itens) {
  const g = iniciar(id);
  if (!g) return [];
  if (!itens || !itens.length) { aviso(id, 'Sem dados de comércio.'); return []; }
  const baseMundo = (itens.find((i) => i.nome === 'Mundo') || {}).anterior || 0;
  const pequena = (i) => baseMundo > 0 && (i.anterior || 0) < baseMundo * 0.001;
  const referencia = itens.filter((i) => i.var_pct != null && !pequena(i)).map((i) => Math.abs(i.var_pct));
  const limite = Math.max(3, Math.ceil((Math.max(0, ...referencia) * 1.25) / 2) * 2);
  const cortados = [];
  const dados = itens.map((i) => {
    const v = i.var_pct;
    if (v == null) return { value: null };
    const corta = Math.abs(v) > limite;
    if (corta) cortados.push(i);
    return { value: corta ? Math.sign(v) * limite : v, real: v, corta, itemStyle: { color: v < 0 ? BAIXA : COR.verde },
      label: { position: v < 0 ? 'bottom' : 'top' } };   // rótulo fora da barra, no lado dela
  });
  g.setOption({
    animation: false,
    grid: { left: 44, right: 16, top: 26, bottom: 30 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (p) => { const i = itens[p[0].dataIndex]; const fmt = (x) => (x == null ? '—' : nf(x, 0));
        return `<b>${escapar(i.nome)}</b><br>${sinal(i.var_pct)}<br><span style="color:${CINZA}">${fmt(i.anterior)} → ${fmt(i.atual)}</span>`; } },
    xAxis: { type: 'category', data: itens.map((i) => i.nome), axisTick: { show: false },
      axisLabel: { ...TEXTO, interval: 0, fontSize: g.getWidth() < 500 ? 9.5 : TEXTO.fontSize },   // 10px no celular (Figma)
      axisLine: { onZero: true, lineStyle: { color: GRAFITE } } },
    yAxis: { type: 'value', min: -limite, max: limite, axisLabel: { ...TEXTO, formatter: (v) => `${nf(v, 0)}%` }, splitLine: GRADE },
    series: [{ type: 'bar', barMaxWidth: 34, data: dados,
      label: { show: true, ...TEXTO, color: GRAFITE, fontWeight: 700,
        formatter: (p) => (p.data.real == null ? '' : `${sinal(p.data.real)}${p.data.corta ? '*' : ''}`) } }],
  }, true);
  return cortados;
}
