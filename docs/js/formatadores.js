// Formatação de números e datas (pt-BR). O front só FORMATA; os cálculos vêm prontos do pipeline.
const cache = new Map();
function formatador(d) {
  if (!cache.has(d)) cache.set(d, new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
  return cache.get(d);
}
export const nf = (v, d = 0) => (v == null || Number.isNaN(v) ? '—' : formatador(d).format(v));
export const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
export const pct = (v) => (v == null ? null : `${nf(Math.abs(v), 1)}%`);
export const ultimos = (lista, n) => (n > 0 ? lista.slice(-n) : lista);
export const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
