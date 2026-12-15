import { nf, pct } from '../formatadores.js';

/**
 * Cartões de KPI.
 * defs = [{ chave, rotulo, unidade, decimais, decimaisPequenos? }] (decimaisPequenos vale para valores abaixo de 100); dados = bloco "kpis" ({ ano, <chave>: {valor, var_pct} }).
 * A variação é sempre mostrada como "vs. <ano anterior>". Para "Todo o período", dados pode trazer
 * { rotulo: 'média 2001–2025', semVariacao: 'texto' } no lugar do ano e da comparação.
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
    const texto = v != null ? `<b>${seta} ${pct(v)}</b> vs. ${dados.ano - 1}` : (dados.semVariacao || 'sem variação disponível');
    return `<div class="cartao kpi">
      <div class="rotulo">${d.rotulo} ${dados.rotulo ?? dados.ano}</div>
      <div class="valor">${nf(k.valor, d.decimaisPequenos != null && Math.abs(k.valor) < 100 ? d.decimaisPequenos : d.decimais)}<small>${d.unidade}</small></div>
      <div class="variacao ${sentido}">${texto}</div>
    </div>`;
  }).join('');
}
