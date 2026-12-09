import { nf } from '../formatadores.js';

/** Tabela de resumo. colunas = [{ rotulo, chave, decimais }]; linhas = [{ ... }] (a 1ª coluna é texto). */
export function tabelaResumo(destino, colunas, linhas) {
  const el = document.getElementById(destino);
  if (!el) return;
  el.innerHTML = `<div class="tabela-rolagem"><table class="tabela">
    <thead><tr>${colunas.map((c) => `<th scope="col">${c.rotulo}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map((l) => `<tr>${colunas.map((c, i) =>
      `<td>${i === 0 ? l[c.chave] : nf(l[c.chave], c.decimais ?? 0)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>
  <p class="dica-rolagem so-mobile">Arraste para o lado para ver todas as colunas →</p>`;
}
