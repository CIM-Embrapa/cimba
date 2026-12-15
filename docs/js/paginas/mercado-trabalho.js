// Mercado de Trabalho (Novo CAGED, CNAE 0133-4/02 Cultivo de banana).
// O JSON traz os valores MENSAIS (admissões, desligamentos e somas de salário); aqui só somamos os meses
// do período escolhido. O perfil (idade, escolaridade, sexo × raça-cor) é o de quem foi admitido.
import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho, textoSelo } from '../componentes/cabecalho-pagina.js';
import { cartao, caixaGrafico } from '../componentes/cartao.js';
import { getJSON } from '../api.js';
import { UF_ALFABETICA, fonteCIMBA } from '../config-site.js';
import { nf, pct, escapar } from '../formatadores.js';
import { carregarMalha, desenharMapaUF, legendaMapaHTML, quintis } from '../charts/mapa-uf.js';
import { desenharSalario, desenharSaldo, desenharIdade, barrasHTML, perfilHTML, COR_MAPA_SALARIO } from '../charts/trabalho.js';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const TODO = 'todo';
const MIN_ADMISSOES_MAPA = 10;      // estados com menos admissões com salário válido ficam sem cor

const raiz = document.getElementById('conteudo');
const estado = { periodo: null, uf: '', mun: '', real: true };
let dados = null;
let dadosMun = null;      // blocos dos municípios (caged-municipios.json), baixados só quando alguém escolhe um município

montarNavbar('mercado-trabalho');
montarRodape();

// ---- somas a partir do JSON ---------------------------------------------------------------
const meta = () => dados.meta;
const mesesNoAno = (ano) => (ano === meta().ultimo_ano ? meta().ultimo_mes : 12);
const parcial = (ano) => mesesNoAno(ano) < 12;
const rotuloAno = (ano) => (parcial(ano) ? `${ano} (jan–${MESES[mesesNoAno(ano) - 1]})` : String(ano));
const mesAno = (aaaamm) => `${MESES[(aaaamm % 100) - 1]}/${Math.floor(aaaamm / 100)}`;
const infoMun = () => dados.meta.municipios.find((m) => m.c === estado.mun);
const bloco = (uf = estado.uf) => (estado.mun && dadosMun?.[estado.mun] ? dadosMun[estado.mun] : uf ? dados.ufs[uf] : dados.brasil);
const nomeLocal = () => (estado.mun ? `${infoMun()?.n ?? 'Município'} · ${estado.uf}` : estado.uf ? dados.ufs[estado.uf].nome : 'Brasil');

/** Soma um campo mensal no ano (de janeiro até ateMes) ou no período todo (ano = TODO). */
function soma(b, campo, ano, ateMes = 12) {
  const serie = b?.mensal?.[campo];
  if (!serie) return 0;
  if (ano === TODO) return serie.reduce((s, v) => s + (v || 0), 0);
  const i0 = (ano - meta().primeiro_ano) * 12;
  if (i0 < 0) return 0;
  let t = 0;
  for (let m = 0; m < ateMes; m += 1) t += serie[i0 + m] || 0;
  return t;
}

const salario = (b, ano, real = estado.real, ateMes = 12) => {
  const n = soma(b, 'sal_n', ano, ateMes);
  return n > 0 ? soma(b, real ? 'sal_soma_real' : 'sal_soma', ano, ateMes) / n : null;
};

/** Soma o perfil (idade, escolaridade ou sexo_raca) do ano ou de todos os anos. */
function perfil(b, chave, ano) {
  const anos = ano === TODO ? dados.anos : [ano];
  const somaListas = (listas) => listas.reduce((acc, l) => acc.map((v, i) => v + (l?.[i] || 0)));
  if (chave !== 'sexo_raca') return somaListas(anos.map((a) => b[chave][a]).filter(Boolean).concat([b[chave][anos[0]].map(() => 0)]));
  const partes = anos.map((a) => b.sexo_raca[a]).filter(Boolean);
  const vazio = { homens: meta().racas.map(() => 0), mulheres: meta().racas.map(() => 0), sexo: [0, 0], sem_raca: 0 };
  return partes.reduce((acc, p) => ({ homens: acc.homens.map((v, i) => v + p.homens[i]), mulheres: acc.mulheres.map((v, i) => v + p.mulheres[i]),
    sexo: acc.sexo.map((v, i) => v + p.sexo[i]), sem_raca: acc.sem_raca + p.sem_raca }), vazio);
}

// ---- página ---------------------------------------------------------------------------------
async function iniciar() {
  let manifest = null;
  try {
    [manifest, dados] = await Promise.all([getJSON('manifest.json'), getJSON('mercado-trabalho/caged.json')]);
  } catch (e) {
    raiz.innerHTML = `<p class="erro">Não foi possível carregar os dados. ${escapar(e.message)}</p>`;
    return;
  }
  await carregarMalha();
  const anos = [...dados.anos].reverse();
  estado.periodo = parcial(meta().ultimo_ano) ? meta().ultimo_ano - 1 : meta().ultimo_ano;   // último ano completo

  montarCabecalho({
    caminho: [], atual: 'Mercado de Trabalho', titulo: 'Mercado de Trabalho',
    subtitulo: 'Salários, saldo de empregos formais e perfil dos trabalhadores admitidos no cultivo de banana.',
    selo: textoSelo(manifest, 'mt-caged'),
    filtros: [
      { id: 'f-periodo', rotulo: 'Período',
        opcoes: [...anos.map((a) => ({ valor: a, rotulo: rotuloAno(a) })),
          { valor: TODO, rotulo: `Todo o período (${meta().primeiro_ano}–${MESES[meta().ultimo_mes - 1]}/${meta().ultimo_ano})` }] },
      { id: 'f-uf', rotulo: 'Estado', opcoes: [{ valor: '', rotulo: 'Todos os estados' },
        ...UF_ALFABETICA.filter(([s]) => dados.ufs[s]).map(([s, n]) => ({ valor: s, rotulo: n }))] },
      { id: 'f-mun', rotulo: 'Município', opcoes: [{ valor: '', rotulo: 'Todos os municípios' }], desabilitado: true,
        dica: 'Escolha um estado para filtrar por município' },
    ],
  });
  const fp = document.getElementById('f-periodo');
  fp.value = String(estado.periodo);
  fp.onchange = (e) => { estado.periodo = e.target.value === TODO ? TODO : Number(e.target.value); desenhar(); };
  document.getElementById('f-uf').onchange = (e) => { escolherUF(e.target.value); };
  document.getElementById('f-mun').onchange = (e) => { escolherMunicipio(e.target.value); };
  montarEsqueleto();
  desenhar();
}

const FONTE = fonteCIMBA('Novo CAGED (MTE/PDET), CNAE 0133-4/02 (cultivo de banana)');

/** Troca o estado do filtro: zera o município e refaz a lista de municípios daquele estado (em ordem alfabética). */
function escolherUF(sigla) {
  estado.uf = sigla; estado.mun = '';
  document.getElementById('f-uf').value = sigla;
  const sel = document.getElementById('f-mun');
  const lista = dados.meta.municipios.filter((m) => m.u === sigla).sort((a, b) => a.n.localeCompare(b.n, 'pt-BR'));
  sel.innerHTML = `<option value="">Todos os municípios</option>${lista.map((m) => `<option value="${m.c}">${escapar(m.n)}</option>`).join('')}`;
  sel.disabled = !sigla || !lista.length;
  sel.title = sel.disabled ? 'Escolha um estado para filtrar por município' : '';
  desenhar();
}

async function escolherMunicipio(cod) {
  estado.mun = cod;
  if (cod && !dadosMun) {
    try { dadosMun = (await getJSON('mercado-trabalho/caged-municipios.json')).municipios; }
    catch (e) { estado.mun = ''; document.getElementById('f-mun').value = ''; raiz.insertAdjacentHTML('afterbegin', `<p class="erro">Não foi possível carregar os dados dos municípios. ${escapar(e.message)}</p>`); return; }
  }
  desenhar();
}

function montarEsqueleto() {
  const notaParcial = parcial(meta().ultimo_ano)
    ? ` * ${meta().ultimo_ano}: janeiro a ${['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][meta().ultimo_mes - 1]}.` : '';
  raiz.innerHTML = `
    <div class="kpis kpis-3" id="kpis"></div>
    <div class="grade-2">
      <section class="cartao" id="c-salario">
        <div class="cartao-topo">
          <div><h2>Salário médio de admissão</h2><p class="subtitulo" data-sub></p></div>
          <div class="abas" id="abas-deflator" role="group" aria-label="Valores">
            <button type="button" data-real="1" aria-pressed="true">Deflacionado (IGP-DI)</button>
            <button type="button" data-real="0" aria-pressed="false">Nominal</button>
          </div>
        </div>
        ${caixaGrafico('g-salario', true)}
        <p class="fonte">${escapar(FONTE)} Média dos salários de admissão (sem trabalho intermitente).${notaParcial}</p>
      </section>
      ${cartao({ titulo: 'Salário médio de admissão por estado', subtitulo: ' ', id: 'c-mapa',
    corpo: `${caixaGrafico('g-mapa', true)}<div id="leg-mapa"></div><p class="dica-mapa so-mobile">Toque em um estado para ver os valores.</p>`,
    fonte: `${FONTE} Estados com menos de ${MIN_ADMISSOES_MAPA} admissões no período ficam em cinza. Clique em um estado para filtrar a página.` })}
    </div>
    <div class="grade-2">
      ${cartao({ titulo: 'Saldo anual de empregos formais', subtitulo: ' ', id: 'c-saldo',
    corpo: `<div class="legenda-polos legenda-saldo"><span><i style="background:#00773d"></i>Saldo positivo</span><span><i style="background:#c0392b"></i>Saldo negativo</span></div>${caixaGrafico('g-saldo')}`,
    fonte: `${FONTE}${notaParcial}` })}
      ${cartao({ titulo: 'Admitidos por grupos de idade', subtitulo: ' ', id: 'c-idade',
    corpo: `<div class="so-desktop">${caixaGrafico('g-idade')}</div><div class="barras-h barras-cheias so-mobile" id="b-idade"></div>`, fonte: FONTE })}
    </div>
    <div class="grade-2">
      ${cartao({ titulo: 'Perfil dos admitidos', subtitulo: ' ', id: 'c-perfil', corpo: '<div class="perfil" id="perfil"></div>', fonte: FONTE })}
      ${cartao({ titulo: 'Admitidos por grau de escolaridade', subtitulo: ' ', id: 'c-escol',
    corpo: '<div class="barras-h barras-cheias" id="b-escol"></div>', fonte: `${FONTE} “Pós-graduação” reúne mestrado, doutorado e pós-graduação; “Superior completo” é só a graduação.` })}
    </div>`;

  document.querySelectorAll('#abas-deflator button').forEach((b) => {
    b.onclick = () => {
      estado.real = b.dataset.real === '1';
      document.querySelectorAll('#abas-deflator button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenharSalarios();
      desenharMapa();
    };
  });
}

const sub = (id, texto) => { document.querySelector(`#${id} [data-sub]`).textContent = texto; };
const textoPeriodo = () => (estado.periodo === TODO
  ? `${meta().primeiro_ano}–${mesAno(meta().ultimo_ano * 100 + meta().ultimo_mes)}` : rotuloAno(estado.periodo));
const textoValores = () => (estado.real ? `R$ de ${mesAno(meta().base_deflator)} (IGP-DI)` : 'valores nominais');

function desenhar() {
  desenharKpis();
  desenharSalarios();
  desenharMapa();
  desenharSaldos();
  desenharPerfis();
}

/** valor já vem formatado (HTML); dica = texto ao passar o mouse sobre o valor. */
function kpi(rotulo, valor, unidade, variacao, dica = '') {
  const sentido = variacao == null ? '' : variacao.valor < 0 ? 'baixa' : 'alta';
  const seta = variacao == null ? '' : variacao.valor < 0 ? '▼' : '▲';
  return `<div class="cartao kpi"><div class="rotulo">${escapar(rotulo)}</div>
    <div class="valor"${dica ? ` title="${escapar(dica)}"` : ''}>${valor}${unidade ? `<small>${escapar(unidade)}</small>` : ''}</div>
    <div class="variacao ${sentido}"${variacao?.titulo ? ` title="${escapar(variacao.titulo)}"` : ''}>${variacao == null ? 'sem comparação no período'
    : `<b>${seta} ${variacao.texto}</b> ${escapar(variacao.base)}`}</div></div>`;
}

function desenharKpis() {
  const b = bloco();
  const ano = estado.periodo;
  const ateMes = ano === TODO ? 12 : mesesNoAno(ano);
  const anterior = ano !== TODO && ano > meta().primeiro_ano ? ano - 1 : null;
  const base = anterior == null ? '' : `vs. ${parcial(ano) ? `jan–${MESES[ateMes - 1]} ` : ''}${anterior}`;
  const adm = soma(b, 'adm', ano, ateMes);
  const saldo = adm - soma(b, 'desl', ano, ateMes);
  const sal = salario(b, ano, false, ateMes);
  let vSal = null; let vSaldo = null; let vAdm = null;
  if (anterior != null) {
    const salAnt = salario(b, anterior, false, ateMes);
    const admAnt = soma(b, 'adm', anterior, ateMes);
    const saldoAnt = admAnt - soma(b, 'desl', anterior, ateMes);
    if (sal != null && salAnt) { const v = (sal / salAnt - 1) * 100; vSal = { valor: v, texto: pct(v), base }; }
    if (admAnt > 0) { const v = (adm / admAnt - 1) * 100; vAdm = { valor: v, texto: pct(v), base }; }
    const d = saldo - saldoAnt;      // saldo pode ser negativo: a variação vai em vagas, não em %
    vSaldo = { valor: d, texto: `${nf(Math.abs(d))} vagas`, base, titulo: `Saldo de ${anterior}: ${saldoAnt > 0 ? '+' : ''}${nf(saldoAnt)} vagas` };
  }
  const periodo = textoPeriodo();
  document.getElementById('kpis').innerHTML = [
    kpi(`Salário médio de admissão · ${periodo}`, sal == null ? '—' : `R$&nbsp;${nf(sal)}`, '', vSal, 'Valor nominal (sem deflacionar)'),
    kpi(`Saldo de empregos formais · ${periodo}`, `${saldo > 0 ? '+' : ''}${nf(saldo)}`, 'vagas', vSaldo),
    kpi(`Admissões · ${periodo}`, adm >= 1000 ? nf(adm / 1000, 1) : nf(adm), adm >= 1000 ? 'mil' : 'pessoas', vAdm),
  ].join('');
}

const rotulosAnos = () => dados.anos.map((a) => (parcial(a) ? `${a}*` : String(a)));

function desenharSalarios() {
  const b = bloco();
  sub('c-salario', `Reais por mês · ${textoValores()} · ${nomeLocal()}`);
  desenharSalario('g-salario', rotulosAnos(), dados.anos.map((a) => salario(b, a, estado.real, mesesNoAno(a))));
}

function desenharMapa() {
  const ano = estado.periodo;
  sub('c-mapa', `Reais por mês · ${textoValores()} · ${textoPeriodo()}`);
  const valores = {};
  Object.entries(dados.ufs).forEach(([s, b]) => {
    if (soma(b, 'sal_n', ano, ano === TODO ? 12 : mesesNoAno(ano)) >= MIN_ADMISSOES_MAPA) {
      valores[s] = salario(b, ano, estado.real, ano === TODO ? 12 : mesesNoAno(ano));
    }
  });
  const { classes, quebras } = quintis(valores);
  document.getElementById('leg-mapa').innerHTML = legendaMapaHTML(COR_MAPA_SALARIO, quebras, { decimais: 0, unidade: 'R$/mês' });
  desenharMapaUF('g-mapa', { valores, classes }, {
    unidade: 'R$/mês', decimais: 0, cor: COR_MAPA_SALARIO, selecionado: estado.uf,
    aoClicar: (sigla) => {
      if (!sigla || !dados.ufs[sigla]) return;
      escolherUF(estado.uf === sigla ? '' : sigla);
    },
  });
}

function desenharSaldos() {
  const b = bloco();
  const ult = meta().ultimo_ano;
  sub('c-saldo', `Admissões menos desligamentos · ${meta().primeiro_ano}–${ult} · ${nomeLocal()}`);
  const saldos = dados.anos.map((a) => soma(b, 'adm', a) - soma(b, 'desl', a));
  desenharSaldo('g-saldo', rotulosAnos(), saldos, parcial(ult) ? dados.anos.length - 1 : -1);
}

function desenharPerfis() {
  const b = bloco();
  const ano = estado.periodo;
  const local = `${textoPeriodo()} · ${nomeLocal()}`;
  const idade = perfil(b, 'idade', ano);
  sub('c-idade', `Pessoas admitidas, faixas de 5 anos · ${local}`);
  desenharIdade('g-idade', meta().faixas_idade, idade);
  document.getElementById('b-idade').innerHTML = barrasHTML(meta().faixas_idade, idade);

  sub('c-escol', `Pessoas admitidas · ${local}`);
  document.getElementById('b-escol').innerHTML = barrasHTML(meta().escolaridade, perfil(b, 'escolaridade', ano));

  const p = perfil(b, 'sexo_raca', ano);
  sub('c-perfil', `Sexo × raça-cor · % das pessoas admitidas · ${local}`);
  const total = p.sexo[0] + p.sexo[1];
  // Em 2020–2021 muitos registros vinham sem raça-cor: avisa quando eles pesam (≥ 1% dos admitidos)
  const fatia = total ? (p.sem_raca / total) * 100 : 0;
  const nota = fatia >= 1 ? `${nf(p.sem_raca)} admitidos (${nf(fatia, 0)}%) sem raça-cor informada não entram neste quadro.` : '';
  document.getElementById('perfil').innerHTML = perfilHTML(p, meta().racas, `Total: ${nf(total)} admitidos · ${textoPeriodo()}`, nota);
}

iniciar();
