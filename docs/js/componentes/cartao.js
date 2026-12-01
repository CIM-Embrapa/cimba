import { escapar } from '../formatadores.js';

/** HTML de um cartão com título, subtítulo, corpo e fonte. corpo = HTML (ex.: um <div id class="grafico">). */
export function cartao({ titulo, subtitulo = '', corpo = '', fonte = '', id = '' }) {
  return `<section class="cartao"${id ? ` id="${id}"` : ''}>
    <h2>${escapar(titulo)}</h2>
    ${subtitulo ? `<p class="subtitulo" data-sub>${escapar(subtitulo)}</p>` : '<div style="height:10px"></div>'}
    ${corpo}
    ${fonte ? `<p class="fonte">${escapar(fonte)}</p>` : ''}
  </section>`;
}

export const caixaGrafico = (id, alto = false) => `<div id="${id}" class="grafico${alto ? ' alto' : ''}"></div>`;
