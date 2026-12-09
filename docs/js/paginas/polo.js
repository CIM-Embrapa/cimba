import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarKpis } from '../componentes/kpis.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { tabelaResumo } from '../componentes/tabela-resumo.js';
import { getJSON } from '../api.js';
import { METRICAS, POLOS } from '../config-site.js';
import { ultimos, escapar } from '../formatadores.js';
import { desenharSerie } from '../charts/serie-area.js';
import { desenharBarrasMunicipios } from '../charts/barras-municipios.js';
import { mostrarAbaAtiva } from '../charts/base.js';

const PERIODOS = [[10, 'Últimos 10 anos'], [15, 'Últimos 15 anos'], [20, 'Últimos 20 anos'], [0, 'Todo o período']];
const MAX_MUNICIPIOS = 5;

/** Tela de um polo (modelo do protótipo "Mercado Interno · Bom Jesus da Lapa"). Chamada por mercado-interno.js com ?polo=slug. */
export async function iniciarPolo(slug) {
  const raiz = document.getElementById('conteudo');
  const polo = POLOS.find((p) => p.slug === slug);
  const caminho = [{ rotulo: 'Mercado Interno', href: 'mercado-interno.html' }];
  if (!polo) {
    montarCabecalho({ caminho, atual: 'Polo', titulo: 'Polo não encontrado' });
    raiz.innerHTML = '<div class="vazio"><h2>Polo não encontrado</h2><p><a class="link-forte" href="mercado-interno.html">← Voltar ao Brasil</a></p></div>';
    return;
  }
  let manifest; let d;
  try {
    [manifest, d] = await Promise.all([getJSON('manifest.json'), getJSON(`mercado-interno/polos/${slug}.json`)]);
  } catch (e) {
    montarCabecalho({ caminho, atual: polo.nome, titulo: polo.nome });
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados deste polo. ${escapar(e.message)}</p>`;
    return;
  }

  const estado = { periodo: 0, metrica: 'area_destinada' };
  montarCabecalho({
    caminho, atual: polo.nome, titulo: polo.nome,
    subtitulo: 'Produção de banana no polo: área, produtividade, volume e valor bruto, além dos tipos de banana com preço disponível no polo.',
    selo: textoSelo(manifest),
    filtros: [{ id: 'f-periodo', rotulo: 'Período', opcoes: PERIODOS.map(([v, r]) => ({ valor: v, rotulo: r })) }],
  });
  const sel = document.getElementById('f-periodo');
  sel.value = String(estado.periodo);
  sel.onchange = (e) => { estado.periodo = Number(e.target.value); atualizar(); };

  const fonte = `Fonte: ${d.meta.fonte}${d.meta.demo ? ' · dados de demonstração (fictícios)' : ''}.`;
  raiz.innerHTML = `
    <div id="kpis"></div>
    <section class="cartao">
      <div class="cartao-topo">
        <div><h2>Evolução e distribuição no polo</h2>
          <p class="subtitulo">Escolha a métrica para atualizar o gráfico e o ranking de municípios.</p></div>
        <div class="abas" id="abas-metrica" role="group" aria-label="Variável">
          ${Object.entries(METRICAS).map(([k, m]) => `<button type="button" data-m="${k}" style="--cor:${m.cor}" aria-pressed="${k === estado.metrica}">${m.rotulo}</button>`).join('')}
        </div>
      </div>
      <div class="duas-colunas">
        <div><p class="subtitulo" id="sub-serie" style="margin:0 0 6px"></p>${caixaGrafico('g-serie', true)}</div>
        <div><p class="subtitulo" id="sub-rank" style="margin:0 0 6px"></p>${caixaGrafico('g-municipios', true)}</div>
      </div>
      <p class="fonte">${escapar(fonte)}</p>
    </section>
    <section class="cartao" style="border-color:var(--verde-500);background:var(--verde-50)">
      <h2>Preço e projeção para as próximas 2 semanas</h2>
      <p class="subtitulo">Preços por tipo de banana (R$/kg) e projeção com intervalo de confiança.</p>
      <div class="grafico"><div class="aviso-grafico">Em breve: depende do eixo Cotação (CEPEA), previsto para uma próxima etapa.</div></div>
    </section>
    ${cartao({ titulo: 'Resumo por ano', subtitulo: `${polo.nome} · 6 últimos anos`, corpo: '<div id="tab-resumo"></div>', fonte })}`;

  document.querySelectorAll('#abas-metrica button').forEach((b) => {
    b.onclick = () => { estado.metrica = b.dataset.m; atualizarMetrica(); };
  });

  function atualizarMetrica() {
    const m = METRICAS[estado.metrica];
    document.querySelectorAll('#abas-metrica button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === estado.metrica)));
    mostrarAbaAtiva('abas-metrica');
    const serie = d.series[estado.metrica];
    const anos = ultimos(d.anos, estado.periodo);
    document.getElementById('sub-serie').textContent = `Série histórica · ${m.rotulo} (${m.longo})`;
    desenharSerie('g-serie', anos, serie.slice(serie.length - anos.length), { decimais: m.decimais, unidade: m.unidade, cor: m.cor });
    document.getElementById('sub-rank').textContent = `Municípios do polo · ${d.kpis.ano} (${m.longo})`;
    const itens = (d.ranking_municipios || []).filter((r) => r[estado.metrica] != null)
      .sort((a, b) => b[estado.metrica] - a[estado.metrica]).slice(0, MAX_MUNICIPIOS)
      .map((r) => ({ nome: r.nome, valor: r[estado.metrica] }));
    desenharBarrasMunicipios('g-municipios', itens, { cor: m.cor, decimais: m.decimais, unidade: m.unidade });
  }

  function atualizar() {
    montarKpis('kpis', [
      { chave: 'area_destinada', rotulo: 'Área plantada', unidade: 'ha', decimais: 0 },
      { chave: 'produtividade', rotulo: 'Produtividade', unidade: 't/ha', decimais: 1 },
      { chave: 'quantidade_mil_t', rotulo: 'Volume produzido', unidade: 'mil t', decimais: 0 },
      { chave: 'vbp_milhoes', rotulo: 'Valor Bruto de Produção', unidade: 'R$ milhões', decimais: 0 },
    ], d.kpis);
    atualizarMetrica();
    const n = Math.min(6, d.anos.length);
    const anos = d.anos.slice(-n);
    const col = (k) => d.series[k].slice(-n);
    tabelaResumo('tab-resumo',
      [{ rotulo: 'Ano', chave: 'ano' }, { rotulo: 'Área (ha)', chave: 'area_destinada' }, { rotulo: 'Produtiv. (t/ha)', chave: 'produtividade', decimais: 1 },
        { rotulo: 'Volume (mil t)', chave: 'quantidade_mil_t' }, { rotulo: 'VBP (R$ mi)', chave: 'vbp_milhoes' }],
      anos.map((ano, i) => ({ ano, area_destinada: col('area_destinada')[i], produtividade: col('produtividade')[i],
        quantidade_mil_t: col('quantidade_mil_t')[i], vbp_milhoes: col('vbp_milhoes')[i] })).reverse());
  }
  atualizar();
}
