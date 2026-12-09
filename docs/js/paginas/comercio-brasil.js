// Mercado Externo · Exportações e Importações Brasileiras (Comex Stat).
// A mesma página serve aos dois fluxos: <body data-fluxo="export"> ou "import".
// O JSON traz os valores MENSAIS por produto e via; aqui só somamos o que os filtros pedem.
import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarSubnav } from '../componentes/subnav.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { getJSON } from '../api.js';
import { SUBNAV_MERCADO_EXTERNO } from '../config-site.js';
import { nf, pct, escapar } from '../formatadores.js';
import { desenharPaisesVias, desenharVolumeProdutos, desenharMensal, COR_VIA } from '../charts/comercio.js';

const FLUXO = document.body.dataset.fluxo === 'import' ? 'import' : 'export';
const TEXTOS = {
  export: {
    slug: 'exportacoes', titulo: 'Exportações Brasileiras', verbo: 'exportado', origem: 'destino',
    subtitulo: 'Principais países de destino, vias de transporte e volume por produto, com dados do Comex Stat (MDIC).',
    perguntaPreco: 'Qual produto está pagando mais?', perguntaVolume: 'Qual produto tem o maior volume exportado?',
  },
  import: {
    slug: 'importacoes', titulo: 'Importações Brasileiras', verbo: 'importado', origem: 'origem',
    subtitulo: 'Principais países de origem, vias de transporte e volume por produto, com dados do Comex Stat (MDIC).',
    perguntaPreco: 'Qual produto tem o maior preço médio de importação?', perguntaVolume: 'Qual produto tem o maior volume importado?',
  },
}[FLUXO];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const N_PAISES = 8;
const N_ANOS_MENSAL = 5;

const raiz = document.getElementById('conteudo');
const estado = { ano: null, produto: 'todos', via: 'todas' };
let dados = null;

montarNavbar('mercado-externo');
montarSubnav(TEXTOS.slug, { itens: SUBNAV_MERCADO_EXTERNO, rotulo: 'Mercado Externo' });
montarRodape();

// ---- somas a partir do JSON ---------------------------------------------------------------
const meta = () => dados.meta;
const mesesNoAno = (ano) => (ano === meta().ultimo_ano ? meta().ultimo_mes : 12);
const parcial = (ano) => mesesNoAno(ano) < 12;
const rotuloAno = (ano) => (parcial(ano) ? `${ano} (jan–${MESES[mesesNoAno(ano) - 1]})` : String(ano));
const produtosSel = () => (estado.produto === 'todos' ? dados.produtos.map((p) => p.id) : [estado.produto]);
const viasSel = () => (estado.via === 'todas' ? dados.vias : [estado.via]);

/** Soma fob ou kg dos produtos e vias pedidos, no ano, de janeiro até `ateMes`. */
function soma(campo, ano, { produtos = produtosSel(), vias = viasSel(), ateMes = 12 } = {}) {
  if (ano < meta().primeiro_ano) return null;
  const i0 = (ano - meta().primeiro_ano) * 12;
  let total = 0; let algum = false;
  for (const p of produtos) {
    for (const v of vias) {
      const serie = dados.mensal[p]?.[v]?.[campo];
      if (!serie) continue;
      for (let m = 0; m < ateMes; m += 1) {
        const x = serie[i0 + m];
        if (x != null) { total += x; algum = true; }
      }
    }
  }
  return algum ? total : null;
}

/** Série de 12 meses (null nos meses ainda não publicados). */
function mensal(campo, ano) {
  return Array.from({ length: 12 }, (_, m) => {
    if (ano === meta().ultimo_ano && m >= meta().ultimo_mes) return null;
    const i = (ano - meta().primeiro_ano) * 12 + m;
    let total = 0;
    for (const p of produtosSel()) for (const v of viasSel()) total += dados.mensal[p]?.[v]?.[campo]?.[i] || 0;
    return total;
  });
}

const preco = (fob, kg) => (fob != null && kg > 0 ? (fob / kg) * 1000 : null);     // US$ por tonelada
const variacao = (atual, anterior) => (atual != null && anterior > 0 ? (atual / anterior - 1) * 100 : null);

// Unidades que se ajustam ao tamanho dos números (as importações são bem menores que as exportações)
const unidadeValor = (maxUSD) => (maxUSD >= 5e6 ? { div: 1e6, dec: 1, rotulo: 'US$ milhões' } : { div: 1e3, dec: 0, rotulo: 'mil US$' });
const unidadeVolume = (maxKg) => (maxKg >= 1e7 ? { div: 1e6, dec: 1, rotulo: 'mil t' } : { div: 1e3, dec: 0, rotulo: 't' });

// ---- página ---------------------------------------------------------------------------------
async function iniciar() {
  let manifest = null;
  try {
    [manifest, dados] = await Promise.all([getJSON('manifest.json'), getJSON(`mercado-externo/${TEXTOS.slug}.json`)]);
  } catch (e) {
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados. ${escapar(e.message)}</p>`;
    return;
  }
  const anos = [];
  for (let a = meta().ultimo_ano; a >= meta().primeiro_ano; a -= 1) anos.push(a);
  estado.ano = parcial(meta().ultimo_ano) ? meta().ultimo_ano - 1 : meta().ultimo_ano;   // último ano completo

  montarCabecalho({
    caminho: [{ rotulo: 'Mercado Externo', href: 'exportacoes.html' }], atual: TEXTOS.titulo, titulo: TEXTOS.titulo,
    subtitulo: TEXTOS.subtitulo, selo: textoSelo(manifest, `me-${TEXTOS.slug}`),
    filtros: [
      { id: 'f-ano', rotulo: 'Ano', opcoes: anos.map((a) => ({ valor: a, rotulo: rotuloAno(a) })) },
      { id: 'f-produto', rotulo: 'Produto',
        opcoes: [{ valor: 'todos', rotulo: 'Todos os produtos' }, ...dados.produtos.map((p) => ({ valor: p.id, rotulo: p.nome }))] },
      { id: 'f-via', rotulo: 'Via', opcoes: [{ valor: 'todas', rotulo: 'Todas as vias' }, ...dados.vias.map((v) => ({ valor: v, rotulo: v }))] },
    ],
  });
  const liga = (id, chave, conv = (x) => x) => {
    const el = document.getElementById(id);
    el.value = String(estado[chave]);
    el.onchange = (e) => { estado[chave] = conv(e.target.value); desenhar(); };
  };
  liga('f-ano', 'ano', Number); liga('f-produto', 'produto'); liga('f-via', 'via');
  montarEsqueleto();
  desenhar();
}

const fonte = () => `Fonte: Comex Stat (MDIC/SECEX) · valores FOB em US$ correntes${meta().demo ? ' · dados de demonstração' : ''}.`;

function montarEsqueleto() {
  raiz.innerHTML = `
    <div class="kpis kpis-3" id="kpis"></div>
    <section class="cartao" id="c-panorama">
      <div class="cartao-topo">
        <div><h2>Panorama dos produtos ${TEXTOS.verbo}s</h2><p class="subtitulo" data-sub></p></div>
        <span class="etiqueta-fixo" title="Este quadro compara todos os produtos e todas as vias; os filtros Produto e Via não o alteram.">Gráfico fixo</span>
      </div>
      <div class="panorama">
        <div><p class="pergunta">${TEXTOS.perguntaPreco}</p><p class="destaque" id="d-preco"></p><div class="barras-h" id="b-preco"></div></div>
        <div><p class="pergunta">${TEXTOS.perguntaVolume}</p><p class="destaque azul" id="d-volume"></p><div class="barras-h" id="b-volume"></div></div>
      </div>
      <p class="fonte">${escapar(fonte())} Preço médio = valor FOB ÷ volume. A classificação NCM não separa banana fresca de banana seca; até 2011 a banana-da-terra era registrada junto com “Banana”.</p>
    </section>
    <div class="grade-2">
      ${cartao({ titulo: 'Principais países e vias', subtitulo: ' ', corpo: `<div class="legenda-polos" id="l-vias"></div>${caixaGrafico('g-paises')}`, fonte: fonte(), id: 'c-paises' })}
      ${cartao({ titulo: 'Volume por produto', subtitulo: ' ', corpo: caixaGrafico('g-produtos'), fonte: fonte(), id: 'c-produtos' })}
    </div>
    ${cartao({ titulo: `Evolução mensal do valor ${TEXTOS.verbo}`, subtitulo: ' ', corpo: caixaGrafico('g-mensal', true), fonte: fonte(), id: 'c-mensal' })}`;
}

const sub = (id, texto) => { document.querySelector(`#${id} [data-sub]`).textContent = texto; };

function filtroTexto() {
  const p = estado.produto === 'todos' ? 'todos os produtos' : dados.produtos.find((x) => x.id === estado.produto).nome.toLowerCase();
  const v = estado.via === 'todas' ? 'todas as vias' : `via ${estado.via.toLowerCase()}`;
  return `${p} · ${v}`;
}

function desenhar() {
  desenharPanorama();
  desenharKpis();
  desenharPaises();
  desenharProdutos();
  desenharEvolucao();
}

// Quadro fixo: compara os produtos no ano escolhido (todas as vias)
function desenharPanorama() {
  const ano = estado.ano;
  sub('c-panorama', `Comparativo entre os produtos da banana · ${rotuloAno(ano)} · valores FOB`);
  const itens = dados.produtos.map((p) => {
    const fob = soma('fob', ano, { produtos: [p.id], vias: dados.vias });
    const kg = soma('kg', ano, { produtos: [p.id], vias: dados.vias });
    return { nome: p.nome, preco: preco(fob, kg), kg: kg || 0 };
  });
  const porPreco = [...itens].sort((a, b) => (b.preco ?? -1) - (a.preco ?? -1));
  const porVolume = [...itens].sort((a, b) => b.kg - a.kg);
  const un = unidadeVolume(porVolume[0].kg);
  const nomeUn = un.rotulo === 'mil t' ? 'mil toneladas' : 'toneladas';

  const lider = (el, item, texto) => {
    document.getElementById(el).innerHTML = item ? `${escapar(item.nome)} <span>${texto}</span>` : 'Sem registros neste ano';
  };
  lider('d-preco', porPreco[0].preco != null ? porPreco[0] : null, `US$ ${nf(porPreco[0].preco, 0)} por tonelada`);
  lider('d-volume', porVolume[0].kg > 0 ? porVolume[0] : null, `${nf(porVolume[0].kg / un.div, un.dec)} ${nomeUn}`);
  barras('b-preco', porPreco.map((i) => ({ nome: i.nome, valor: i.preco, texto: nf(i.preco, 0) })), 'verde');
  barras('b-volume', porVolume.map((i) => ({ nome: i.nome, valor: i.kg > 0 ? i.kg / un.div : null, texto: nf(i.kg / un.div, un.dec) })), 'azul');
}

/** Barras horizontais em HTML (o primeiro item é o destaque). */
function barras(id, itens, tom) {
  const max = Math.max(0, ...itens.map((i) => i.valor || 0));
  document.getElementById(id).innerHTML = itens.map((i, k) => {
    const largura = i.valor && max ? Math.max(1, (i.valor / max) * 100) : 0;
    return `<span class="nome">${escapar(i.nome)}</span>
      <span class="trilho">${i.valor ? `<i class="barra ${tom}${k === 0 ? ' lider' : ''}" style="width:${largura}%"></i><b>${i.texto}</b>`
        : '<em>sem registro</em>'}</span>`;
  }).join('');
}

function desenharKpis() {
  const ano = estado.ano;
  const n = mesesNoAno(ano);
  const atual = { fob: soma('fob', ano, { ateMes: n }), kg: soma('kg', ano, { ateMes: n }) };
  const ant = { fob: soma('fob', ano - 1, { ateMes: n }), kg: soma('kg', ano - 1, { ateMes: n }) };
  const comparacao = n < 12 ? `vs. jan–${MESES[n - 1]} ${ano - 1}` : 'vs. ano anterior';
  const uv = (atual.fob || 0) >= 1e6 ? { div: 1e6 } : { div: 1e3 };   // KPI: US$ mi a partir de 1 milhão
  const uk = unidadeVolume(atual.kg || 0);
  const cartaoKpi = (rotulo, valor, unidade, v) => `<div class="cartao kpi"><div class="rotulo">${rotulo}</div>
    <div class="valor">${valor}<small>${unidade}</small></div>
    <div class="variacao ${v == null ? '' : v < 0 ? 'baixa' : 'alta'}">${v == null ? 'sem comparação disponível'
      : `<b>${v < 0 ? '▼' : '▲'} ${pct(v)}</b> ${comparacao}`}</div></div>`;
  const rot = rotuloAno(ano);
  document.getElementById('kpis').innerHTML = [
    cartaoKpi(`Valor ${TEXTOS.verbo} ${rot}`, atual.fob == null ? '—' : nf(atual.fob / uv.div, uv.div === 1e6 ? 1 : 0),
      uv.div === 1e6 ? 'US$ mi' : 'mil US$', variacao(atual.fob, ant.fob)),
    cartaoKpi(`Volume ${TEXTOS.verbo} ${rot}`, atual.kg == null ? '—' : nf(atual.kg / uk.div, uk.dec), uk.rotulo,
      variacao(atual.kg, ant.kg)),
    cartaoKpi(`Preço médio ${rot}`, nf(preco(atual.fob, atual.kg), 0), 'US$/t',
      variacao(preco(atual.fob, atual.kg), preco(ant.fob, ant.kg))),
  ].join('');
}

function desenharPaises() {
  const ano = estado.ano;
  const linhas = (dados.paises[String(ano)]?.[estado.produto] || [])
    .map(([pais, partes]) => ({ pais, partes: dados.vias.map((v, k) => (estado.via === 'todas' || v === estado.via ? partes[k] : 0)) }))
    .map((l) => ({ ...l, total: l.partes.reduce((a, b) => a + b, 0) }))
    .filter((l) => l.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, N_PAISES);
  const un = unidadeValor(linhas[0]?.total || 0);
  sub('c-paises', `Valor em ${un.rotulo} FOB, ${rotuloAno(ano)} · país de ${TEXTOS.origem} · cor = via de transporte · ${filtroTexto()}`);
  const vias = estado.via === 'todas' ? dados.vias : [estado.via];
  document.getElementById('l-vias').innerHTML = vias.map((v) => `<span><i style="background:${COR_VIA[v]}"></i>${escapar(v)}</span>`).join('');
  desenharPaisesVias('g-paises', linhas, dados.vias, un);
}

function desenharProdutos() {
  const ano = estado.ano;
  const kgs = dados.produtos.map((p) => ({ nome: p.nome, kg: soma('kg', ano, { produtos: [p.id] }) || 0 }));
  const un = unidadeVolume(Math.max(...kgs.map((i) => i.kg)));
  const via = estado.via === 'todas' ? 'todas as vias' : `via ${estado.via.toLowerCase()}`;
  sub('c-produtos', `${un.rotulo === 'mil t' ? 'Mil toneladas' : 'Toneladas'}, ${rotuloAno(ano)} · ${via}`);
  desenharVolumeProdutos('g-produtos', kgs.map((i) => ({ nome: i.nome, valor: i.kg / un.div })), un);
}

function desenharEvolucao() {
  const fim = estado.ano;
  const anos = [];
  for (let a = fim; a > fim - N_ANOS_MENSAL && a >= meta().primeiro_ano; a -= 1) anos.push(a);
  const brutas = anos.map((a) => ({ ano: a, dados: mensal('fob', a) }));
  const max = Math.max(0, ...brutas.flatMap((s) => s.dados.map((v) => v || 0)));
  const un = max >= 1e6 ? { div: 1e6, dec: 1, rotulo: 'US$ milhões' } : { div: 1e3, dec: 0, rotulo: 'mil US$' };
  sub('c-mensal', `${un.rotulo} · comparação mensal de ${anos.length} anos (${anos[anos.length - 1]}–${fim}) · ${filtroTexto()}`);
  desenharMensal('g-mensal', brutas.map((s) => ({ ano: s.ano, dados: s.dados.map((v) => (v == null ? null : v / un.div)) })),
    { ...un, dec: un.div === 1e6 ? 2 : 0 });
}

iniciar();
