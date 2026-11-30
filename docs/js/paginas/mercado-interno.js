import { getJSON } from '../api.js';

const COR = { azul: '#004993', verde: '#00773D', medio: '#4A96D2', banana: '#FFCD1C', vermelho: '#C0392B' };
const $ = (id) => document.getElementById(id);
const nf = (v, d = 1) => (v == null ? '—' : new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v));
const graficos = [];

function grafico(id, opcoes) {
  const g = echarts.init($(id));
  g.setOption(opcoes);
  graficos.push(g);
}
window.addEventListener('resize', () => graficos.forEach((g) => g.resize()));

function subnav(polos, ativo) {
  const itens = [{ slug: 'brasil', nome: 'Brasil' }, ...polos.polos];
  $('subnav').innerHTML = itens
    .map((p) => `<a class="chip${p.slug === ativo ? ' ativo' : ''}" href="?polo=${p.slug}">${p.nome}</a>`)
    .join('');
}

function kpis(d) {
  const defs = [
    ['area_colhida', 'Área colhida', 'ha', 0],
    ['quantidade_mil_t', 'Volume produzido', 'mil t', 1],
    ['produtividade', 'Produtividade', 't/ha', 1],
    ['vbp_milhoes', 'Valor da produção', 'R$ milhões', 1],
  ];
  $('kpis').innerHTML = defs.map(([c, rot, un, dec]) => {
    const k = d.kpis[c];
    const v = k.var_pct;
    const cls = v == null ? '' : v < 0 ? 'neg' : 'pos';
    const seta = v == null ? '' : v < 0 ? '▼' : '▲';
    return `<div class="card kpi"><div class="rotulo">${rot} (${d.kpis.ano})</div>
      <div class="valor">${nf(k.valor, dec)} <small>${un}</small></div>
      <div class="var ${cls}">${v == null ? 'sem variação' : `${seta} ${nf(Math.abs(v), 1)}% vs ano anterior`}</div></div>`;
  }).join('');
}

function serieHistorica(d) {
  grafico('grafico-serie', {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 56, right: 56, top: 40, bottom: 70 },
    xAxis: { type: 'category', data: d.anos },
    yAxis: [{ type: 'value', name: 'mil t' }, { type: 'value', name: 't/ha' }],
    dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18 }],
    series: [
      { name: 'Volume (mil t)', type: 'bar', data: d.series.quantidade_mil_t, itemStyle: { color: COR.azul } },
      { name: 'Produtividade (t/ha)', type: 'line', yAxisIndex: 1, data: d.series.produtividade,
        connectNulls: false, symbol: 'none', lineStyle: { color: COR.verde, width: 2 }, itemStyle: { color: COR.verde } },
    ],
  });
}

function indice(d) {
  const i = d.indice_base100;
  if (!i || !i.anos) {
    $('grafico-indice').innerHTML = '<p class="fonte">Sem base válida para o índice.</p>';
    return;
  }
  $('titulo-indice').textContent = `Evolução da área e do volume (base 100 = ${i.ano_base})`;
  grafico('grafico-indice', {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 48, right: 24, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: i.anos },
    yAxis: { type: 'value', scale: true },
    series: [
      { name: 'Área colhida', type: 'line', data: i.area_colhida, symbol: 'none', lineStyle: { color: COR.medio, width: 2 }, itemStyle: { color: COR.medio } },
      { name: 'Volume', type: 'line', data: i.quantidade, symbol: 'none', lineStyle: { color: COR.azul, width: 2 }, itemStyle: { color: COR.azul } },
    ],
  });
}

function ranking(d) {
  const r = d.ranking_municipios;
  if (!r || !r.length) { $('card-ranking').hidden = true; return; }
  const itens = [...r].reverse();
  grafico('grafico-ranking', {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 130, right: 24, top: 10, bottom: 24 },
    xAxis: { type: 'value', name: 'mil t' },
    yAxis: { type: 'category', data: itens.map((m) => m.nome) },
    series: [{ type: 'bar', data: itens.map((m) => m.quantidade_mil_t), itemStyle: { color: COR.verde } }],
  });
}

function tabela(d) {
  const n = d.anos.length;
  const linhas = [];
  for (let k = n - 1; k >= Math.max(0, n - 10); k--) {
    linhas.push(`<tr><td>${d.anos[k]}</td><td>${nf(d.series.area_colhida[k], 0)}</td>
      <td>${nf(d.series.quantidade_mil_t[k], 1)}</td><td>${nf(d.series.produtividade[k], 1)}</td>
      <td>${nf(d.series.vbp_milhoes[k], 1)}</td></tr>`);
  }
  $('tabela').innerHTML = `<thead><tr><th>Ano</th><th>Área colhida (ha)</th><th>Volume (mil t)</th>
    <th>Produtividade (t/ha)</th><th>VBP (R$ milhões)</th></tr></thead><tbody>${linhas.join('')}</tbody>`;
}

async function main() {
  const slug = new URLSearchParams(location.search).get('polo') || 'brasil';
  try {
    const [polos, manifest] = await Promise.all([getJSON('referencia/polos.json'), getJSON('manifest.json')]);
    subnav(polos, slug);
    const caminho = slug === 'brasil' ? 'mercado-interno/brasil.json' : `mercado-interno/polos/${slug}.json`;
    const d = await getJSON(caminho);
    $('titulo').textContent = `Mercado Interno · ${d.meta.titulo}`;
    $('selo-atualizacao').textContent = `Dados IBGE até ${d.meta.ultimo_ano} · atualizado em ${d.meta.atualizado_em.split('-').reverse().join('/')}`;
    $('aviso-demo').hidden = !manifest.demo;
    $('fonte').textContent = `Fonte: ${d.meta.fonte}. Valores nominais do VBP.`;
    kpis(d);
    serieHistorica(d);
    indice(d);
    ranking(d);
    tabela(d);
  } catch (e) {
    const el = $('erro');
    el.hidden = false;
    el.textContent = `Dados indisponíveis no momento. (${e.message})`;
    console.error(e);
  }
}
main();
