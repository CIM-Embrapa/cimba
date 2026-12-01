import { iniciar, aviso } from './base.js';
import { getJSON } from '../api.js';
import { UF, SIGLA_POR_CODIGO, CLASSES_MAPA, SEM_DADO_MAPA } from '../config-site.js';
import { nf } from '../formatadores.js';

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

/** Mapa coroplético por estado. mapa = { valores, classes } de uf.json; selecionado = sigla ou ''. */
export function desenharMapaUF(id, mapa, { unidade, decimais, selecionado = '', aoClicar = () => {} }) {
  const g = iniciar(id);
  if (!g) return;
  if (!malhaPronta) return aviso(id, AVISO_MALHA);
  const dados = Object.entries(UF).map(([sigla, [codigo, nome]]) => {
    const c = mapa.classes?.[sigla];
    return { name: codigo, sigla, nomeUF: nome, value: mapa.valores?.[sigla] ?? null,
      itemStyle: { areaColor: c == null ? SEM_DADO_MAPA : CLASSES_MAPA[c],
        borderColor: sigla === selecionado ? '#001f47' : '#ffffff', borderWidth: sigla === selecionado ? 1.6 : 0.7 } };
  });
  g.off('click');
  g.setOption({
    animation: false,
    tooltip: { trigger: 'item', formatter: (p) => {
      const d = dados.find((x) => x.name === p.name);
      return d ? `${d.nomeUF}<br><b>${d.value == null ? 'sem dado' : `${nf(d.value, decimais)} ${unidade}`}</b>` : p.name;
    } },
    series: [{ type: 'map', map: 'br-uf', nameProperty: 'codarea', roam: false, selectedMode: false,
      layoutCenter: ['50%', '50%'], layoutSize: '98%',
      label: { show: true, fontSize: 9, color: '#555', fontWeight: 700, formatter: (p) => SIGLA_POR_CODIGO[p.name] || '' },
      emphasis: { label: { color: '#000' }, itemStyle: { borderColor: '#001f47', borderWidth: 1.2 } },
      data: dados }],
  }, true);
  g.on('click', (p) => aoClicar(SIGLA_POR_CODIGO[p.name]));
}

/** HTML da legenda "Menor ▢▢▢▢▢ Maior". */
export const legendaMapaHTML = () =>
  `<div class="legenda-mapa"><span>Menor</span>${CLASSES_MAPA.map((c) => `<i style="background:${c}"></i>`).join('')}<span>Maior</span></div>`;
