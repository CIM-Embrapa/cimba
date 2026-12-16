import { iniciar, aviso } from './base.js';
import { AVISO_MALHA } from './mapa-uf.js';
import { COR_POLO, COR_FORA_DOS_POLOS, POLOS } from '../config-site.js';
import { nf, escapar } from '../formatadores.js';

export const RANKING_CURTO = 10;   // no celular, o ranking mostra 10 e um botão "Ver os N municípios"
const corDe = (m) => (m.polo ? COR_POLO[m.polo] || COR_FORA_DOS_POLOS : COR_FORA_DOS_POLOS);

/**
 * Mapa de bolhas + ranking. municipios = [{ nome, uf, polo, lon, lat, valor }] já ordenados (maior primeiro);
 * unidade/decimais = como mostrar `valor`. Requer a malha já registrada.
 * Devolve nada; liga hover do ranking às bolhas e os botões + / −.
 */
export function desenharBolhas({ idMapa, idRanking, idLegenda, municipios, malhaOk, unidade = 'mil t', decimais = 1 }) {
  const rank = document.getElementById(idRanking);
  const max = Math.max(...municipios.map((m) => m.valor || 0), 1);
  if (rank) {
    rank.innerHTML = municipios.map((m, i) => `
      <li data-i="${i}"${i >= RANKING_CURTO ? ' class="extra"' : ''}>
        <span class="pos">${i + 1}</span><span class="ponto" style="background:${corDe(m)}"></span>
        <span class="nome">${escapar(m.nome)}${m.uf ? ` · ${m.uf}` : ''}</span>
        <span class="barra"><i style="width:${((m.valor || 0) / max) * 100}%;background:${corDe(m)}"></i></span>
        <span class="num">${nf(m.valor, decimais)}</span>
      </li>`).join('');
  }
  const leg = document.getElementById(idLegenda);
  if (leg) {
    const usados = POLOS.filter((p) => municipios.some((m) => m.polo === p.slug));
    leg.innerHTML = usados.map((p) => `<span><i style="background:${p.cor}"></i>${escapar(p.nome)}</span>`).join('')
      + (municipios.some((m) => !m.polo) ? `<span><i style="background:${COR_FORA_DOS_POLOS}"></i>Fora dos polos monitorados</span>` : '')
      + '<small>Tamanho da bolha proporcional ao valor do município</small>';
  }

  const g = iniciar(idMapa);
  if (!g) return;
  if (!malhaOk) return aviso(idMapa, AVISO_MALHA);
  const comCoord = municipios.map((m, i) => ({ ...m, i })).filter((m) => m.lon != null && m.lat != null);
  const k = 46 / Math.sqrt(max);
  let zoom = 1;
  // No celular o mapa não captura o toque (senão a página não rola); arrastar só depois de aproximar com +.
  const celular = matchMedia('(max-width: 640px)').matches;
  const roam = () => (!celular ? true : zoom > 1 ? 'move' : false);
  const cursor = () => document.getElementById(idMapa).classList.toggle('arrastavel', !!roam());
  cursor();
  g.setOption({
    animation: false,
    tooltip: { trigger: 'item', formatter: (p) => (p.data ? `${escapar(p.data.nome)}${p.data.uf ? ` · ${p.data.uf}` : ''}<br><b>${nf(p.data.valor, decimais)} ${unidade}</b>` : '') },
    geo: { map: 'br-uf', roam: roam(), zoom, layoutCenter: ['50%', '52%'], layoutSize: '96%', aspectScale: 1,
      itemStyle: { areaColor: '#f4faf8', borderColor: '#00773d', borderWidth: 0.5 }, emphasis: { disabled: true }, silent: false },
    series: [{
      type: 'scatter', coordinateSystem: 'geo', zlevel: 2,
      symbolSize: (v) => Math.max(12, Math.sqrt(v[2]) * k),
      data: comCoord.map((m) => ({ ...m, value: [m.lon, m.lat, m.valor],
        itemStyle: { color: corDe(m), opacity: 0.88, borderColor: '#fff', borderWidth: 2 } })),
      label: { show: true, position: 'right', formatter: (p) => p.data.nome, fontSize: 10, color: '#3a3a3a',
        backgroundColor: 'rgba(255,255,255,.85)', padding: [2, 5], borderRadius: 3 },
      emphasis: { scale: 1.12, label: { show: true } },
    }],
  }, true);

  const botoes = document.querySelectorAll(`[data-zoom-alvo="${idMapa}"]`);
  botoes.forEach((b) => { b.onclick = () => {
    const voltar = b.dataset.zoom === '0';
    zoom = voltar ? 1 : Math.min(8, Math.max(1, zoom * (b.dataset.zoom === '+' ? 1.5 : 1 / 1.5)));
    g.setOption({ geo: { zoom, roam: roam(), ...(voltar && { center: null }) } });
    cursor();
  }; });
  g.off('georoam');
  g.on('georoam', () => { zoom = g.getOption().geo[0].zoom; });

  // ligação ranking <-> mapa
  const pos = (i) => comCoord.findIndex((m) => m.i === i);
  rank?.querySelectorAll('li').forEach((li) => {
    const i = Number(li.dataset.i);
    li.onmouseenter = () => { li.classList.add('destaque'); const d = pos(i); if (d >= 0) g.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: d }); };
    li.onmouseleave = () => { li.classList.remove('destaque'); const d = pos(i); if (d >= 0) g.dispatchAction({ type: 'downplay', seriesIndex: 0, dataIndex: d }); };
  });
  g.off('mouseover'); g.off('mouseout');
  g.on('mouseover', (p) => { if (p.seriesType === 'scatter') rank?.querySelector(`li[data-i="${p.data.i}"]`)?.classList.add('destaque'); });
  g.on('mouseout', (p) => { if (p.seriesType === 'scatter') rank?.querySelector(`li[data-i="${p.data.i}"]`)?.classList.remove('destaque'); });
}
