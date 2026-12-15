// Mercado Externo · Mundo (FAOSTAT). Exportações/Importações Brasileiras: comercio-brasil.js (Comex Stat).
import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarSubnav } from '../componentes/subnav.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { getJSON } from '../api.js';
import { COR, SUBNAV_MERCADO_EXTERNO, fonteCIMBA } from '../config-site.js';
import { nf, pct, ultimos, escapar } from '../formatadores.js';
import { desenharLinhas, desenharProdutividadePaises, desenharRosca, desenharDesempenho, CINZA, GRAFITE } from '../charts/mundo.js';

const SUBNAV = SUBNAV_MERCADO_EXTERNO;
const PERIODOS = [[10, 'Últimos 10 anos'], [20, 'Últimos 20 anos'], [30, 'Últimos 30 anos'], [0, 'Todo o período']];
const INDICADORES = [['volume', 'Volume'], ['valor', 'Valor']];
const raiz = document.getElementById('conteudo');
const estado = { periodo: 20, indicador: 'volume', anoCom: null };
let manifest = null; let mundo = null;

montarNavbar('mercado-externo');
montarSubnav('mundo', { itens: SUBNAV, rotulo: 'Mercado Externo' });
montarRodape();

async function iniciar() {
  try {
    [manifest, mundo] = await Promise.all([getJSON('manifest.json'), getJSON('mercado-externo/mundo.json')]);
  } catch (e) {
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados. ${escapar(e.message)}</p>`;
    return;
  }
  montarCabecalho({
    caminho: [{ rotulo: 'Mercado Externo', href: 'exportacoes.html' }], atual: 'Mundo', titulo: 'Mundo',
    subtitulo: 'Produção e rendimento, exportadores e importadores: onde a banana é produzida, quem a comercializa e como o Brasil se compara.',
    selo: textoSelo(manifest, 'me-mundo'),
  });
  estado.anoCom = mundo.comercio.ano;
  montarEsqueleto();
  // Cada seção tem o seu próprio filtro (a página não tem filtros no cabeçalho)
  document.getElementById('f-periodo').value = String(estado.periodo);
  document.getElementById('f-periodo').onchange = (e) => { estado.periodo = Number(e.target.value); desenharProducao(); };
  document.getElementById('f-ano-comercio').value = String(estado.anoCom);
  document.getElementById('f-ano-comercio').onchange = (e) => { estado.anoCom = Number(e.target.value); desenharComercio(); };
  document.querySelectorAll('#abas-indicador button').forEach((b) => {
    b.onclick = () => {
      estado.indicador = b.dataset.ind;
      document.querySelectorAll('#abas-indicador button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenharComercio();
    };
  });
  desenharProducao();
  desenharComercio();
}

const fonte = () => `${fonteCIMBA('FAOSTAT (FAO/ONU)')}${mundo.meta.demo ? ' Dados de demonstração.' : ''}`;

/** Filtro (select) que fica ao lado do título e da descrição de uma seção. */
const filtroSecao = (id, rotulo, opcoes) => `<div class="filtro"><label for="${id}">${rotulo}</label>
  <select id="${id}">${opcoes.map(([v, r]) => `<option value="${v}">${r}</option>`).join('')}</select></div>`;

function montarEsqueleto() {
  const p = mundo.producao; const c = mundo.comercio;
  raiz.innerHTML = `
    <header class="secao-titulo com-filtro"><div><h2>Produção e rendimento</h2>
      <p>Área colhida, rendimento e principais países produtores</p></div>
      ${filtroSecao('f-periodo', 'Período', PERIODOS)}</header>
    <div class="kpis">${kpisHTML(p.kpis)}</div>
    <div class="grade-2">
      ${cartao({ titulo: 'Área colhida', subtitulo: 'Milhões de hectares, por continente', corpo: caixaGrafico('g-area'), fonte: fonte() })}
      ${cartao({ titulo: 'Rendimento: Brasil, Mundo e continentes', subtitulo: 'Toneladas por hectare', corpo: caixaGrafico('g-produtividade'), fonte: fonte() })}
    </div>
    ${cartao({ titulo: 'Rendimento dos principais países produtores',
      subtitulo: `Toneladas por hectare, ${p.produtividade_paises.ano} · os ${p.produtividade_paises.itens.length} maiores produtores em quantidade produzida · Brasil em destaque`,
      corpo: caixaGrafico('g-paises'), fonte: `${fonte()} Rendimento = produção ÷ área colhida.`, id: 'c-paises' })}

    <header class="secao-titulo com-filtro"><div><h2>Comércio mundial</h2>
      <p>Quem exporta e quem importa banana e como o desempenho do Brasil se compara ao dos continentes</p></div>
      <div class="filtros-secao">
        <div class="abas" id="abas-indicador" role="group" aria-label="Indicador">
          ${INDICADORES.map(([v, r]) => `<button type="button" data-ind="${v}" aria-pressed="${v === estado.indicador}">${r}</button>`).join('')}
        </div>
        ${filtroSecao('f-ano-comercio', 'Ano', [...c.anos].reverse().map((a) => [a, String(a)]))}
      </div></header>
    <div class="grade-2">
      ${cartaoRosca('exp', 'Países exportadores')}
      ${cartaoRosca('imp', 'Países importadores')}
    </div>
    <div class="grade-2">
      ${cartao({ titulo: 'Desempenho da exportação', subtitulo: ' ', corpo: caixaGrafico('g-des-exp'), fonte: fonte(), id: 'c-des-exp' })}
      ${cartao({ titulo: 'Desempenho da importação', subtitulo: ' ', corpo: caixaGrafico('g-des-imp'), fonte: fonte(), id: 'c-des-imp' })}
    </div>`;
}

function kpisHTML(k) {
  const variacao = (v) => (v == null ? 'sem variação disponível'
    : `<b>${v < 0 ? '▼' : '▲'} ${pct(v)}</b> vs. ${k.ano - 1}`);
  const sentido = (v) => (v == null ? '' : v < 0 ? 'baixa' : 'alta');
  const cartaoKpi = (rotulo, valor, unidade, v) => `<div class="cartao kpi"><div class="rotulo">${rotulo}</div>
    <div class="valor">${valor}<small>${unidade}</small></div><div class="variacao ${sentido(v)}">${variacao(v)}</div></div>`;
  const pos = k.posicao_brasil;
  const mudou = pos.valor != null && pos.anterior != null ? pos.anterior - pos.valor : null;   // >0 = subiu
  const textoPos = mudou == null ? 'sem comparação disponível'
    : mudou === 0 ? '<b>● sem alteração</b> em produção'
      : `<b>${mudou > 0 ? '▲' : '▼'} ${Math.abs(mudou)} ${Math.abs(mudou) === 1 ? 'posição' : 'posições'}</b> vs. ${k.ano - 1}`;
  return [
    cartaoKpi(`Produção mundial ${k.ano}`, nf(k.producao_mundial.valor, 1), 'mi t', k.producao_mundial.var_pct),
    cartaoKpi(`Área colhida ${k.ano}`, nf(k.area_colhida.valor, 1), 'mi ha', k.area_colhida.var_pct),
    cartaoKpi(`Rendimento mundial ${k.ano}`, nf(k.produtividade_mundial.valor, 1), 't/ha', k.produtividade_mundial.var_pct),
    `<div class="cartao kpi"><div class="rotulo">Posição do Brasil ${k.ano}</div>
      <div class="valor">${pos.valor ?? '—'}º<small>produtor</small></div>
      <div class="variacao ${mudou == null ? '' : mudou < 0 ? 'baixa' : 'alta'}">${textoPos}</div></div>`,
  ].join('');
}

const cartaoRosca = (lado, titulo) => `<section class="cartao" id="c-${lado}">
    <h2>${titulo}</h2><p class="subtitulo" data-sub></p>
    <div class="rosca"><div id="g-${lado}" class="grafico rosca-grafico"></div><ul class="rosca-legenda" id="l-${lado}"></ul></div>
    <p class="fonte">${escapar(fonte())}</p></section>`;

function desenharProducao() {
  const p = mundo.producao;
  const n = estado.periodo;
  const anos = ultimos(p.anos, n);
  const corta = (lista) => ultimos(lista, n);
  const area = (nome) => corta(p.continentes[nome].area_colhida_mil_ha).map((v) => (v == null ? null : v / 1000));
  desenharLinhas('g-area', anos, [
    { nome: 'Ásia', dados: area('Ásia'), cor: COR.verde },
    { nome: 'África', dados: area('África'), cor: COR.azulMedio },
    { nome: 'América', dados: area('América'), cor: COR.banana },
    { nome: 'Oceania', dados: area('Oceania'), cor: CINZA },
  ], { decimais: 1, unidade: 'mi ha' });
  desenharLinhas('g-produtividade', anos, [
    { nome: 'Brasil', dados: corta(p.brasil.produtividade), cor: COR.banana },
    { nome: 'Mundo', dados: corta(p.mundo.produtividade), cor: GRAFITE },
    { nome: 'Ásia', dados: corta(p.continentes['Ásia'].produtividade), cor: COR.verde },
    { nome: 'África', dados: corta(p.continentes['África'].produtividade), cor: COR.azulMedio },
    { nome: 'América', dados: corta(p.continentes['América'].produtividade), cor: COR.verdeClaro },
  ], { decimais: 1, unidade: 't/ha' });
  desenharProdutividadePaises('g-paises', p.produtividade_paises.itens);
}

function desenharComercio() {
  const ano = estado.anoCom;
  const c = { ano, ...mundo.comercio.por_ano[String(ano)] };
  const ind = estado.indicador;
  const medida = ind === 'volume' ? 'volume' : 'valor';
  document.querySelector('#c-exp [data-sub]').textContent = `Participação no ${medida} exportado mundial, ${c.ano}`;
  document.querySelector('#c-imp [data-sub]').textContent = `Participação no ${medida} importado mundial, ${c.ano}`;
  desenharRosca('g-exp', 'l-exp', c.exportadores[ind]);
  desenharRosca('g-imp', 'l-imp', c.importadores[ind]);
  const unidade = ind === 'volume' ? 't' : 'US$ mil';
  for (const [lado, chave] of [['exp', 'desempenho_exportacao'], ['imp', 'desempenho_importacao']]) {
    const cartaoEl = document.getElementById(`c-des-${lado}`);
    cartaoEl.querySelector('[data-sub]').textContent = `Variação do ${medida}, ${c.ano} × ${c.ano - 1} (%)`;
    const cortados = desenharDesempenho(`g-des-${lado}`, c[chave][ind]);
    const nota = cortados.map((i) => `* ${i.nome}: base muito pequena (${nf(i.anterior, 0)} → ${nf(i.atual, 0)} ${unidade}); barra limitada à escala do gráfico.`).join(' ');
    cartaoEl.querySelector('.fonte').textContent = `${fonte()}${nota ? ` ${nota}` : ''}`;
  }
}

iniciar();
