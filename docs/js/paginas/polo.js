import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarKpis } from '../componentes/kpis.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { tabelaResumo } from '../componentes/tabela-resumo.js';
import { avancouRecuouHTML, desenharAvancouRecuou } from '../componentes/avancou-recuou.js';
import { TODO, valorMunicipio, kpisDoRecorte, textoRecorte, avancouRecuou, opcoesPeriodo, lerPeriodo } from '../componentes/mi-dados.js';
import { cardConhecaPolo, desenharMapaPolo } from '../componentes/card-polo.js';
import { getJSON } from '../api.js';
import { METRICAS, POLOS, fonteCIMBA } from '../config-site.js';
import { escapar } from '../formatadores.js';
import { desenharSerie } from '../charts/serie-area.js';
import { desenharBarrasMunicipios } from '../charts/barras-municipios.js';
import { mostrarAbaAtiva } from '../charts/base.js';

const KPIS = [
  { chave: 'area_destinada', rotulo: 'Área plantada', unidade: 'hectares', decimais: 0 },
  { chave: 'produtividade', rotulo: 'Rendimento', unidade: 't/ha', decimais: 1 },
  { chave: 'quantidade_mil_t', rotulo: 'Quantidade produzida', unidade: 'mil toneladas', decimais: 0, decimaisPequenos: 1 },
  { chave: 'vbp_milhoes', rotulo: 'VBP', unidade: 'R$ milhões', decimais: 0, decimaisPequenos: 1 },
];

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
  let manifest; let d; let mun = null;
  try {
    [manifest, d] = await Promise.all([getJSON('manifest.json'), getJSON(`mercado-interno/polos/${slug}.json`)]);
  } catch (e) {
    montarCabecalho({ caminho, atual: polo.nome, titulo: polo.nome });
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados deste polo. ${escapar(e.message)}</p>`;
    return;
  }
  mun = await getJSON('mercado-interno/municipios.json').catch(() => null);
  const municipiosDoPolo = mun ? mun.municipios.filter((m) => m.p === slug) : [];
  const [catalogo, censo, geo] = await Promise.all([
    getJSON('referencia/polos.json').catch(() => null),
    getJSON('referencia/polos-censo.json').catch(() => null),
    getJSON('geo/polos-municipios.json').catch(() => null),
  ]);
  const ficha = catalogo?.polos.find((p) => p.slug === slug);
  const iUlt = d.anos.length - 1;

  const estado = { ano: d.meta.ultimo_ano, metrica: 'area_destinada' };
  montarCabecalho({
    caminho, atual: polo.nome, titulo: polo.nome,
    subtitulo: 'Produção de banana no polo: área, rendimento, quantidade produzida e valor bruto da produção.',
    selo: textoSelo(manifest),
    filtros: [{ id: 'f-periodo', rotulo: 'Período', opcoes: opcoesPeriodo(d.meta.ultimo_ano) }],
  });
  const sel = document.getElementById('f-periodo');
  sel.value = String(estado.ano);
  sel.onchange = (e) => { estado.ano = lerPeriodo(e.target.value); atualizar(); };

  const fonte = `${fonteCIMBA('Produção Agrícola Municipal (PAM)/IBGE')}${d.meta.demo ? ' Dados de demonstração (fictícios).' : ''}`;
  raiz.innerHTML = `
    ${ficha?.apresentacao ? cardConhecaPolo({
    nome: polo.nome, apresentacao: ficha.apresentacao, nMunicipios: ficha.n_municipios, ano: d.anos[iUlt],
    estab: censo?.polos[slug] || null, area: d.series.area_destinada[iUlt], producao: d.series.quantidade_mil_t[iUlt],
  }) : ''}
    <div id="kpis"></div>
    ${cartao({ titulo: 'Quem avançou e quem recuou na produção', subtitulo: ' ', corpo: '<div id="avanco"></div>', fonte, id: 'c-avanco' })}
    <section class="cartao" id="c-evolucao">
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
    ${cartao({ titulo: 'Resumo por ano', subtitulo: ' ', corpo: '<div id="tab-resumo"></div>', fonte, id: 'c-resumo' })}`;

  desenharMapaPolo(geo, slug);
  document.querySelectorAll('#abas-metrica button').forEach((b) => {
    b.onclick = () => { estado.metrica = b.dataset.m; atualizarMetrica(); };
  });

  function atualizarAvanco() {
    const el = document.getElementById('avanco');
    const sub = document.querySelector('#c-avanco [data-sub]');
    if (!mun) { el.innerHTML = '<div class="aviso-grafico">Dados de municípios indisponíveis.</div>'; return; }
    const res = avancouRecuou(municipiosDoPolo, mun.anos, estado.ano);
    el.innerHTML = avancouRecuouHTML(res, { lateral: true });
    desenharAvancouRecuou('g-avanco', res);
    sub.textContent = `Variação da produção de cada município do polo (%) em relação ao ano anterior · segue os filtros${res.semBase ? '' : ` · ${res.anoIni} → ${res.anoFim}`}`;
  }

  function atualizarMetrica() {
    const m = METRICAS[estado.metrica];
    document.querySelectorAll('#abas-metrica button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === estado.metrica)));
    mostrarAbaAtiva('abas-metrica');
    document.getElementById('sub-serie').textContent = `Série histórica · ${m.rotulo} (${m.longo})`;
    desenharSerie('g-serie', d.anos, d.series[estado.metrica],
      { decimais: m.decimais, unidade: m.unidade, cor: m.cor, destaque: estado.ano === TODO ? null : estado.ano });
    document.getElementById('sub-rank').textContent = `Municípios do polo · ${textoRecorte(estado.ano, d)} (${m.longo})`;
    // TODOS os municípios do polo, do maior para o menor valor (sem dado ao final)
    const decimais = ['quantidade_mil_t', 'vbp_milhoes'].includes(estado.metrica) ? 1 : m.decimais;
    const itens = municipiosDoPolo
      .map((x) => ({ nome: x.n, valor: mun ? valorMunicipio(x, mun.anos, estado.metrica, estado.ano) : null }))
      .sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1));
    const alto = document.getElementById('g-municipios');
    alto.style.height = `${Math.max(240, itens.length * 30 + 24)}px`;
    desenharBarrasMunicipios('g-municipios', itens, { cor: m.cor, decimais, unidade: m.unidade });
  }

  function atualizarResumo() {
    const n = Math.min(10, d.anos.length);
    const linhas = Array.from({ length: n }, (_, k) => d.anos.length - n + k).map((i) => {
      const l = { ano: d.anos[i] };
      ['area_destinada', 'area_colhida', 'produtividade', 'quantidade_mil_t', 'vbp_milhoes'].forEach((c) => {
        l[c] = d.series[c][i]; l[`var_${c}`] = d.variacao_anual_pct?.[c]?.[i] ?? null;
      });
      return l;
    }).reverse();
    document.querySelector('#c-resumo [data-sub]').textContent = `${polo.nome} · ${n} últimos anos`;
    document.getElementById('tab-resumo').classList.remove('mostrar-tudo');
    tabelaResumo('tab-resumo',
      [{ rotulo: 'Ano', chave: 'ano' }, { rotulo: 'Área plantada (ha)', chave: 'area_destinada' }, { rotulo: 'Área colhida (ha)', chave: 'area_colhida' },
        { rotulo: 'Rendimento (t/ha)', chave: 'produtividade', decimais: 1 }, { rotulo: 'Quantidade produzida (k t)', chave: 'quantidade_mil_t' },
        { rotulo: 'VBP (R$ mi)', chave: 'vbp_milhoes' }],
      linhas, { ocultasNoCelular: Math.max(0, n - 5), rotuloMais: `Mostrar os últimos ${n} anos` });
  }

  function atualizar() {
    montarKpis('kpis', KPIS, kpisDoRecorte(d, estado.ano, KPIS.map((k) => k.chave)));
    atualizarAvanco();
    atualizarMetrica();
    atualizarResumo();
  }
  atualizar();
}
