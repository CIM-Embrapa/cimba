import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarSubnav } from '../componentes/subnav.js';
import { montarKpis } from '../componentes/kpis.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { tabelaResumo } from '../componentes/tabela-resumo.js';
import { avancouRecuouHTML, desenharAvancouRecuou } from '../componentes/avancou-recuou.js';
import { TODO, valorEntidade, valorMunicipio, kpisDoRecorte, textoRecorte, avancouRecuou, opcoesPeriodo, lerPeriodo, entidadeMunicipio } from '../componentes/mi-dados.js';
import { getJSON } from '../api.js';
import { METRICAS, UF_ALFABETICA, fonteCIMBA } from '../config-site.js';
import { escapar } from '../formatadores.js';
import { desenharComparativo, comparativoBarrasHTML } from '../charts/comparativo.js';
import { redimensionar, mostrarAbaAtiva } from '../charts/base.js';
import { desenharIndice } from '../charts/indice-linhas.js';
import { desenharSerie } from '../charts/serie-area.js';
import { carregarMalha, desenharMapaUF, legendaMapaHTML, quintis } from '../charts/mapa-uf.js';
import { desenharBolhas, RANKING_CURTO } from '../charts/mapa-bolhas.js';
import { desenharLinhasPolos } from '../charts/linhas-polos.js';

const params = new URLSearchParams(location.search);
const slugPolo = params.get('polo');
const raiz = document.getElementById('conteudo');
const opcional = (c) => getJSON(c).catch(() => null);   // conjuntos opcionais: se faltarem, a seção mostra aviso

montarNavbar('mercado-interno');
montarSubnav(slugPolo || 'brasil');
montarRodape();

// ano = número (um ano) ou TODO ("Todo o período"); metrica = série histórica e mapa; metricaMun = principais municípios
const estado = { ano: null, uf: '', mun: '', metrica: 'quantidade_mil_t', metricaMun: 'quantidade_mil_t' };
let demais = null; let entidadeMun = null;      // municípios fora do arquivo principal (baixados sob demanda) e o município escolhido
let manifest = null; let brasil = null; let ufs = null; let polosSerie = null; let municipios = null; let malhaOk = false;

const N_MUNICIPIOS = 15;
const KPIS = [
  { chave: 'area_destinada', rotulo: 'Área plantada', unidade: 'hectares', decimais: 0 },
  { chave: 'produtividade', rotulo: 'Rendimento', unidade: 't/ha', decimais: 1 },
  { chave: 'quantidade_mil_t', rotulo: 'Quantidade produzida', unidade: 'mil toneladas', decimais: 0, decimaisPequenos: 1 },
  { chave: 'vbp_milhoes', rotulo: 'VBP', unidade: 'R$ milhões', decimais: 0, decimaisPequenos: 1 },
];

async function iniciar() {
  if (slugPolo) return (await import('./polo.js')).iniciarPolo(slugPolo);
  try {
    [manifest, brasil] = await Promise.all([getJSON('manifest.json'), getJSON('mercado-interno/brasil.json')]);
  } catch (e) {
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados. ${escapar(e.message)}</p>`;
    return;
  }
  [ufs, polosSerie, municipios] = await Promise.all([
    opcional('mercado-interno/uf.json'), opcional('mercado-interno/polos-serie.json'), opcional('mercado-interno/municipios.json')]);
  malhaOk = await carregarMalha();
  estado.ano = brasil.meta.ultimo_ano;

  montarCabecalho({
    caminho: [{ rotulo: 'Mercado Interno', href: 'mercado-interno.html' }], atual: 'Brasil',
    titulo: 'Mercado Interno · Brasil',
    subtitulo: 'Série histórica da produção de banana no Brasil.',
    selo: textoSelo(manifest),
    filtros: [
      { id: 'f-periodo', rotulo: 'Período', opcoes: opcoesPeriodo(brasil.meta.ultimo_ano) },
      { id: 'f-uf', rotulo: 'Estado', opcoes: [{ valor: '', rotulo: 'Brasil' }, ...UF_ALFABETICA
        .filter(([s]) => !ufs || ufs.ufs[s]).map(([s, n]) => ({ valor: s, rotulo: n }))], desabilitado: !ufs },
      { id: 'f-mun', rotulo: 'Município', opcoes: [{ valor: '', rotulo: 'Todos os municípios' }], desabilitado: true, dica: 'Escolha um estado para filtrar por município' },
    ],
  });
  document.getElementById('f-periodo').value = String(estado.ano);
  document.getElementById('f-periodo').onchange = (e) => { estado.ano = lerPeriodo(e.target.value); atualizar(); };
  document.getElementById('f-uf').onchange = (e) => escolherUF(e.target.value);
  document.getElementById('f-mun').onchange = (e) => escolherMunicipio(e.target.value);

  montarEsqueleto();
  atualizar();
}

const fonteTexto = () => `${fonteCIMBA('Produção Agrícola Municipal (PAM)/IBGE')}${manifest.demo ? ' Dados de demonstração (fictícios).' : ''}`;

function abasMetrica(id, atual, rotulo) {
  return `<div class="abas" id="${id}" role="group" aria-label="${rotulo}">
    ${Object.entries(METRICAS).map(([k, m]) => `<button type="button" data-m="${k}" style="--cor:${m.cor}" aria-pressed="${k === atual}">${m.rotulo}</button>`).join('')}
  </div>`;
}

function montarEsqueleto() {
  const fonte = fonteTexto();
  raiz.innerHTML = `
    <div id="kpis"></div>
    <div class="duas-colunas comparativos">
      ${cartao({ titulo: 'Comparativo das variáveis', subtitulo: ' ',
    corpo: `${caixaGrafico('g-comparativo')}<div class="comparativo-barras so-mobile" id="comp-barras"></div>`, fonte, id: 'c-comp' })}
      ${cartao({ titulo: 'Quem avançou e quem recuou na produção', subtitulo: ' ', corpo: '<div id="avanco"></div>', fonte, id: 'c-avanco' })}
    </div>

    <section class="cartao" id="c-ind">
      <div class="cartao-topo">
        <div><h2>Evolução conjunta das métricas</h2><p class="subtitulo" id="sub-ind"></p></div>
        <span class="etiqueta-fixo" title="Este gráfico parte sempre de 2001 e não muda com o filtro de período; só muda com o estado.">Gráfico fixo</span>
      </div>
      ${caixaGrafico('g-indice', true)}
      <p class="fonte">${escapar(fonte)} <span id="nota-indice"></span></p>
    </section>

    <section class="cartao" id="c-bolhas">
      <div class="cartao-topo">
        <div><h2>Principais municípios</h2><p class="subtitulo" id="sub-bolhas"></p></div>
        ${abasMetrica('abas-mun', estado.metricaMun, 'Variável dos municípios')}
      </div>
      <div class="abas abas-vista so-mobile" id="abas-bolhas" role="group" aria-label="Visualização">
        <button type="button" data-vista="ranking" aria-pressed="true">Ranking</button>
        <button type="button" data-vista="mapa" aria-pressed="false">Mapa de bolhas</button>
      </div>
      <div class="bolhas" data-vista="ranking">
        <div class="bolhas-mapa"><div class="mapa-wrap">
          <div class="zoom"><button type="button" data-zoom="+" data-zoom-alvo="g-bolhas" aria-label="Aproximar">+</button>
            <button type="button" data-zoom="-" data-zoom-alvo="g-bolhas" aria-label="Afastar">−</button>
            <button type="button" data-zoom="0" data-zoom-alvo="g-bolhas" aria-label="Recentralizar o mapa" title="Recentralizar o mapa">⟲</button></div>
          ${caixaGrafico('g-bolhas')}</div>
          <div class="legenda-polos" id="leg-bolhas"></div></div>
        <div class="ranking"><h3>Ranking de municípios</h3><p id="rank-un"></p><ol id="rank"></ol>
          <button type="button" class="ver-mais so-mobile" id="rank-mais" hidden></button></div>
      </div>
      <p class="fonte"><b>Quem entra no ranking:</b> municípios que já produziram ao menos 1 mil toneladas em algum ano desde 2001, que estiveram entre os 20 maiores produtores do seu estado em algum ano ou que integram um polo monitorado. Pequenos municípios produtores fora desses critérios não aparecem, mesmo com rendimento alto; seus dados podem ser consultados pelo filtro Município.</p>
      <p class="fonte">${escapar(fonte)}</p>
    </section>

    <section class="cartao" id="c-estados">
      <div class="cartao-topo">
        <div><h2>Série histórica e mapa por estado</h2>
          <p class="subtitulo" id="sub-estados"></p></div>
        ${abasMetrica('abas-metrica', estado.metrica, 'Variável')}
      </div>
      <div class="duas-colunas serie-mapa">
        <div>${caixaGrafico('g-serie', true)}</div>
        <div>${caixaGrafico('g-mapa-uf', true)}<div id="leg-mapa"></div>
          <p class="dica-centro">Clique em um estado do mapa para ver sua série.</p></div>
      </div>
      <p class="fonte">${escapar(fonte)}</p>
    </section>

    ${cartao({ titulo: 'Quantidade produzida por polo', subtitulo: 'Mil toneladas por ano.', corpo: caixaGrafico('g-polos', true), fonte, id: 'c-polos' })}

    ${cartao({ titulo: 'Resumo por ano', subtitulo: ' ', corpo: '<div id="tab-resumo"></div>', fonte, id: 'c-resumo' })}`;

  document.querySelectorAll('#abas-metrica button').forEach((b) => {
    b.onclick = () => { estado.metrica = b.dataset.m; atualizarEstados(); };
  });
  document.querySelectorAll('#abas-mun button').forEach((b) => {
    b.onclick = () => { estado.metricaMun = b.dataset.m; atualizarMunicipios(); };
  });
  // Celular: alterna entre ranking e mapa de bolhas (no desktop os dois ficam lado a lado)
  document.querySelectorAll('#abas-bolhas button').forEach((b) => {
    b.onclick = () => {
      document.querySelector('#c-bolhas .bolhas').dataset.vista = b.dataset.vista;
      document.querySelectorAll('#abas-bolhas button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (b.dataset.vista === 'mapa') redimensionar('g-bolhas');
    };
  });
  document.getElementById('rank-mais').onclick = (e) => {
    const lista = document.getElementById('rank');
    const aberto = lista.classList.toggle('completo');
    e.currentTarget.textContent = aberto ? 'Ver menos ↑' : `Ver os ${lista.children.length} municípios →`;
  };
}

const dadosAtuais = () => (entidadeMun || (estado.uf && ufs?.ufs[estado.uf] ? ufs.ufs[estado.uf] : brasil));
const nomeAtual = () => (entidadeMun ? `${entidadeMun.nome} · ${estado.uf}` : estado.uf && ufs?.ufs[estado.uf] ? ufs.ufs[estado.uf].nome : 'Brasil');

/** Troca o estado: zera o município e refaz a lista de municípios daquele estado (ordem alfabética). */
function escolherUF(sigla) {
  estado.uf = sigla; estado.mun = ''; entidadeMun = null;
  document.getElementById('f-uf').value = sigla;
  const sel = document.getElementById('f-mun');
  const lista = (municipios?.catalogo || []).filter((c) => c[2] === sigla).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  sel.innerHTML = `<option value="">Todos os municípios</option>${lista.map((c) => `<option value="${c[0]}">${escapar(c[1])}</option>`).join('')}`;
  sel.disabled = !sigla || !lista.length;
  sel.title = sel.disabled ? 'Escolha um estado para filtrar por município' : '';
  atualizar();
}

async function escolherMunicipio(cod) {
  estado.mun = cod; entidadeMun = null;
  if (cod) {
    let m = municipios.municipios.find((x) => x.c === cod);
    if (!m) {          // município pequeno: a série está no arquivo auxiliar, baixado só agora
      try { demais = demais || await getJSON('mercado-interno/municipios-demais.json'); } catch (e) {
        estado.mun = ''; document.getElementById('f-mun').value = '';
        raiz.insertAdjacentHTML('afterbegin', `<p class="erro">Não foi possível carregar os dados do município. ${escapar(e.message)}</p>`); return;
      }
      m = demais.municipios.find((x) => x.c === cod);
    }
    if (m) entidadeMun = { nome: m.n, ...entidadeMunicipio(m, municipios.anos, municipios.deflator_vbp) };
  }
  atualizar();
}
const sub = (id, texto) => { const el = document.querySelector(`#${id} [data-sub]`); if (el) el.textContent = texto; };

function atualizar() {
  const d = dadosAtuais();
  const sufixo = ` · ${nomeAtual()}`;
  const recorte = textoRecorte(estado.ano, brasil);
  document.querySelector('#c-comp h2').textContent = `Comparativo das variáveis${sufixo}`;
  document.querySelector('#c-avanco h2').textContent = `Quem avançou e quem recuou na produção${sufixo}`;

  montarKpis('kpis', KPIS, kpisDoRecorte(d, estado.ano, KPIS.map((k) => k.chave)));

  const valores = Object.fromEntries(Object.keys(METRICAS).map((k) => [k, valorEntidade(d, k, estado.ano)]));
  sub('c-comp', `${recorte} · escala linear`);
  desenharComparativo('g-comparativo', valores);
  document.getElementById('comp-barras').innerHTML = comparativoBarrasHTML(valores);

  atualizarAvanco(d);

  const ind = d.indice_base100;
  document.getElementById('sub-ind').textContent = `Índice 100 = Ano ${ind?.ano_base ?? brasil.anos[0]} · ${nomeAtual()}`;
  desenharIndice('g-indice', ind?.anos ? ind : null);
  document.getElementById('nota-indice').textContent = ind?.vbp_deflacionado
    ? `VBP deflacionado pelo IGP-DI (R$ de ${brasil.meta.ultimo_ano}); as demais séries em quantidades físicas.` : 'VBP em valores nominais.';

  atualizarMunicipios();
  atualizarEstados();
  atualizarPolos();
  atualizarResumo(d);
}

function atualizarAvanco(d) {
  const el = document.getElementById('avanco');
  if (!municipios) { el.innerHTML = '<div class="aviso-grafico">Dados de municípios indisponíveis.</div>'; return; }
  if (estado.mun) {
    el.innerHTML = '<div class="aviso-grafico">O ranking compara municípios entre si. Escolha “Todos os municípios” para vê-lo.</div>';
    sub('c-avanco', 'Variação da produção de cada município (%) em relação ao ano anterior · segue os filtros');
    return;
  }
  const lista = municipios.municipios.filter((m) => !estado.uf || m.u === estado.uf);
  const res = avancouRecuou(lista, municipios.anos, estado.ano, 5, estado.uf ? 0.3 : 1);
  el.innerHTML = avancouRecuouHTML(res);
  desenharAvancouRecuou('g-avanco', res);
  sub('c-avanco', `Variação da produção de cada município (%) em relação ao ano anterior · segue os filtros${res.semBase ? '' : ` · ${res.anoIni} → ${res.anoFim}`}`);
  const rod = document.querySelector('#c-avanco .avanco-rodape');
  if (rod) rod.textContent = `Só municípios com ao menos ${estado.uf ? '300 t' : '1 mil t'} no ano de partida.`;
}

function atualizarMunicipios() {
  const m = METRICAS[estado.metricaMun];
  document.querySelectorAll('#abas-mun button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === estado.metricaMun)));
  mostrarAbaAtiva('abas-mun');
  document.getElementById('sub-bolhas').textContent = `${m.rotulo} (${m.longo}) · ${estado.uf && ufs?.ufs[estado.uf] ? ufs.ufs[estado.uf].nome : 'Brasil'} · ${textoRecorte(estado.ano, brasil)}`;
  document.getElementById('rank-un').textContent = m.longo.charAt(0).toUpperCase() + m.longo.slice(1);
  if (!municipios) {
    document.getElementById('rank').innerHTML = '<li>Dados indisponíveis.</li>';
    document.getElementById('g-bolhas').innerHTML = '<div class="aviso-grafico">Dados de municípios indisponíveis.</div>';
    return;
  }
  const itens = municipios.municipios.filter((x) => !estado.uf || x.u === estado.uf)
    .map((x) => ({ nome: x.n, uf: x.u, polo: x.p, lon: x.lon, lat: x.lat, valor: valorMunicipio(x, municipios.anos, estado.metricaMun, estado.ano) }))
    .filter((x) => x.valor != null && x.valor > 0)
    .sort((a, b) => b.valor - a.valor).slice(0, N_MUNICIPIOS);
  if (!itens.length) {
    document.getElementById('rank').innerHTML = '<li>Sem dados para este recorte.</li>';
    document.getElementById('g-bolhas').innerHTML = '<div class="aviso-grafico">Sem dados de municípios para este recorte.</div>';
    document.getElementById('leg-bolhas').innerHTML = '';
    return;
  }
  desenharBolhas({ idMapa: 'g-bolhas', idRanking: 'rank', idLegenda: 'leg-bolhas', municipios: itens, malhaOk,
    unidade: m.unidade, decimais: ['quantidade_mil_t', 'vbp_milhoes'].includes(estado.metricaMun) ? 1 : m.decimais });
  const mais = document.getElementById('rank-mais');
  mais.hidden = itens.length <= RANKING_CURTO;
  mais.textContent = `Ver os ${itens.length} municípios →`;
  document.getElementById('rank').classList.remove('completo');
}

function atualizarEstados() {
  const d = dadosAtuais();
  const m = METRICAS[estado.metrica];
  document.querySelectorAll('#abas-metrica button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === estado.metrica)));
  mostrarAbaAtiva('abas-metrica');
  document.getElementById('sub-estados').textContent = `${m.rotulo} (${m.longo}) · ${nomeAtual()} · mapa: ${textoRecorte(estado.ano, brasil)}`;
  desenharSerie('g-serie', d.anos, d.series[estado.metrica],
    { decimais: m.decimais, unidade: m.unidade, cor: m.cor, destaque: estado.ano === TODO ? null : estado.ano });
  const elLeg = document.getElementById('leg-mapa');
  if (!ufs) {
    elLeg.innerHTML = '';
    desenharMapaUF('g-mapa-uf', { valores: {}, classes: {} }, { unidade: m.unidade, decimais: m.decimais, cor: m.cor });
    return;
  }
  const valores = Object.fromEntries(Object.keys(ufs.ufs).map((s) => [s, valorEntidade(ufs.ufs[s], estado.metrica, estado.ano)]));
  const { classes, quebras } = quintis(valores);
  elLeg.innerHTML = legendaMapaHTML(m.cor, quebras, { decimais: m.decimais, unidade: m.unidade });
  desenharMapaUF('g-mapa-uf', { valores, classes }, { unidade: m.unidade, decimais: m.decimais, cor: m.cor, selecionado: estado.uf,
    aoClicar: (sigla) => { if (!sigla || !ufs.ufs[sigla]) return; escolherUF(sigla); } });
}

function atualizarPolos() {
  if (!polosSerie) {
    document.getElementById('g-polos').innerHTML = '<div class="aviso-grafico">Dados dos polos indisponíveis.</div>';
    return;
  }
  const polos = polosSerie.polos.map((p) => ({ slug: p.slug, nome: p.nome, valores: p.quantidade_mil_t }));
  desenharLinhasPolos('g-polos', polosSerie.anos, polos);
}

/** Resumo dos 10 últimos anos (não depende do filtro de período) com marcador de alta/queda sobre o ano anterior. */
function atualizarResumo(d) {
  const n = Math.min(10, d.anos.length);
  const idx = Array.from({ length: n }, (_, k) => d.anos.length - n + k);
  const linhas = idx.map((i) => {
    const l = { ano: d.anos[i] };
    ['area_destinada', 'area_colhida', 'produtividade', 'quantidade_mil_t', 'vbp_milhoes'].forEach((c) => {
      l[c] = d.series[c][i]; l[`var_${c}`] = d.variacao_anual_pct?.[c]?.[i] ?? null;
    });
    return l;
  }).reverse();
  sub('c-resumo', `${nomeAtual()} · ${n} últimos anos`);
  document.getElementById('tab-resumo').classList.remove('mostrar-tudo');
  tabelaResumo('tab-resumo',
    [{ rotulo: 'Ano', chave: 'ano' }, { rotulo: 'Área plantada (ha)', chave: 'area_destinada' }, { rotulo: 'Área colhida (ha)', chave: 'area_colhida' },
      { rotulo: 'Rendimento (t/ha)', chave: 'produtividade', decimais: 1 }, { rotulo: 'Quantidade produzida (k t)', chave: 'quantidade_mil_t' },
      { rotulo: 'VBP (R$ mi)', chave: 'vbp_milhoes' }],
    linhas, { ocultasNoCelular: Math.max(0, n - 5), rotuloMais: `Mostrar os últimos ${n} anos` });
}

iniciar();
