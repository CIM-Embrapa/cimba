import { iniciar, aviso, TEXTO, GRADE } from '../charts/base.js';
import { nf, escapar } from '../formatadores.js';

const VERDE = '#00773d'; const VERMELHO = '#c0392b';
const sinal = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${nf(Math.abs(v), d)}%`;

/**
 * Card "Quem avançou e quem recuou na produção" (Figma): barras horizontais divergentes com os 5 municípios que mais
 * aumentaram e os 5 que mais reduziram a PRÓPRIA produção (variação % sobre o ano anterior).
 * Esta função devolve o corpo do card (legenda, gráfico e, no polo, os destaques laterais);
 * depois de inseri-lo na página, chame desenharAvancouRecuou('g-avanco', res).
 */
export function avancouRecuouHTML(res, { lateral = false } = {}) {
  if (res.semBase) return '<div class="aviso-grafico">Sem ano anterior para comparar. Escolha um ano a partir de 2002 ou “Todo o período”.</div>';
  if (!res.avancaram.length && !res.recuaram.length) return '<div class="aviso-grafico">Sem dados de municípios para este recorte.</div>';
  const maior = res.avancaram[0]; const menor = res.recuaram[0];
  const destaque = (rotulo, i, tom) => (i ? `<div class="destaque-avanco ${tom}"><small>${rotulo}</small><b>${escapar(i.m.n)}</b><strong>${sinal(i.delta)}</strong></div>` : '');
  return `<div class="avanco-legenda"><span><i style="background:${VERDE}"></i>Aumentou a produção</span><span><i style="background:${VERMELHO}"></i>Reduziu a produção</span></div>
    <div class="${lateral ? 'avanco-com-lateral' : ''}">
      <div id="g-avanco" class="grafico alto"></div>
      ${lateral ? `<div class="avanco-lateral">${destaque('Maior avanço', maior, 'verde')}${destaque('Maior recuo', menor, 'vermelho')}
        <p>A variação compara a produção (toneladas) de cada município no ano selecionado com a do ano anterior. Mostra quem mais cresceu e quem mais encolheu, independentemente do tamanho de cada município.</p></div>` : ''}
    </div>
    <p class="avanco-rodape">5 municípios que mais aumentaram e 5 que mais reduziram a produção.</p>`;
}

export function desenharAvancouRecuou(id, res) {
  if (res.semBase || (!res.avancaram.length && !res.recuaram.length)) return;
  const g = iniciar(id);
  if (!g) return;
  const itens = [...res.avancaram, ...[...res.recuaram].reverse()];      // de cima para baixo: maior alta … maior queda
  const max = Math.max(...itens.map((i) => Math.abs(i.delta)), 1);
  const passo = max > 200 ? 200 : max > 60 ? 50 : 5;
  const lim = Math.ceil((max * 1.2) / passo) * passo;
  g.setOption({
    animation: false,
    grid: { left: 8, right: 56, top: 8, bottom: 24, containLabel: true },
    tooltip: { trigger: 'item', formatter: (p) => { const i = itens[p.dataIndex];
      return `<b>${escapar(i.m.n)} · ${i.m.u}</b><br>${sinal(i.delta)}<br>${nf(i.q0, 1)} → ${nf(i.q1, 1)} mil t (${res.anoIni} → ${res.anoFim})`; } },
    xAxis: { type: 'value', min: -lim, max: lim, interval: lim / 2, axisLabel: { ...TEXTO, formatter: (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%` }, splitLine: GRADE },
    yAxis: { type: 'category', inverse: true, data: itens.map((i) => `${i.m.n} · ${i.m.u}`), axisTick: { show: false },
      axisLine: { onZero: false, show: false }, axisLabel: { ...TEXTO, color: '#454444', fontSize: 12, fontWeight: 500, interval: 0 } },
    series: [{ type: 'bar', barWidth: 16,
      data: itens.map((i) => ({ value: i.delta, itemStyle: { color: i.delta < 0 ? VERMELHO : VERDE, borderRadius: i.delta < 0 ? [3, 0, 0, 3] : [0, 3, 3, 0] },
        label: { position: i.delta < 0 ? 'left' : 'right', color: i.delta < 0 ? VERMELHO : VERDE } })),
      label: { show: true, fontWeight: 700, fontSize: 11, formatter: (p) => sinal(p.value) } }],
  }, true);
}
