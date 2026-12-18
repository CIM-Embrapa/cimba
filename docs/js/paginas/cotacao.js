// Tela Cotação. Fonte CEPEA (pipeline/run_cepea.py); CEASA ainda não publicada.
import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { montarSubnav } from '../componentes/subnav.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { getJSON } from '../api.js';
import { VARIEDADES_BANANA, fonteCIMBA } from '../config-site.js';
import { nf, pct, dataBR, escapar } from '../formatadores.js';
import { MESES, mesCurto, desenharTipologias, desenharEnvelope, desenharVariacao, desenharMedia, desenharSazonalidade, desenharRadar }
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
const estado = { fonte: 'cepea', nivel: 'produtor', padrao: 'primeira', periodo: TODOS, local: TODOS, serie: 'real', radar: 'real', custo: CUSTO_PADRAO[banana.slug] };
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

const ICONES = {
  semDados: '<path d="M5 27V17M13 27V11M21 27V19M3 30h26"/><circle cx="25" cy="9" r="5"/><path d="m28.6 12.6 3 3"/>',
  relogio: '<circle cx="16" cy="16" r="12"/><path d="M16 9v7l4.5 2.5"/>',
};

/** Cartão de "sem dados": ícone, o que houve, por quê e o que fazer. acoes = [{ rotulo, filtro: 'padrao:primeira' } | { rotulo, href }]. */
function estadoVazio({ icone = 'semDados', titulo, texto, acoes = [] }) {
  const botoes = acoes.map((a) => (a.href
    ? `<a class="botao-secundario" href="${a.href}">${escapar(a.rotulo)}</a>`
    : `<button type="button" class="botao-secundario" data-filtro="${a.filtro}">${escapar(a.rotulo)}</button>`)).join('');
  return `<section class="cartao estado-vazio" role="status">
    <span class="icone"><svg viewBox="0 0 32 32" aria-hidden="true">${ICONES[icone]}</svg></span>
    <h3>${escapar(titulo)}</h3>
    <p>${escapar(texto)}</p>
    ${botoes ? `<div class="acoes">${botoes}</div>` : ''}
  </section>`;
}

/** Botões do estado vazio que mexem num filtro (o mesmo efeito de o usuário trocar o filtro). */
function ligarAcoesDoVazio() {
  raiz.querySelectorAll('[data-filtro]').forEach((b) => {
    b.onclick = () => {
      const [id, valor] = b.dataset.filtro.split(':');
      const el = document.getElementById(`f-${id}`);
      el.value = valor;
      el.dispatchEvent(new Event('change'));
    };
  });
}

const nomeLocal = () => opcoesLocal().find((o) => o.valor === estado.local)?.rotulo ?? '';

/** O período (ano) vale para os itens de uma lista datada; "Todo o período" mantém tudo. */
const noPeriodo = (data) => estado.periodo === TODOS || data.startsWith(estado.periodo);

function desenharConteudo() {
  if (estado.fonte === 'ceasa') {
    raiz.innerHTML = estadoVazio({ icone: 'relogio', titulo: 'Cotações da CEASA em breve',
      texto: 'Esta fonte será publicada nas próximas etapas. Enquanto isso, você pode consultar as cotações do CEPEA.',
      acoes: [{ rotulo: 'Ver cotações do CEPEA', filtro: 'fonte:cepea' }] });
    ligarAcoesDoVazio();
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
    raiz.innerHTML = semBloco() + tipologias + cartaoCustos();   // o aviso de "sem dados" vem sempre primeiro
  } else {
    const periodo = bloco.periodos[estado.periodo];
    if (!periodo) {
      raiz.innerHTML = estadoVazio({ titulo: `Sem cotações de ${nomeLocal()} em ${estado.periodo}`,
        texto: 'O CEPEA não registrou preços para este local nesse ano. Escolha outro ano ou veja o período completo.',
        acoes: [{ rotulo: 'Ver todo o período', filtro: 'periodo:todos' }] }) + tipologias + cartaoCustos();
    } else {
      montarAnalises(tipologias, bloco, periodo);
    }
  }
  raiz.insertAdjacentHTML('beforeend', UNIDADES);
  desenharTipologias('g-tipologias', dados.tipologias.meses, dados.tipologias.series);
  ligarCustos();
  ligarAcoesDoVazio();
  if (bloco?.periodos[estado.periodo]) desenharAnalises(bloco, bloco.periodos[estado.periodo]);
}

/** Estado vazio quando a variedade não tem cotações em R$/kg no padrão selecionado. */
function semBloco() {
  const outras = VARIEDADES_BANANA.filter((v) => v.slug !== banana.slug && v.slug !== 'pacova')
    .map((v) => ({ rotulo: `Ver ${v.titulo}`, href: v.href }));
  if (banana.slug === 'pacova') {
    return estadoVazio({ titulo: 'A Pacovã ainda não tem preços em reais por quilo',
      texto: 'O CEPEA cotou a Pacovã principalmente por cento (100 frutos), e essas cotações vão só até 2019. Em quilo, há apenas uma cotação nos últimos anos, mostrada no gráfico abaixo.',
      acoes: outras });
  }
  if (estado.padrao === 'segunda') {
    return estadoVazio({ titulo: `Sem cotações de segunda para a ${banana.titulo}`,
      texto: 'Na base do CEPEA, só a Pacovã tem cotação de segunda. Para as demais variedades, os preços são de primeira.',
      acoes: [{ rotulo: 'Ver cotações de primeira', filtro: 'padrao:primeira' }] });
  }
  return estadoVazio({ titulo: 'Sem cotações para esta combinação de filtros',
    texto: 'Tente outro nível de mercado ou outro padrão comercial.',
    acoes: [{ rotulo: 'Ver produtor, primeira', filtro: 'padrao:primeira' }] });
}

function montarAnalises(tipologias, bloco, periodo) {
  const env = periodo.envelope;
  const anosSaz = periodo.sazonalidade.anos;
  const intervalo = (anos) => (anos.length > 1 ? `${anos[0]}–${anos[anos.length - 1]}` : String(anos[0]));
  raiz.innerHTML = `
    <div class="kpis kpis-3">${kpisHTML(bloco)}</div>
    <section class="cartao" id="c-radar">
      <div class="cartao-topo"><div><h2>Radar de preços</h2><p class="subtitulo" id="sub-radar"></p></div>
        <div class="abas" id="abas-radar" role="group" aria-label="Correção pela inflação">
          <button type="button" data-serie="real" aria-pressed="${estado.radar === 'real'}">Deflacionado (IGP-DI)</button>
          <button type="button" data-serie="nominal" aria-pressed="${estado.radar === 'nominal'}">Nominal</button>
        </div></div>
      ${caixaGrafico('g-radar')}
      <p class="fonte">${escapar(fonteCIMBA('HF Brasil/Cepea e FGV (IGP-DI)'))}</p>
    </section>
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
    ${tipologias}
    ${cartaoCustos()}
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

/** Radar de preços: os 3 anos que terminam no ano do filtro (ou no mais recente, em "Todo o período"). */
function desenharRadarDePrecos(bloco) {
  const porAno = {};
  bloco.mensal.meses.forEach((m, i) => {
    (porAno[m.slice(0, 4)] ||= Array(12).fill(null))[Number(m.slice(5, 7)) - 1] = bloco.mensal[estado.radar][i];
  });
  const base = estado.periodo === TODOS ? Math.max(...Object.keys(porAno).map(Number)) : Number(estado.periodo);
  const anos = [base, base - 1, base - 2].filter((a) => porAno[a]).map((a) => ({ ano: a, dados: porAno[a] }));
  const corrigido = estado.radar === 'real' ? `valores de ${mesCurto(dados.meta.igpdi_ate)}` : 'valores nominais';
  document.getElementById('sub-radar').textContent = `Reais por quilo, mensal · ${estado.periodo === TODOS
    ? 'últimos 3 anos' : anos.length > 1 ? `${anos[anos.length - 1].ano}–${base}` : base} · ${estado.nivel === 'atacado' ? 'atacado' : 'produtor'}, ${nomeLocal()} · ${corrigido}`;
  // O mês da última cotação é parcial quando faltam semanas para ele terminar
  const [ua, um, ud] = dados.meta.ultima_cotacao.split('-').map(Number);
  const diasNoMes = new Date(ua, um, 0).getDate();
  const parcial = base === ua && ud < diasNoMes - 6 ? { ano: ua, mes: um - 1, ate: `${String(ud).padStart(2, '0')}/${String(um).padStart(2, '0')}` } : null;
  desenharRadar('g-radar', anos, parcial);
}

function desenharAnalises(bloco, periodo) {
  desenharRadarDePrecos(bloco);
  document.querySelectorAll('#abas-radar button').forEach((b) => {
    b.onclick = () => {
      estado.radar = b.dataset.serie;
      document.querySelectorAll('#abas-radar button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenharRadarDePrecos(bloco);
    };
  });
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
