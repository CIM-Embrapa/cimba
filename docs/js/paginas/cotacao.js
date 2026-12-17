// Tela Cotação. Fonte CEPEA (pipeline/run_cepea.py); CEASA ainda não publicada.
import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarSubnav } from '../componentes/subnav.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { getJSON } from '../api.js';
import { VARIEDADES_BANANA, fonteCIMBA } from '../config-site.js';
import { nf, pct, dataBR, escapar } from '../formatadores.js';
import { MESES, mesCurto, desenharTipologias, desenharEnvelope, desenharVariacao, desenharMedia, desenharSazonalidade }
  from '../charts/cotacao.js';
import { desenharSerie } from '../charts/serie-area.js';

const SEMANAS = 26;
const TODOS = 'todos';
const FONTE = fonteCIMBA('HF Brasil/Cepea');
const UNIDADES = `<p class="dica-centro"><b>Unidades de medida:</b> preços em reais por quilo (R$/kg) · custos de produção em reais por hectare (R$/ha) · variação e inflação em porcentagem (%) · fator de sazonalidade é um índice (1 = média do ano). <a href="sobre.html">Ver conversões</a></p>`;
const raiz = document.getElementById('conteudo');
const parametro = new URLSearchParams(location.search).get('banana');
const banana = VARIEDADES_BANANA.find((v) => v.slug === parametro) || VARIEDADES_BANANA[0];
// Local de custos (Conab) que abre em cada página, pela variedade mais próxima
const CUSTO_PADRAO = { nanica: 'sc-corupa-caturra', 'prata-ana': 'ba-bom-jesus-da-lapa-prata',
  'prata-litoral': 'sc-jacinto-machado-prata', pacova: 'ba-bom-jesus-da-lapa-terra' };
const estado = { fonte: 'cepea', nivel: 'produtor', padrao: 'primeira', periodo: TODOS, local: TODOS, serie: 'real', custo: CUSTO_PADRAO[banana.slug] };
let custos = null;
let dados = null; let manifest = null; let produto = null;

montarNavbar('cotacao');
montarSubnav(banana.slug, { itens: VARIEDADES_BANANA, rotulo: 'Variedades de banana' });
montarRodape();

async function iniciar() {
  try {
    [manifest, dados, custos] = await Promise.all([getJSON('manifest.json'), getJSON('cotacao/cepea.json'),
      getJSON('cotacao/custos.json')]);
  } catch (e) {
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados. ${escapar(e.message)}</p>`;
    return;
  }
  produto = dados.produtos[banana.slug];
  montarTopo();
  desenharConteudo();
}

/** Blocos por local do padrão comercial selecionado (primeira ou segunda). */
const locaisDoPadrao = () => produto.padroes[estado.padrao].locais;

/** Preenche o filtro "Local" com o que existe no padrão selecionado, mantendo o local se possível. */
function preencherLocais() {
  const el = document.getElementById('f-local');
  const opcoes = opcoesLocal();
  if (!opcoes.some((o) => o.valor === estado.local)) estado.local = opcoes[0]?.valor ?? TODOS;
  el.innerHTML = (opcoes.length ? opcoes : [{ valor: TODOS, rotulo: 'Sem cotações' }])
    .map((o) => `<option value="${escapar(o.valor)}">${escapar(o.rotulo)}</option>`).join('');
  el.value = estado.local;
  el.disabled = opcoes.length < 2 || estado.fonte !== 'cepea';     // no atacado só há São Paulo (capital)
}

/** Opções do filtro "Local": os mesmos locais do CEPEA com cotação desta variedade. */
function opcoesLocal() {
  const tem = (id) => !!locaisDoPadrao()[id];
  const media = estado.nivel === 'produtor' && tem(TODOS) ? [{ valor: TODOS, rotulo: 'Todos os locais' }] : [];
  const locais = dados.locais.filter((l) => l.nivel === estado.nivel && tem(l.id))
    .map((l) => ({ valor: l.id, rotulo: l.nome }));
  return media.concat(locais);
}

function montarTopo() {
  montarCabecalho({
    caminho: [{ rotulo: 'Cotação', href: 'cotacao.html' }], atual: banana.titulo, titulo: banana.titulo,
    subtitulo: `Preços, variação semanal, efeito da inflação e sazonalidade da ${banana.titulo.toLowerCase()}, no atacado ou no produtor.`,
    selo: textoSelo(manifest, 'cotacao-cepea'),
    filtros: [
      { id: 'f-fonte', rotulo: 'Fonte', opcoes: [{ valor: 'cepea', rotulo: 'CEPEA' }, { valor: 'ceasa', rotulo: 'CEASA' }] },
      { id: 'f-local', rotulo: 'Local', opcoes: [] },
      { id: 'f-periodo', rotulo: 'Período', opcoes: [{ valor: TODOS, rotulo: 'Todo o período' },
        ...[...dados.meta.anos].reverse().map((a) => ({ valor: String(a), rotulo: String(a) }))] },
      { id: 'f-nivel', rotulo: 'Nível de mercado', opcoes: [{ valor: 'produtor', rotulo: 'Produtor' }, { valor: 'atacado', rotulo: 'Atacado' }] },
      { id: 'f-padrao', rotulo: 'Padrão comercial', opcoes: [{ valor: 'primeira', rotulo: 'Primeira' }, { valor: 'segunda', rotulo: 'Segunda' }] },
    ],
  });
  preencherLocais();
  for (const chave of ['fonte', 'nivel', 'padrao', 'periodo', 'local']) {
    const el = document.getElementById(`f-${chave}`);
    el.value = estado[chave];
    el.onchange = () => {
      estado[chave] = el.value;
      if (chave === 'fonte') ['f-nivel', 'f-padrao', 'f-periodo'].forEach((id) => { document.getElementById(id).disabled = estado.fonte !== 'cepea'; });
      if (['fonte', 'nivel', 'padrao'].includes(chave)) preencherLocais();
      desenharConteudo();
    };
  }
}

const emBreve = (texto) => `<span class="em-breve"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/></svg>Em breve</span>
  <p class="em-breve-texto">${texto}</p>`;

const nomeLocal = () => opcoesLocal().find((o) => o.valor === estado.local)?.rotulo ?? '';

/** O período (ano) vale para os itens de uma lista datada; "Todo o período" mantém tudo. */
const noPeriodo = (data) => estado.periodo === TODOS || data.startsWith(estado.periodo);

function desenharConteudo() {
  if (estado.fonte === 'ceasa') {
    raiz.innerHTML = `<div class="vazio">${emBreve('As cotações da CEASA serão publicadas nas próximas etapas. Por enquanto, selecione a fonte CEPEA.')}</div>`;
    return;
  }
  // Só vale o bloco de um local do nível selecionado (a média "todos" é a dos produtores)
  const bloco = opcoesLocal().length ? locaisDoPadrao()[estado.local] : undefined;
  const tipologias = `<section class="cartao">
    <div class="cartao-topo">
      <div><h2>Preços da banana por tipologia</h2>
        <p class="subtitulo">Reais por quilo ao produtor, média mensal dos locais · últimos 3 anos</p></div>
      <span class="etiqueta-fixo" title="Este gráfico não muda com os filtros">Gráfico fixo</span>
    </div>
    ${caixaGrafico('g-tipologias')}
    <p class="fonte">${escapar([FONTE, ...dados.tipologias.series.map((s) => s.nota).filter(Boolean)].join(' '))}</p>
  </section>`;

  if (!bloco) {
    raiz.innerHTML = `${tipologias}
      <section class="cartao"><p class="vazio">Não há cotações de ${escapar(banana.titulo)} de ${estado.padrao} em reais por quilo suficientes para montar as análises desta página.${banana.slug === 'pacova' ? ' O CEPEA cota a Pacovã principalmente por cento (100 frutos), unidade sem conversão para quilo.' : ''}</p></section>`;
  } else {
    const periodo = bloco.periodos[estado.periodo];
    if (!periodo) {
      raiz.innerHTML = `${tipologias}<section class="cartao"><p class="vazio">Sem cotações de ${escapar(nomeLocal())} em ${escapar(estado.periodo)}.</p></section>`;
    } else {
      montarAnalises(tipologias, bloco, periodo);
    }
  }
  raiz.insertAdjacentHTML('beforeend', cartaoCustos() + UNIDADES);
  desenharTipologias('g-tipologias', dados.tipologias.meses, dados.tipologias.series);
  ligarCustos();
  if (bloco?.periodos[estado.periodo]) desenharAnalises(bloco, bloco.periodos[estado.periodo]);
}

function montarAnalises(tipologias, bloco, periodo) {
  const env = periodo.envelope;
  const anosSaz = periodo.sazonalidade.anos;
  const intervalo = (anos) => (anos.length > 1 ? `${anos[0]}–${anos[anos.length - 1]}` : String(anos[0]));
  raiz.innerHTML = `
    ${tipologias}
    <div class="kpis kpis-3">${kpisHTML(bloco)}</div>
    <div class="grade-2">
      ${cartao({ titulo: 'Envelope histórico', subtitulo: `Mínimo, média e máximo semanais de cada mês, ${intervalo(env.anos)}${env.ano_atual ? `, e média de ${env.ano_atual}` : ''} · R$/kg`,
        corpo: caixaGrafico('g-envelope'), fonte: FONTE })}
      ${cartao({ titulo: 'Variação semanal', subtitulo: `Últimas ${SEMANAS} semanas cotadas · %`,
        corpo: caixaGrafico('g-variacao'), fonte: FONTE })}
    </div>
    <div class="grade-2">
      <section class="cartao">
        <div class="cartao-topo"><div><h2>Média de preços</h2><p class="subtitulo" id="sub-media"></p></div>
          <div class="abas" id="abas-serie" role="group" aria-label="Correção pela inflação">
            <button type="button" data-serie="real" aria-pressed="${estado.serie === 'real'}">Deflacionado (IGP-DI)</button>
            <button type="button" data-serie="nominal" aria-pressed="${estado.serie === 'nominal'}">Nominal</button>
          </div></div>
        ${caixaGrafico('g-media')}
        <p class="fonte">${escapar(fonteCIMBA('HF Brasil/Cepea e FGV (IGP-DI)'))}</p>
      </section>
      ${cartao({ titulo: 'Sazonalidade', subtitulo: `Fator sazonal mensal (1 = média anual), preços deflacionados, ${intervalo(anosSaz)}`,
        corpo: caixaGrafico('g-sazonalidade'), fonte: FONTE })}
    </div>
    `;
}

/** Custos de produção (Conab): tem o próprio seletor de local e não depende dos filtros do CEPEA. */
function cartaoCustos() {
  const opcoes = custos.locais.map((l) => `<option value="${l.id}"${l.id === estado.custo ? ' selected' : ''}>${escapar(`${l.uf} - ${l.municipio} (${l.variedade})`)}</option>`);
  return `<section class="cartao">
    <div class="cartao-topo">
      <div><h2>Custos de produção</h2><p class="subtitulo">Custo operacional em reais por hectare (R$/ha), por safra, valores nominais</p></div>
      <div class="filtro"><label for="f-custo">Local e variedade (Conab)</label><select id="f-custo">${opcoes.join('')}</select></div>
    </div>
    ${caixaGrafico('g-custos')}
    <p class="fonte">${escapar(fonteCIMBA('Conab'))} <span id="nota-custos"></span></p>
  </section>`;
}

function ligarCustos() {
  const desenhar = () => {
    const local = custos.locais.find((l) => l.id === estado.custo) || custos.locais[0];
    desenharSerie('g-custos', local.anos.map((a) => String(a.ano)), local.anos.map((a) => a.operacional),
      { unidade: 'R$/ha', cor: '#e0a800' });
    document.getElementById('nota-custos').textContent = local.anos.filter((a) => a.etapa)
      .map((a) => `Atenção: ${a.ano} é o custo de ${a.etapa} do bananal e não se compara aos anos de produção.`).join(' ');
  };
  document.getElementById('f-custo').onchange = (e) => { estado.custo = e.target.value; desenhar(); };
  desenhar();
}

function kpisHTML(bloco) {
  const a = bloco.atual;
  const kpi = (rotulo, valor, unidade, rodape, sentido = '') => `<div class="cartao kpi"><div class="rotulo">${escapar(rotulo)}</div>
    <div class="valor">${valor}<small>${unidade}</small></div><div class="variacao ${sentido}">${rodape}</div></div>`;
  const variacao = a.var_pct == null ? `cotação de ${dataBR(a.data)}`
    : `<b>${a.var_pct < 0 ? '▼' : '▲'} ${pct(a.var_pct)}</b> vs. semana anterior · ${dataBR(a.data)}`;
  const mes = MESES[Number(a.data.slice(5, 7)) - 1].toLowerCase();
  const f = a.fator_sazonal;
  const desvio = f == null ? null : Math.round((f - 1) * 100);
  const textoSaz = desvio == null ? 'sem dados' : desvio === 0 ? '<b>na média</b> do ano'
    : `<b>${Math.abs(desvio)}% ${desvio > 0 ? 'acima' : 'abaixo'} da média</b> do ano`;
  return [
    kpi(`Preço atual · ${estado.nivel === 'atacado' ? 'Atacado' : estado.local === TODOS ? 'Produtor' : nomeLocal()}`, `R$ ${nf(a.preco, 2)}`, '/kg', variacao,
      a.var_pct == null ? '' : a.var_pct < 0 ? 'baixa' : 'alta'),
    kpi(`Fator de sazonalidade · ${mes}.`, nf(f, 2), '', textoSaz),
    kpi('Inflação em 12 meses (IGP-DI)', `${nf(dados.meta.inflacao_12m, 1)}%`, '',
      `índice acumulado até ${mesCurto(dados.meta.igpdi_ate)}`),
  ].join('');
}

function desenharAnalises(bloco, periodo) {
  desenharEnvelope('g-envelope', periodo.envelope);
  desenharVariacao('g-variacao', bloco.semanas.filter(([d]) => noPeriodo(d)).slice(-SEMANAS));
  desenharSazonalidade('g-sazonalidade', periodo.sazonalidade.fator);
  const media = () => {
    const indices = bloco.mensal.meses.map((m, i) => [m, i]).filter(([m]) => noPeriodo(m));
    document.getElementById('sub-media').textContent = `Reais por quilo, mensal · ${estado.nivel === 'atacado' ? 'atacado' : 'produtor'}, ${nomeLocal()}${estado.serie === 'real'
      ? ` · valores de ${mesCurto(dados.meta.igpdi_ate)}` : ' · valores nominais'}`;
    desenharMedia('g-media', indices.map(([m]) => m), indices.map(([, i]) => bloco.mensal[estado.serie][i]));
  };
  document.querySelectorAll('#abas-serie button').forEach((b) => {
    b.onclick = () => {
      estado.serie = b.dataset.serie;
      document.querySelectorAll('#abas-serie button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      media();
    };
  });
  media();
}

iniciar();
