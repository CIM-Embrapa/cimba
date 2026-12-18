import { escapar, nf } from '../formatadores.js';
import { mapaSatelite } from './mapa-satelite.js';

/**
 * Card "Conheça o polo" (Figma 514:644). dados = { nome, apresentacao, n_municipios, ano, area, producao }.
 */
export function cardConhecaPolo({ nome, apresentacao, nMunicipios, ano, area, producao }) {
  const ind = (rotulo, valor, un = '') => `<div class="ind-polo"><span>${escapar(rotulo)}</span><b>${escapar(valor)}${un ? ` <small>${escapar(un)}</small>` : ''}</b></div>`;
  return `<section class="cartao card-polo" id="c-polo">
    <div class="card-polo-mapa">
      <div class="mapa-polo" id="mapa-polo"></div>
      <p class="fonte">Imagem de satélite (Esri) e contornos municipais (IBGE)</p>
    </div>
    <div class="card-polo-texto">
      <p class="sobrancelha">APRESENTAÇÃO DO POLO</p>
      <h2>Polo ${escapar(nome)}</h2>
      <button type="button" class="botao botao-polo" id="botao-polo" aria-expanded="false" aria-controls="polo-detalhes">
        <span data-rotulo>Conhecer mais sobre o polo</span><i class="seta" aria-hidden="true"></i>
      </button>
      <div class="polo-detalhes" id="polo-detalhes" hidden>
        <p class="texto">${escapar(apresentacao || '')}</p>
        <div class="inds-polo">
          ${ind('Municípios', nf(nMunicipios))}
          ${ano && area != null ? ind(`Área plantada · ${ano}`, nf(area), 'ha') : ''}
          ${ano && producao != null ? ind(`Produção · ${ano}`, nf(producao, producao < 100 ? 1 : 0), 'mil t') : ''}
        </div>
        <p class="fonte">Fonte: IBGE (PAM e malhas municipais). Dados reprocessados pelo CIMBA.</p>
      </div>
    </div>
  </section>`;
}

/** Desenha o mapa dentro do card já inserido na página. */
export function desenharMapaPolo(geo, slug) {
  const el = document.getElementById('mapa-polo');
  if (!el) return null;
  if (!geo) { el.innerHTML = '<div class="aviso-grafico">Mapa indisponível.</div>'; return null; }
  return mapaSatelite(el, geo, slug);
}

/** Liga o botão "Conhecer mais sobre o polo": mostra/oculta o texto e os indicadores (começa recolhido). */
export function ligarBotaoPolo() {
  const botao = document.getElementById('botao-polo');
  const detalhes = document.getElementById('polo-detalhes');
  if (!botao || !detalhes) return;
  botao.addEventListener('click', () => {
    const abrir = detalhes.hidden;
    detalhes.hidden = !abrir;
    botao.setAttribute('aria-expanded', String(abrir));
    botao.querySelector('[data-rotulo]').textContent = abrir ? 'Ocultar informações do polo' : 'Conhecer mais sobre o polo';
  });
}
