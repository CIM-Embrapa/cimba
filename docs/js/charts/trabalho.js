// Gráficos da tela Mercado de Trabalho (Novo CAGED).
import { iniciar, aviso, TEXTO, GRADE, pontaFinal } from './base.js';
import { nf, escapar } from '../formatadores.js';

export const COR_SALARIO = '#001f47';      // azul/900
export const COR_MAPA_SALARIO = '#4a96d2'; // azul/500
const COR_POSITIVO = '#00773d';
const COR_NEGATIVO = '#c0392b';
// Valor zero (dado existe, mas é 0): faixa cinza rente à linha do zero, para não parecer "sem dado".
const COR_ZERO = '#8c96a0';
const ALTURA_ZERO = 5;

const estreito = (g) => g.getWidth() < 480;
/** No celular os anos viram "20", "21"... (Figma). */
const rotuloAno = (g) => (v) => (estreito(g) ? String(v).slice(2, 4) + String(v).slice(4) : String(v));

/** Salário médio por ano (linha com área). anos = rótulos ("2026*" no ano parcial). */
export function desenharSalario(id, anos, valores) {
  const g = iniciar(id);
  if (!g) return;
  if (!valores.some((v) => v != null)) return aviso(id, 'Sem salários de admissão no período.');
  let u = valores.length - 1;
  while (u > 0 && valores[u] == null) u -= 1;
  g.setOption({
    animation: false,
    grid: { left: 52, right: 16, top: 14, bottom: 26 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '—' : `R$ ${nf(v)}`) },
    xAxis: { type: 'category', data: anos, boundaryGap: false, axisTick: { show: false },
      axisLabel: { ...TEXTO, formatter: rotuloAno(g) }, axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', scale: true, axisLabel: { ...TEXTO, formatter: (v) => nf(v) }, splitLine: GRADE },
    series: [{ type: 'line', data: valores, symbol: 'none', lineStyle: { width: 2.4, color: COR_SALARIO },
      areaStyle: { color: COR_SALARIO, opacity: 0.08 }, markPoint: pontaFinal(COR_SALARIO, anos[u], valores[u]) }],
  }, true);
}

/** Saldo anual (barras verdes/vermelhas). parcial = índice do ano incompleto (mais claro) ou -1. */
export function desenharSaldo(id, anos, saldos, parcial = -1) {
  const g = iniciar(id);
  if (!g) return;
  if (!saldos.some((v) => v != null)) return aviso(id, 'Sem movimentações no período.');
  const maior = Math.max(...saldos.map((v) => Math.abs(v || 0)), 1);
  g.setOption({
    animation: false,
    grid: { left: 52, right: 12, top: 14, bottom: 26 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (p) => `${p[0].name}${p[0].dataIndex === parcial ? ' (parcial)' : ''}<br><b>${p[0].value > 0 ? '+' : ''}${nf(p[0].value)} vagas</b>` },
    xAxis: { type: 'category', data: anos, axisTick: { show: false }, axisLabel: { ...TEXTO, formatter: rotuloAno(g) },
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', min: -maior, max: maior, axisLabel: { ...TEXTO, formatter: (v) => nf(v) }, splitLine: GRADE },
    series: [{ type: 'bar', barMaxWidth: 30, barMinHeight: ALTURA_ZERO,
      data: saldos.map((v, i) => ({ value: v,
        itemStyle: { color: v === 0 ? COR_ZERO : v < 0 ? COR_NEGATIVO : COR_POSITIVO, opacity: i === parcial ? 0.45 : 1 } })) }],
  }, true);
}

/** Admitidos por faixa de idade (colunas, desktop). */
export function desenharIdade(id, faixas, valores) {
  const g = iniciar(id);
  if (!g) return;
  if (!valores.some((v) => v > 0)) return aviso(id, 'Sem admissões no período.');
  g.setOption({
    animation: false,
    grid: { left: 44, right: 8, top: 14, bottom: 26 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (p) => { const v = p[0].value; const total = valores.reduce((s, x) => s + x, 0);
        return `${escapar(p[0].name)}<br><b>${nf(v)}</b> pessoas · ${nf(total ? (v / total) * 100 : 0, 1)}% do total`; } },
    xAxis: { type: 'category', data: faixas, axisTick: { show: false }, axisLabel: { ...TEXTO, interval: 0, fontSize: 10.5 },
      axisLine: { lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', axisLabel: { ...TEXTO, formatter: (v) => nf(v) }, splitLine: GRADE },
    series: [{ type: 'bar', barMaxWidth: 34, barMinHeight: ALTURA_ZERO,
      data: valores.map((v) => ({ value: v, itemStyle: { color: v === 0 ? COR_ZERO : COR_POSITIVO } })) }],
  }, true);
}

/** Barras horizontais em HTML (escolaridade; idade no celular). */
export function barrasHTML(nomes, valores) {
  const max = Math.max(...valores, 1);
  return nomes.map((n, i) => `<span class="nome">${escapar(n)}</span>
    <span class="trilho"><i class="barra verde lider${valores[i] ? '' : ' zero'}" style="width:${(valores[i] / max) * 100}%"></i><b>${nf(valores[i])}</b></span>`).join('');
}

/** Card "Perfil dos admitidos": sexo e raça-cor × sexo. p = sexo_raca[ano] (ou somado). */
export function perfilHTML(p, racas, rotuloTotal, nota = '') {
  const [h, m] = p.sexo;
  const total = h + m;
  if (!total) return '<p class="aviso-grafico">Sem admissões no período.</p>';
  const ph = (h / total) * 100;
  const linhas = racas.map((r, i) => ({ nome: r, h: p.homens[i], m: p.mulheres[i], t: p.homens[i] + p.mulheres[i] }));
  const totalRaca = linhas.reduce((s, l) => s + l.t, 0) || 1;
  const pctTxt = (v, d = 0) => `${nf(v, d)}%`;
  const dentro = (v, t) => (t && v / t >= 0.12 ? pctTxt((v / t) * 100) : '');
  return `
    <div class="perfil-sexo">
      <h3>Por sexo</h3>
      <div class="barra-sexo" role="img" aria-label="Homens ${pctTxt(ph)}, mulheres ${pctTxt(100 - ph)}">
        <i class="h" style="width:${ph}%"></i><i class="m" style="width:${100 - ph}%"></i></div>
      <div class="perfil-numeros">
        <div><span class="leg h">Homens</span><strong>${pctTxt(ph)}</strong><small>${nf(h)} pessoas</small></div>
        <div><span class="leg m">Mulheres</span><strong>${pctTxt(100 - ph)}</strong><small>${nf(m)} pessoas</small></div>
      </div>
      <p class="perfil-total so-desktop">${escapar(rotuloTotal)}</p>
    </div>
    <div class="perfil-raca">
      <h3>Por raça-cor e sexo</h3>
      <div class="raca-cab so-desktop"><span></span><span class="legenda-sexo"><span class="leg h">Homens</span><span class="leg m">Mulheres</span></span>
        <span>% do total</span><span>Total</span></div>
      ${linhas.map((l) => `<div class="raca-linha">
        <span class="nome">${escapar(l.nome)}</span>
        <span class="barra-raca">${l.t ? `<i class="h" style="width:${(l.h / l.t) * 100}%">${dentro(l.h, l.t)}</i><i class="m" style="width:${(l.m / l.t) * 100}%">${dentro(l.m, l.t)}</i>` : ''}</span>
        <b class="pct">${pctTxt((l.t / totalRaca) * 100, 1)}<span class="so-mobile"> do total</span></b>
        <span class="tot"><span class="so-mobile"> · </span>${nf(l.t)}</span>
      </div>`).join('')}
      ${nota ? `<p class="perfil-nota">${escapar(nota)}</p>` : ''}
      <p class="perfil-total so-mobile">${escapar(rotuloTotal)}</p>
    </div>`;
}
