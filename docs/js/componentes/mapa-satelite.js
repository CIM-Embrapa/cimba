import { escapar } from '../formatadores.js';
import { COR_POLO as CORES_POLOS } from '../config-site.js';

// Mapa com imagem de satélite e contornos municipais (Leaflet). Reutilizável: card do polo e, depois, a aba "Mapa da Banana".
export const COR_POLO = '#4a96d2';       // azul do Figma: cor padrão, se o polo não tiver cor na paleta (config-site.js)
export const COR_VIZINHOS = '#f5c242';   // amarelo do Figma: município de outro polo sem cor na paleta (config-site.js)
export const URL_SATELITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const CREDITO_SATELITE = 'Imagem: Esri, Maxar, Earthstar Geographics';

/**
 * Desenha o mapa em `el`. geo = FeatureCollection de polos-municipios.json; slug = polo em foco (os demais aparecem mais claros, cada um na cor do seu polo).
 * Devolve o mapa Leaflet, ou null se a biblioteca não carregou.
 */
export function mapaSatelite(el, geo, slug, { rotulosAte = 8 } = {}) {
  if (typeof L === 'undefined') { el.innerHTML = '<div class="aviso-grafico">Biblioteca de mapas indisponível. Verifique a conexão.</div>'; return null; }
  const foco = geo.features.filter((f) => f.properties.polo === slug);
  if (!foco.length) { el.innerHTML = '<div class="aviso-grafico">Mapa indisponível para este polo.</div>'; return null; }

  const mapa = L.map(el, { scrollWheelZoom: false, attributionControl: false, zoomSnap: 0.25, minZoom: 5, maxZoom: 14 });
  // Sem o prefixo "Leaflet"; o crédito da imagem (exigido pela Esri) fica pequeno, no canto.
  L.control.attribution({ prefix: false }).addTo(mapa);
  L.tileLayer(URL_SATELITE, { attribution: CREDITO_SATELITE, maxZoom: 14 }).addTo(mapa);

  const estilo = (cor, opac) => ({ color: '#fff', weight: 1, fillColor: cor, fillOpacity: opac });
  const camada = (feicoes, cor, opac, emFoco) => L.geoJSON({ type: 'FeatureCollection', features: feicoes }, {
    style: (f) => estilo(typeof cor === 'function' ? cor(f) : cor, opac),
    onEachFeature: (f, l) => {
      if (emFoco) l.bindTooltip(escapar(f.properties.nome), { permanent: true, direction: 'center', className: 'rot-mapa' });
      else l.bindTooltip(`${escapar(f.properties.nome)} · ${escapar(f.properties.uf)}`, { sticky: true, direction: 'top', className: 'rot-mapa-dica' });
    },
  }).addTo(mapa);

  camada(geo.features.filter((f) => f.properties.polo !== slug), (f) => CORES_POLOS[f.properties.polo] || COR_VIZINHOS, 0.45, false).bringToBack();
  const doPolo = camada(foco, CORES_POLOS[slug] || COR_POLO, 0.6, true);   // cor do polo na paleta do Figma
  mapa.fitBounds(doPolo.getBounds(), { padding: [20, 20] });
  doPolo.eachLayer((l) => l.openTooltip());

  // Polos grandes: nomes só depois de aproximar (1 nível acima do enquadramento inicial).
  let base = mapa.getZoom();
  const grande = foco.length > rotulosAte;
  const alternar = () => { if (grande) mapa.getContainer().classList.toggle('sem-rotulos', mapa.getZoom() < base + 1); };
  mapa.on('zoomend', alternar); alternar();

  // Se o tamanho da caixa mudar (girar o celular, redimensionar), reajusta o mapa e, se ninguém mexeu nele, reenquadra o polo.
  let mexeu = false;
  ['pointerdown', 'wheel', 'keydown'].forEach((ev) => mapa.getContainer().addEventListener(ev, () => { mexeu = true; }, { passive: true }));
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      mapa.invalidateSize();
      if (mexeu) return;
      mapa.fitBounds(doPolo.getBounds(), { padding: [20, 20], animate: false });
      base = mapa.getZoom(); alternar();
    }).observe(el);
  }
  return mapa;
}
