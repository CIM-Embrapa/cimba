import { nf, pct } from '../formatadores.js';

/**
 * Tabela de resumo. colunas = [{ rotulo, chave, decimais }]; linhas = [{ ... }] (a 1ª coluna é texto).
 * Se a linha trouxer `var_<chave>` (variação % sobre o ano anterior), o número ganha um marcador ▲ / ▼.
 * `ocultasNoCelular` = quantas linhas do fim ficam escondidas no celular (botão "Mostrar os últimos N anos").
 */
export function tabelaResumo(destino, colunas, linhas, { ocultasNoCelular = 0, rotuloMais = '' } = {}) {
  const el = document.getElementById(destino);
  if (!el) return;
  const marcador = (v) => (v == null ? '' : ` <span class="tendencia ${v < 0 ? 'baixa' : v > 0 ? 'alta' : 'igual'}" title="${v < 0 ? '−' : v > 0 ? '+' : ''}${pct(v)} vs. ano anterior" aria-label="${v < 0 ? 'queda' : v > 0 ? 'alta' : 'estável'} de ${pct(v)} em relação ao ano anterior">${v < 0 ? '▼' : v > 0 ? '▲' : '●'}</span>`);
  const corte = linhas.length - ocultasNoCelular;
  el.innerHTML = `<div class="tabela-rolagem"><table class="tabela">
    <thead><tr>${colunas.map((c) => `<th scope="col">${c.rotulo}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map((l, r) => `<tr${ocultasNoCelular && r >= corte ? ' class="extra-celular"' : ''}>${colunas.map((c, i) =>
      `<td>${i === 0 ? l[c.chave] : `${nf(l[c.chave], c.decimais ?? 0)}${marcador(l[`var_${c.chave}`])}`}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>
  ${ocultasNoCelular ? `<button type="button" class="ver-mais so-mobile" data-mais>${rotuloMais || 'Mostrar mais anos'}</button>` : ''}
  <p class="dica-rolagem so-mobile">Arraste para o lado para ver todas as colunas →</p>`;
  const botao = el.querySelector('[data-mais]');
  botao?.addEventListener('click', () => {
    const aberto = el.classList.toggle('mostrar-tudo');
    botao.textContent = aberto ? 'Mostrar menos anos ↑' : (rotuloMais || 'Mostrar mais anos');
  });
}
