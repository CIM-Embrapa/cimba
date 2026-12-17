// Gráficos da tela Cotação.
import { iniciar, aviso, ajustarLegenda, TEXTO, GRADE, pontaFinal } from './base.js';
import { COR } from '../config-site.js';
import { nf, escapar } from '../formatadores.js';

export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const CORES_VARIEDADE = { nanica: COR.verde, 'prata-ana': COR.azulMedio, 'prata-litoral': COR.banana, pacova: COR.verdeClaro };

/** "2026-03" -> "mar/26" */
export const mesCurto = (m) => `${MESES[Number(m.slice(5, 7)) - 1].toLowerCase()}/${m.slice(2, 4)}`;

const reais = (v) => (v == null ? '—' : `R$ ${nf(v, 2)}/kg`);
const eixoX = (dados, extra = {}) => ({ type: 'category', data: dados, axisTick: { show: false }, axisLabel: TEXTO,
  axisLine: { lineStyle: { color: '#e6e6e6' } }, ...extra });
const eixoY = (formatter, extra = {}) => ({ type: 'value', scale: true, axisLabel: { ...TEXTO, formatter }, splitLine: GRADE, ...extra });
const legenda = (nomes) => ({ data: nomes, top: 0, left: 0, itemWidth: 8, itemHeight: 8, icon: 'circle', itemGap: 14,
  textStyle: { ...TEXTO, fontSize: 12, color: '#454444' } });
const GRADE_PADRAO = { left: 44, right: 16, top: 16, bottom: 26 };

/** Última posição com valor (para o pontinho final). */
const ultimo = (lista) => lista.reduce((u, v, i) => (v == null ? u : i), -1);
const ponta = (cor, x, dados) => (ultimo(dados) < 0 ? {} : { markPoint: pontaFinal(cor, x[ultimo(dados)], dados[ultimo(dados)]) });

/** Uma linha por variedade, preço mensal. */
export function desenharTipologias(id, meses, series) {
  const g = iniciar(id);
  if (!g) return;
  const x = meses.map(mesCurto);
  const nomes = series.map((s) => s.nome);
  g.setOption({
    animation: false, legend: legenda(nomes), grid: { ...GRADE_PADRAO },
    tooltip: { trigger: 'axis', valueFormatter: reais },
    xAxis: eixoX(x, { boundaryGap: false }),
    yAxis: eixoY((v) => nf(v, 1)),
    series: series.map((s) => ({ name: s.nome, type: 'line', data: s.dados, symbol: 'circle', symbolSize: 7, showSymbol: s.dados.filter((v) => v != null).length < 3,
      lineStyle: { width: 2.2, color: CORES_VARIEDADE[s.id] }, itemStyle: { color: CORES_VARIEDADE[s.id] },
      ...ponta(CORES_VARIEDADE[s.id], x, s.dados) })),
  }, true);
  ajustarLegenda(g, nomes, { itemGap: 14 });
}

export const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro',
  'novembro', 'dezembro'];
// Ano mais recente em amarelo e mais grosso (o mesmo amarelo do Envelope histórico); anos anteriores em tons de azul
const COR_RADAR = ['#e0a800', '#1f5fa8', '#8fbbe6'];
const LARGURA_RADAR = [3.2, 2.2, 2.2];

/**
 * Radar de preço: o preço de cada mês, um ano contra o outro.
 * anos = [{ ano, dados: [12 valores] }], do mais recente ao mais antigo.
 * parcial = { ano, mes (0-11), ate: 'dd/mm' } quando o último mês do ano mais recente ainda não terminou.
 * Meses sem cotação aparecem como um traço pontilhado ligando os vizinhos (a linha cheia só cobre o que foi cotado).
 */
export function desenharRadar(id, anos, parcial = null) {
  const g = iniciar(id);
  if (!g) return;
  const nome = (a) => (parcial && a.ano === parcial.ano ? `${a.ano} (até ${parcial.ate})` : String(a.ano));
  const nomes = anos.map(nome);
  const curto = g.getWidth() < 500;
  const variacao = (v, ant) => (v == null || ant == null ? '' : ` <span style="color:${v < ant ? '#c0392b' : '#00773d'}">${v < ant ? '▼' : '▲'} ${nf(Math.abs((v / ant - 1) * 100), 1)}%</span>`);
  g.setOption({
    animation: false, legend: { ...legenda(nomes), selectedMode: false }, grid: { ...GRADE_PADRAO, right: 34 },
    tooltip: {
      trigger: 'axis',
      formatter: (p) => {
        const i = p[0].dataIndex;
        const linhas = anos.map((a, k) => `<span style="color:${COR_RADAR[k % 3]}">●</span> ${a.ano}: ${reais(a.dados[i])}${
          k + 1 < anos.length ? variacao(a.dados[i], anos[k + 1].dados[i]) : ''}`);
        const aviso = parcial && i === parcial.mes ? `<br><i>${anos[0].ano}: mês parcial, dados até ${parcial.ate}</i>` : '';
        return `<b>${MESES_LONGOS[i]}</b><br>${linhas.join('<br>')}${aviso}${anos.length > 1 ? '<br><span style="color:#8e8e8d">variação contra o ano anterior</span>' : ''}`;
      },
    },
    xAxis: eixoX(MESES_LONGOS, { boundaryGap: false, axisLabel: { ...TEXTO, interval: 0, fontSize: curto ? 9.5 : 11,
      formatter: (m) => (curto ? m.slice(0, 3) : m) } }),
    yAxis: eixoY((v) => nf(v, 1)),
    series: anos.flatMap((a, i) => [
      // por baixo: traço pontilhado que atravessa os meses sem cotação
      { name: `${nome(a)} · lacunas`, type: 'line', data: a.dados, connectNulls: true, symbol: 'none', silent: true, z: 1,
        lineStyle: { width: 1.6, type: 'dotted', color: COR_RADAR[i % 3] }, tooltip: { show: false } },
      { name: nome(a), type: 'line', data: a.dados, symbol: 'circle', symbolSize: 4, showSymbol: false, z: 2 + (anos.length - i),
        lineStyle: { width: LARGURA_RADAR[i % 3], color: COR_RADAR[i % 3] }, itemStyle: { color: COR_RADAR[i % 3] },
        ...ponta(COR_RADAR[i % 3], MESES_LONGOS, a.dados) },
    ]),
  }, true);
  ajustarLegenda(g, nomes, { itemGap: 14 });
}

/** Faixa mín–máx e média de cada mês; com anos anteriores, também a linha do ano atual. */
export function desenharEnvelope(id, env) {
  const g = iniciar(id);
  if (!g) return;
  const nomes = ['Faixa mín–máx', 'Média', ...(env.atual ? [String(env.ano_atual)] : [])];
  const linha = (name, data, extra) => ({ name, type: 'line', data, symbol: 'none', ...extra });
  const faixa = { symbol: 'none', stack: 'faixa', stackStrategy: 'all', tooltip: { show: false } };
  g.setOption({
    animation: false, legend: legenda(nomes), grid: { ...GRADE_PADRAO },
    tooltip: {
      trigger: 'axis',
      formatter: (p) => {
        const i = p[0].dataIndex;
        if (env.media[i] == null && env.atual?.[i] == null) return `${MESES[i]}: sem cotação`;
        const atual = env.atual ? `<br>${env.ano_atual}: ${reais(env.atual[i])}` : '';
        return `<b>${MESES[i]}</b><br>Máximo: ${reais(env.max[i])}<br>Média: ${reais(env.media[i])}<br>Mínimo: ${reais(env.min[i])}${atual}`;
      },
    },
    xAxis: eixoX(MESES, { boundaryGap: false }),
    yAxis: eixoY((v) => nf(v, 1)),
    series: [
      { ...faixa, type: 'line', data: env.min, lineStyle: { width: 0 } },
      { ...faixa, type: 'line', name: 'Faixa mín–máx', itemStyle: { color: COR.banana }, lineStyle: { width: 0 },
        data: env.max.map((v, i) => (v == null ? null : v - env.min[i])), areaStyle: { color: COR.banana, opacity: 0.22 } },
      linha('Média', env.media, { lineStyle: { width: 1.8, type: 'dashed', color: COR.azul }, itemStyle: { color: COR.azul } }),
      ...(env.atual ? [linha(String(env.ano_atual), env.atual, { lineStyle: { width: 2.6, color: '#e0a800' },
        itemStyle: { color: '#e0a800' }, ...ponta('#e0a800', MESES, env.atual) })] : []),
    ],
  }, true);
  ajustarLegenda(g, nomes, { itemGap: 14 });
}

/** Barras de variação semanal: verde sobe, vermelho cai. semanas = [[data ISO, %]]. */
export function desenharVariacao(id, semanas) {
  const g = iniciar(id);
  if (!g) return;
  if (!semanas.some(([, v]) => v != null)) return aviso(id, 'Sem cotações em semanas seguidas para calcular a variação.');
  const x = semanas.map(([d]) => d.split('-').reverse().slice(0, 2).join('/'));
  g.setOption({
    animation: false, grid: { ...GRADE_PADRAO },
    tooltip: { trigger: 'axis', formatter: ([p]) => `Semana de ${escapar(p.name)}: ${p.value == null || p.value === '-'
      ? 'sem comparação' : `${p.value > 0 ? '+' : ''}${nf(p.value, 1)}%`}` },
    xAxis: eixoX(x),
    yAxis: eixoY((v) => `${nf(v, 0)}%`, { scale: false }),
    series: [{ type: 'bar', barMaxWidth: 14, data: semanas.map(([, v]) => (v == null ? null
      : { value: v, itemStyle: { color: v < 0 ? '#c0392b' : COR.verde } })) }],
  }, true);
}

export function desenharMedia(id, meses, valores) {
  const g = iniciar(id);
  if (!g) return;
  const x = meses.map(mesCurto);
  g.setOption({
    animation: false, grid: { ...GRADE_PADRAO },
    tooltip: { trigger: 'axis', valueFormatter: reais },
    xAxis: eixoX(x, { boundaryGap: false }),
    yAxis: eixoY((v) => nf(v, 1)),
    series: [{ type: 'line', data: valores, symbol: 'circle', symbolSize: 4, showSymbol: x.length < 3,
      lineStyle: { width: 2.4, color: COR.azul }, itemStyle: { color: COR.azul }, ...ponta(COR.azul, x, valores) }],
  }, true);
}

export function desenharSazonalidade(id, fatores) {
  const g = iniciar(id);
  if (!g) return;
  g.setOption({
    animation: false, grid: { ...GRADE_PADRAO },
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? 'sem cotação' : nf(v, 2)) },
    xAxis: eixoX(MESES, { boundaryGap: false }),
    yAxis: eixoY((v) => nf(v, 1)),
    series: [{ type: 'line', data: fatores, symbol: 'circle', symbolSize: 4, showSymbol: false,
      lineStyle: { width: 2.4, color: COR.azulMedio }, itemStyle: { color: COR.azulMedio },
      areaStyle: { color: COR.azulMedio, opacity: 0.14, origin: 'start' }, ...ponta(COR.azulMedio, MESES, fatores),
      markLine: { silent: true, symbol: 'none', label: { show: false }, lineStyle: { color: '#8e8e8d', type: 'dashed', width: 1 },
        data: [{ yAxis: 1 }] } }],
  }, true);
}
