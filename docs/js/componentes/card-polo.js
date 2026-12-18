import { escapar, nf } from '../formatadores.js';
import { mapaSatelite } from './mapa-satelite.js';

/**
 * Card "Conheça o polo" (Figma 514:644). dados = { nome, apresentacao, n_municipios, ano, area, producao }.
 * Os indicadores População, IDHM e Principal variedade do Figma entram quando houver fonte de dados.
 */
export function cardConhecaPolo({ nome, apresentacao, nMunicipios, estab, ano, area, producao }) {
  const ind = (rotulo, valor, un = '') => `<div class="ind-polo"><span>${escapar(rotulo)}</span><b>${escapar(valor)}${un ? ` <small>${escapar(un)}</small>` : ''}</b></div>`;
  return `<section class="cartao card-polo" id="c-polo">
    <div class="card-polo-mapa">
      <div class="mapa-polo" id="mapa-polo"></div>
      <p class="fonte">Imagem de satélite (Esri) e contornos municipais (IBGE)</p>
    </div>
    <div class="card-polo-texto">
      <p class="sobrancelha">APRESENTAÇÃO DO POLO</p>
      <h2>Polo ${escapar(nome)}</h2>
      <p class="texto">${escapar(apresentacao || '')}</p>
      <div class="inds-polo">
        ${ind('Municípios', nf(nMunicipios))}
        ${estab ? ind(`Estabelecimentos com banana · ${estab.ano}`, nf(estab.estabelecimentos)) : ''}
        ${ano && area != null ? ind(`Área plantada · ${ano}`, nf(area), 'ha') : ''}
        ${ano && producao != null ? ind(`Produção · ${ano}`, nf(producao, producao < 100 ? 1 : 0), 'mil t') : ''}
      </div>
      <p class="fonte">Fonte: IBGE (PAM, Censo Agropecuário 2017 e malhas municipais). Dados reprocessados pelo CIMBA.</p>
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
