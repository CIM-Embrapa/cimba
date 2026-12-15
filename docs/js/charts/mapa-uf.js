import { iniciar, aviso } from './base.js';
import { getJSON } from '../api.js';
import { UF, SIGLA_POR_CODIGO, CLASSES_MAPA, SEM_DADO_MAPA } from '../config-site.js';
import { nf, compacto, escapar } from '../formatadores.js';

let malhaPronta = null;

/** Carrega o contorno dos estados (data/geo/br-uf.json) e registra no ECharts. Devolve true/false. */
export async function carregarMalha() {
  if (malhaPronta !== null) return malhaPronta;
  try {
    const geo = await getJSON('geo/br-uf.json');
    echarts.registerMap('br-uf', geo);
    malhaPronta = true;
  } catch (e) {
    malhaPronta = false;
  }
  return malhaPronta;
}

export const AVISO_MALHA = 'Contorno dos estados indisponível. Salve o arquivo data/geo/br-uf.json (veja o LEIAME, seção “Mapas”).';

const COR_SELECIONADO = '#001f47';   // azul/900

/** Converte '#rrggbb' em [r, g, b]. */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Escala de 5 classes (menor -> maior) misturando a cor da métrica com branco. */
export function escalaMapa(cor) {
  if (!cor) return CLASSES_MAPA;
  const base = rgb(cor);
  return [0.18, 0.38, 0.58, 0.8, 1].map((t) =>
    `#${base.map((v) => Math.round(255 + (v - 255) * t).toString(16).padStart(2, '0')).join('')}`);
}

/** Cor da sigla legível sobre o fundo dado. */
const corTexto = (fundo) => {
  const [r, g, b] = rgb(fundo);
  return (0.299 * r + 0.587 * g + 0.114 * b) < 150 ? '#ffffff' : '#454444';
};

/** Mapa coroplético por estado. mapa = { valores, classes } de uf.json; cor = cor da métrica (define a escala);
 *  selecionado = sigla ou '' (fica em azul/900 com a sigla em branco). */
export function desenharMapaUF(id, mapa, { unidade, decimais, cor, selecionado = '', aoClicar = () => {} }) {
  const g = iniciar(id);
  if (!g) return;
  if (!malhaPronta) return aviso(id, AVISO_MALHA);
  const escala = escalaMapa(cor);
  const dados = Object.entries(UF).map(([sigla, [codigo, nome]]) => {
    const c = mapa.classes?.[sigla];
    const sel = sigla === selecionado;
    const fundo = sel ? COR_SELECIONADO : (c == null ? SEM_DADO_MAPA : escala[c]);
    const texto = sel ? '#ffffff' : corTexto(fundo);
    return { name: codigo, sigla, nomeUF: nome, value: mapa.valores?.[sigla] ?? null,
      itemStyle: { areaColor: fundo, borderColor: '#ffffff', borderWidth: 0.7 },
      label: { color: texto },
      emphasis: { itemStyle: { areaColor: fundo }, label: { color: texto } } };
  });
  g.off('click');
  g.setOption({
    animation: false,
    tooltip: { trigger: 'item', formatter: (p) => {
      const d = dados.find((x) => x.name === p.name);
      return d ? `${d.nomeUF}<br><b>${d.value == null ? 'sem dado' : `${nf(d.value, decimais)} ${unidade}`}</b>` : p.name;
    } },
    series: [{ type: 'map', map: 'br-uf', nameProperty: 'codarea', roam: false, selectedMode: false,
      layoutCenter: ['50%', '50%'], layoutSize: '98%', aspectScale: 1,
      label: { show: true, fontSize: 9, fontWeight: 700, formatter: (p) => SIGLA_POR_CODIGO[p.name] || '' },
      emphasis: { itemStyle: { borderColor: COR_SELECIONADO, borderWidth: 1.2 } },
      data: dados }],
  }, true);
  g.on('click', (p) => aoClicar(SIGLA_POR_CODIGO[p.name]));
}

/** Cinco classes por quintis dos valores positivos (mesma regra do pipeline). valores = { sigla: número|null }.
 *  Devolve { classes: { sigla: 0..4|null }, quebras: [4 cortes] }. */
export function quintis(valores) {
  const pos = Object.values(valores).filter((v) => v != null && v > 0).sort((a, b) => a - b);
  if (pos.length < 5) return { classes: Object.fromEntries(Object.keys(valores).map((k) => [k, null])), quebras: [] };
  const q = (p) => { const i = p * (pos.length - 1); const f = Math.floor(i); return pos[f] + (pos[Math.min(f + 1, pos.length - 1)] - pos[f]) * (i - f); };
  const quebras = [0.2, 0.4, 0.6, 0.8].map(q);
  const classes = Object.fromEntries(Object.entries(valores).map(([k, v]) =>
    [k, v != null && v > 0 ? quebras.filter((b) => v >= b).length : null]));
  return { classes, quebras };
}

/** Legenda do cartograma: cada cor com o intervalo de valores que ela representa.
 *  quebras = os 4 cortes das classes (mapa.quebras); sem eles, cai na legenda "Menor … Maior". */
export function legendaMapaHTML(cor, quebras = [], { decimais = 0, unidade = '' } = {}) {
  const escala = escalaMapa(cor);
  const f = (v) => compacto(v, decimais);
  const u = unidade ? ` ${unidade}` : '';
  if (quebras.length !== 4) {
    return `<div class="legenda-mapa"><span>Menor</span>${escala.map((c) => `<i style="background:${c}"></i>`).join('')}<span>Maior</span></div>`;
  }
  const rotulos = [`< ${f(quebras[0])}`, `${f(quebras[0])} – ${f(quebras[1])}`, `${f(quebras[1])} – ${f(quebras[2])}`,
    `${f(quebras[2])} – ${f(quebras[3])}`, `≥ ${f(quebras[3])}`];
  return `<div class="legenda-mapa com-valores" role="list" aria-label="Legenda do mapa${unidade ? ` (${unidade})` : ''}">
    ${escala.map((c, i) => `<div role="listitem"><i style="background:${c}"></i><span>${rotulos[i]}</span></div>`).join('')}
    <div role="listitem"><i style="background:${SEM_DADO_MAPA};border:1px solid #e0e0e0"></i><span>sem dado</span></div>
    ${u ? `<p class="legenda-unidade">${escapar(unidade)}</p>` : ''}</div>`;
}
