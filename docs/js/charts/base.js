// Utilidades comuns aos gráficos (ECharts carregado por <script> na página).
const instancias = new Set();
const ajustes = new Map();   // gráfico -> função que recalcula o espaço da legenda
window.addEventListener('resize', () => instancias.forEach((g) => { g.resize(); ajustes.get(g)?.(); }));

/** Largura de um texto na fonte das legendas (12px Roboto). */
let ctx = null;
const larguraTexto = (t) => {
  ctx = ctx || document.createElement('canvas').getContext('2d');
  ctx.font = '12px Roboto, sans-serif';
  return ctx.measureText(t).width;
};

/**
 * Reserva no topo do gráfico o espaço que a legenda ocupa (no celular ela quebra em várias linhas).
 * Use depois do setOption, com os nomes das séries e o mesmo itemGap da legenda.
 */
export function ajustarLegenda(g, nomes, { itemGap = 10, folga = 18 } = {}) {
  // ECharts: legenda com 5 px de respiro em volta; itemGap vale também entre as linhas; cada linha ~14 px.
  const ajustar = () => {
    const largura = g.getWidth() - 10;
    let linhas = 1; let x = 0;
    nomes.forEach((n) => {
      const w = 8 + 5 + larguraTexto(n);
      if (x > 0 && x + w > largura) { linhas += 1; x = 0; }
      x += w + itemGap;
    });
    g.setOption({ grid: { top: 5 + linhas * 14 + (linhas - 1) * itemGap + folga } });
  };
  ajustes.set(g, ajustar);
  ajustar();
}

/** Num seletor que rola para o lado (celular), traz o botão ativo para a área visível sem mexer na página. */
export function mostrarAbaAtiva(idAbas) {
  const abas = document.getElementById(idAbas);
  const b = abas?.querySelector('[aria-pressed="true"]');
  if (!b || abas.scrollWidth <= abas.clientWidth) return;
  const ra = abas.getBoundingClientRect(); const rb = b.getBoundingClientRect();
  if (rb.left < ra.left) abas.scrollLeft -= ra.left - rb.left + 8;
  else if (rb.right > ra.right) abas.scrollLeft += rb.right - ra.right + 8;
}

/** Gráfico já criado num elemento escondido (aba) precisa ser redimensionado quando aparece. */
export function redimensionar(id) {
  const el = document.getElementById(id);
  const g = el && typeof echarts !== 'undefined' ? echarts.getInstanceByDom(el) : null;
  if (g) { g.resize(); ajustes.get(g)?.(); }
}

export const TEXTO = { fontFamily: 'Roboto, sans-serif', fontSize: 11, color: '#8e8e8d' };
export const GRADE = { lineStyle: { color: '#f0f0f0' } };

/** Mostra uma mensagem no lugar do gráfico (dado ausente, biblioteca indisponível...). */
export function aviso(id, texto) {
  const el = document.getElementById(id);
  if (!el) return null;
  const antiga = typeof echarts !== 'undefined' ? echarts.getInstanceByDom(el) : null;
  if (antiga) { instancias.delete(antiga); ajustes.delete(antiga); antiga.dispose(); }
  el.innerHTML = `<div class="aviso-grafico">${texto}</div>`;
  return null;
}

/** Cria (ou reaproveita) o gráfico de um elemento. Devolve null se o ECharts não carregou. */
export function iniciar(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  if (typeof echarts === 'undefined') return aviso(id, 'Biblioteca de gráficos indisponível. Verifique a conexão.');
  let g = echarts.getInstanceByDom(el);
  if (!g) { el.innerHTML = ''; g = echarts.init(el); }
  instancias.add(g);
  return g;
}

/**
 * Séries históricas não podem ter buracos: devolve só o trecho contínuo (sem valores ausentes) mais longo;
 * em caso de empate, o mais recente. O eixo do gráfico passa a cobrir apenas esse trecho (escala ajustada).
 * Devolve { anos, valores, inicio } (inicio = posição do trecho na lista original).
 */
export function trechoContinuo(anos, valores) {
  let melhor = { ini: 0, fim: -1 }; let ini = null;
  for (let i = 0; i <= valores.length; i += 1) {
    const ok = i < valores.length && valores[i] != null;
    if (ok && ini == null) ini = i;
    if (!ok && ini != null) {
      if (i - ini >= melhor.fim - melhor.ini + 1) melhor = { ini, fim: i - 1 };
      ini = null;
    }
  }
  if (melhor.fim < melhor.ini) return { anos: [], valores: [], inicio: 0 };
  return { anos: anos.slice(melhor.ini, melhor.fim + 1), valores: valores.slice(melhor.ini, melhor.fim + 1), inicio: melhor.ini };
}

/** Pontinho no último valor de uma série de linha. */
export function pontaFinal(cor, xUltimo, yUltimo) {
  return { symbol: 'circle', symbolSize: 8, itemStyle: { color: cor }, label: { show: false },
    data: [{ coord: [xUltimo, yUltimo] }], animation: false, silent: true };
}
