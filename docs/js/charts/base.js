// Utilidades comuns aos gráficos (ECharts carregado por <script> na página).
const instancias = new Set();
window.addEventListener('resize', () => instancias.forEach((g) => g.resize()));

export const TEXTO = { fontFamily: 'Roboto, sans-serif', fontSize: 11, color: '#8e8e8d' };
export const GRADE = { lineStyle: { color: '#f0f0f0' } };

/** Mostra uma mensagem no lugar do gráfico (dado ausente, biblioteca indisponível...). */
export function aviso(id, texto) {
  const el = document.getElementById(id);
  if (!el) return null;
  const antiga = typeof echarts !== 'undefined' ? echarts.getInstanceByDom(el) : null;
  if (antiga) { instancias.delete(antiga); antiga.dispose(); }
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

/** Pontinho no último valor de uma série de linha. */
export function pontaFinal(cor, xUltimo, yUltimo) {
  return { symbol: 'circle', symbolSize: 8, itemStyle: { color: cor }, label: { show: false },
    data: [{ coord: [xUltimo, yUltimo] }], animation: false, silent: true };
}
