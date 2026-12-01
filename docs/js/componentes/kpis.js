import { nf, pct } from '../formatadores.js';

/**
 * Cartões de KPI.
 * defs = [{ chave, rotulo, unidade, decimais }]; dados = bloco "kpis" do JSON ({ ano, <chave>: {valor, var_pct} }).
 */
export function montarKpis(destino, defs, dados) {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'kpis';
  el.innerHTML = defs.map((d) => {
    const k = dados[d.chave] || {};
    const v = k.var_pct;
    const sentido = v == null ? '' : v < 0 ? 'baixa' : 'alta';
    const seta = v == null ? '' : v < 0 ? '▼' : '▲';
    return `<div class="cartao kpi">
      <div class="rotulo">${d.rotulo} ${dados.ano}</div>
      <div class="valor">${nf(k.valor, d.decimais)}<small>${d.unidade}</small></div>
      <div class="variacao ${sentido}">${v == null ? 'sem variação disponível'
        : `<b>${seta} ${pct(v)}</b> vs. ano anterior`}</div>
    </div>`;
  }).join('');
}
