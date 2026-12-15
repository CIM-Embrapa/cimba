// Formatação de números e datas (pt-BR). O front só FORMATA; os cálculos vêm prontos do pipeline.
const cache = new Map();
function formatador(d) {
  if (!cache.has(d)) cache.set(d, new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
  return cache.get(d);
}
export const nf = (v, d = 0) => (v == null || Number.isNaN(v) ? '—' : formatador(d).format(v));
/** Número curto para legendas e eixos: 1.234.567 -> "1,2 mi"; 45.300 -> "45k"; abaixo de 10 mil, o número inteiro. */
export function compacto(v, d = 0) {
  if (v == null || Number.isNaN(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e6) return `${nf(v / 1e6, a >= 1e7 ? 0 : 1)} mi`;
  if (a >= 1e4) return `${nf(v / 1e3, a >= 1e5 ? 0 : 1)}k`;
  return nf(v, d);
}
export const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
export const pct = (v) => (v == null ? null : `${nf(Math.abs(v), 1)}%`);
export const ultimos = (lista, n) => (n > 0 ? lista.slice(-n) : lista);
export const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
