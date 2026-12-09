import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarSubnav } from '../componentes/subnav.js';
import { montarKpis } from '../componentes/kpis.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { tabelaResumo } from '../componentes/tabela-resumo.js';
import { getJSON } from '../api.js';
import { METRICAS, UF } from '../config-site.js';
import { ultimos, escapar, nf } from '../formatadores.js';
import { desenharComparativo, comparativoBarrasHTML } from '../charts/comparativo-log.js';
import { redimensionar, mostrarAbaAtiva } from '../charts/base.js';
import { desenharIndice } from '../charts/indice-linhas.js';
import { desenharSerie } from '../charts/serie-area.js';
import { carregarMalha, desenharMapaUF, legendaMapaHTML } from '../charts/mapa-uf.js';
import { desenharBolhas, RANKING_CURTO } from '../charts/mapa-bolhas.js';
import { desenharLinhasPolos } from '../charts/linhas-polos.js';

const params = new URLSearchParams(location.search);
const slugPolo = params.get('polo');
const raiz = document.getElementById('conteudo');
const opcional = (c) => getJSON(c).catch(() => null);   // conjuntos opcionais: se faltarem, a seção mostra aviso

montarNavbar('mercado-interno');
montarSubnav(slugPolo || 'brasil');
montarRodape();

const estado = { periodo: 15, uf: '', metrica: 'quantidade_mil_t' };
let manifest = null; let brasil = null; let ufs = null; let polosSerie = null; let top = null; let malhaOk = false;

const PERIODOS = [[10, 'Últimos 10 anos'], [15, 'Últimos 15 anos'], [20, 'Últimos 20 anos'], [0, 'Todo o período']];

async function iniciar() {
  if (slugPolo) return (await import('./polo.js')).iniciarPolo(slugPolo);
  try {
    [manifest, brasil] = await Promise.all([getJSON('manifest.json'), getJSON('mercado-interno/brasil.json')]);
  } catch (e) {
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados. ${escapar(e.message)}</p>`;
    return;
  }
  [ufs, polosSerie, top] = await Promise.all([
    opcional('mercado-interno/uf.json'), opcional('mercado-interno/polos-serie.json'), opcional('mercado-interno/top-municipios.json')]);
  malhaOk = await carregarMalha();

  montarCabecalho({
    caminho: [{ rotulo: 'Mercado Interno', href: 'mercado-interno.html' }], atual: 'Brasil',
    titulo: 'Mercado Interno · Brasil',
    subtitulo: 'Série histórica da produção de banana no Brasil.',
    selo: textoSelo(manifest),
    filtros: [
      { id: 'f-periodo', rotulo: 'Período', opcoes: PERIODOS.map(([v, r]) => ({ valor: v, rotulo: r })) },
      { id: 'f-uf', rotulo: 'Estado', opcoes: [{ valor: '', rotulo: 'Brasil' }, ...Object.entries(UF)
        .filter(([s]) => !ufs || ufs.ufs[s]).map(([s, [, n]]) => ({ valor: s, rotulo: n }))], desabilitado: !ufs },
      { id: 'f-mun', rotulo: 'Município', opcoes: [{ valor: '', rotulo: 'Todos' }], desabilitado: true, dica: 'Disponível na próxima etapa' },
    ],
  });
  document.getElementById('f-periodo').value = String(estado.periodo);
  document.getElementById('f-periodo').onchange = (e) => { estado.periodo = Number(e.target.value); atualizar(); };
  document.getElementById('f-uf').onchange = (e) => { estado.uf = e.target.value; atualizar(); };

  montarEsqueleto();
  atualizar();
}

const fonteTexto = () => `Fonte: ${brasil.meta.fonte}${manifest.demo ? ' · dados de demonstração (fictícios)' : ''}.`;

function montarEsqueleto() {
  const fonte = fonteTexto();
  raiz.innerHTML = `
    <div id="kpis"></div>
    <div class="duas-colunas comparativos">
      ${cartao({ titulo: 'Comparativo das variáveis', subtitulo: '',
    corpo: `${caixaGrafico('g-comparativo')}<div class="comparativo-barras so-mobile" id="comp-barras"></div>`,
    fonte: `${fonte} Escala logarítmica.`, id: 'c-comp' })}
      ${cartao({ titulo: 'Evolução relativa (índice base 100)', subtitulo: '', corpo: caixaGrafico('g-indice'), fonte, id: 'c-ind' })}
    </div>

    <section class="cartao" id="c-estados">
      <div class="cartao-topo">
        <div><h2>Série histórica e mapa por estado</h2>
          <p class="subtitulo" id="sub-estados"></p></div>
        <div class="abas" id="abas-metrica" role="group" aria-label="Variável">
          ${Object.entries(METRICAS).map(([k, m]) => `<button type="button" data-m="${k}" style="--cor:${m.cor}" aria-pressed="${k === estado.metrica}">${m.rotulo}</button>`).join('')}
        </div>
      </div>
      <div class="duas-colunas">
        <div>${caixaGrafico('g-serie', true)}</div>
        <div>${caixaGrafico('g-mapa-uf', true)}<div id="leg-mapa"></div></div>
      </div>
      <p class="fonte">${escapar(fonte)} Clique em um estado do mapa para ver sua série.</p>
    </section>

    <section class="cartao" id="c-bolhas">
      <h2>Principais municípios produtores</h2>
      <p class="subtitulo">Volume produzido no último ano, por município.</p>
      <div class="abas abas-vista so-mobile" id="abas-bolhas" role="group" aria-label="Visualização">
        <button type="button" data-vista="ranking" aria-pressed="true">Ranking</button>
        <button type="button" data-vista="mapa" aria-pressed="false">Mapa de bolhas</button>
      </div>
      <div class="bolhas" data-vista="ranking">
        <div class="bolhas-mapa"><div class="mapa-wrap">
          <div class="zoom"><button type="button" data-zoom="+" data-zoom-alvo="g-bolhas" aria-label="Aproximar">+</button>
            <button type="button" data-zoom="-" data-zoom-alvo="g-bolhas" aria-label="Afastar">−</button></div>
          ${caixaGrafico('g-bolhas')}</div>
          <div class="legenda-polos" id="leg-bolhas"></div></div>
        <div class="ranking"><h3>Ranking de municípios</h3><p>Mil toneladas</p><ol id="rank"></ol>
          <button type="button" class="ver-mais so-mobile" id="rank-mais" hidden></button></div>
      </div>
      <p class="fonte">${escapar(fonte)}</p>
    </section>

    ${cartao({ titulo: 'Volume produzido por polo', subtitulo: 'Mil toneladas por ano.', corpo: caixaGrafico('g-polos', true), fonte, id: 'c-polos' })}

    ${cartao({ titulo: 'Resumo dos últimos 6 anos', corpo: '<div id="tab-resumo"></div>', fonte, id: 'c-resumo' })}`;

  document.querySelectorAll('#abas-metrica button').forEach((b) => {
    b.onclick = () => { estado.metrica = b.dataset.m; atualizarEstados(); };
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

const dadosAtuais = () => (estado.uf && ufs?.ufs[estado.uf] ? ufs.ufs[estado.uf] : brasil);
const nomeAtual = () => (estado.uf && ufs?.ufs[estado.uf] ? ufs.ufs[estado.uf].nome : 'Brasil');

function recorte(d) {
  const anos = ultimos(d.anos, estado.periodo);
  const n = anos.length;
  return { anos, valores: (k) => d.series[k].slice(d.series[k].length - n) };
}

function atualizar() {
  const d = dadosAtuais();
  const sufixo = ` · ${nomeAtual()}`;
  document.querySelector('#c-comp h2').textContent = `Comparativo das variáveis${sufixo}`;
  document.querySelector('#c-ind h2').textContent = `Evolução relativa (índice base 100)${sufixo}`;
  document.querySelector('#c-comp [data-sub]')?.remove();
  montarKpis('kpis', [
    { chave: 'area_destinada', rotulo: 'Área plantada', unidade: 'ha', decimais: 0 },
    { chave: 'produtividade', rotulo: 'Produtividade', unidade: 't/ha', decimais: 1 },
    { chave: 'quantidade_mil_t', rotulo: 'Volume produzido', unidade: 'mil t', decimais: 0 },
    { chave: 'vbp_milhoes', rotulo: 'VBP', unidade: 'R$ mi', decimais: 0 },
  ], d.kpis);
  desenharComparativo('g-comparativo', d.kpis);
  document.getElementById('comp-barras').innerHTML = comparativoBarrasHTML(d.kpis);
  const ind = d.indice_base100;
  if (ind?.anos) {
    const n = estado.periodo ? Math.min(estado.periodo, ind.anos.length) : ind.anos.length;
    const cortar = (a) => a?.slice(a.length - n);
    desenharIndice('g-indice', { ...ind, anos: cortar(ind.anos), area_destinada: cortar(ind.area_destinada),
      produtividade: cortar(ind.produtividade), quantidade: cortar(ind.quantidade), vbp: cortar(ind.vbp) });
  } else desenharIndice('g-indice', null);
  atualizarEstados();
  atualizarBolhas();
  atualizarPolos();
  const r = recorte(d);
  const ult = r.anos.slice(-6);
  const pegar = (k) => r.valores(k).slice(-6);
  tabelaResumo('tab-resumo',
    [{ rotulo: 'Ano', chave: 'ano' }, { rotulo: 'Área plantada (ha)', chave: 'area_destinada' }, { rotulo: 'Área colhida (ha)', chave: 'area_colhida' },
      { rotulo: 'Produtividade (t/ha)', chave: 'produtividade', decimais: 1 }, { rotulo: 'Volume (mil t)', chave: 'quantidade_mil_t' },
      { rotulo: 'VBP (R$ mi)', chave: 'vbp_milhoes' }],
    ult.map((ano, i) => ({ ano, area_destinada: pegar('area_destinada')[i], area_colhida: pegar('area_colhida')[i],
      produtividade: pegar('produtividade')[i], quantidade_mil_t: pegar('quantidade_mil_t')[i], vbp_milhoes: pegar('vbp_milhoes')[i] })).reverse());
}

function atualizarEstados() {
  const d = dadosAtuais();
  const m = METRICAS[estado.metrica];
  document.querySelectorAll('#abas-metrica button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === estado.metrica)));
  mostrarAbaAtiva('abas-metrica');
  document.getElementById('sub-estados').textContent = `${m.rotulo} (${m.longo}) · ${nomeAtual()}`;
  const r = recorte(d);
  desenharSerie('g-serie', r.anos, r.valores(estado.metrica), { decimais: m.decimais, unidade: m.unidade, cor: m.cor });
  const mapa = ufs?.mapa?.metricas?.[estado.metrica];
  const elLeg = document.getElementById('leg-mapa');
  if (!mapa) {
    elLeg.innerHTML = '';
    desenharMapaUF('g-mapa-uf', { valores: {}, classes: {} }, { unidade: m.unidade, decimais: m.decimais, cor: m.cor });
    return;
  }
  elLeg.innerHTML = legendaMapaHTML(m.cor);
  desenharMapaUF('g-mapa-uf', mapa, { unidade: m.unidade, decimais: m.decimais, cor: m.cor, selecionado: estado.uf,
    aoClicar: (sigla) => { if (!sigla || !ufs.ufs[sigla]) return; estado.uf = sigla; document.getElementById('f-uf').value = sigla; atualizar(); } });
}

function atualizarBolhas() {
  if (!top?.municipios?.length) {
    document.getElementById('rank').innerHTML = '<li>Dados indisponíveis.</li>';
    document.getElementById('g-bolhas').innerHTML = '<div class="aviso-grafico">Dados de municípios indisponíveis.</div>';
    return;
  }
  desenharBolhas({ idMapa: 'g-bolhas', idRanking: 'rank', idLegenda: 'leg-bolhas', municipios: top.municipios, malhaOk });
  const mais = document.getElementById('rank-mais');
  mais.hidden = top.municipios.length <= RANKING_CURTO;
  mais.textContent = `Ver os ${top.municipios.length} municípios →`;
  document.getElementById('rank').classList.remove('completo');
}

function atualizarPolos() {
  if (!polosSerie) {
    document.getElementById('g-polos').innerHTML = '<div class="aviso-grafico">Dados dos polos indisponíveis.</div>';
    return;
  }
  const n = estado.periodo ? Math.min(estado.periodo, polosSerie.anos.length) : polosSerie.anos.length;
  const anos = polosSerie.anos.slice(polosSerie.anos.length - n);
  const polos = polosSerie.polos.map((p) => ({ slug: p.slug, nome: p.nome, valores: p.quantidade_mil_t.slice(p.quantidade_mil_t.length - n) }));
  desenharLinhasPolos('g-polos', anos, polos);
}

iniciar();
