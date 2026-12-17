// Cálculos do Mercado Interno que o navegador faz sobre os JSON (Brasil, estados, polos e municípios).
// O pipeline entrega as séries anuais prontas (2001 em diante); aqui só recortamos por ano ou por "Todo o período".
import { ANO_INICIO } from '../config-site.js';

export const TODO = 'todo';

/** Campo de cada métrica na série dos municípios (municipios.json). */
export const CAMPO_MUN = { area_destinada: 'ad', area_colhida: 'ac', quantidade_mil_t: 'q', vbp_milhoes: 'v' };

const soma = (lista) => lista.reduce((s, v) => s + v, 0);
const validos = (lista) => lista.filter((v) => v != null);

/** Rendimento (t/ha) a partir da quantidade (mil t) e da área colhida (ha). */
export const rendimento = (qMilT, areaColhida) => (qMilT != null && areaColhida > 0 ? (qMilT * 1000) / areaColhida : null);

/**
 * Valor de uma métrica num ano ou no período todo.
 * Período todo = MÉDIA ANUAL (o rendimento é a razão das somas: quantidade total ÷ área colhida total).
 * get(chave) devolve a lista anual da métrica ('area_destinada', 'area_colhida', 'quantidade_mil_t', 'vbp_milhoes').
 */
function valor(get, anos, chave, ano) {
  if (chave === 'produtividade') {
    const q = get('quantidade_mil_t'); const a = get('area_colhida');
    if (ano === TODO) {
      const ok = anos.map((_, i) => i).filter((i) => q[i] != null && a[i] > 0);
      return ok.length ? rendimento(soma(ok.map((i) => q[i])), soma(ok.map((i) => a[i]))) : null;
    }
    const i = anos.indexOf(ano);
    return i < 0 ? null : rendimento(q[i], a[i]);
  }
  const s = get(chave);
  if (ano === TODO) { const v = validos(s); return v.length ? soma(v) / v.length : null; }
  const i = anos.indexOf(ano);
  return i < 0 ? null : s[i] ?? null;
}

/** Métrica de uma entidade com séries ({ anos, series }) — Brasil, estado ou polo. */
export const valorEntidade = (d, chave, ano) => valor((c) => d.series[c], d.anos, chave, ano);

/** Métrica de um município (série em m.ad / m.ac / m.q / m.v, mesma ordem de anos de municipios.json). */
export const valorMunicipio = (m, anos, chave, ano) => valor((c) => m[CAMPO_MUN[c]], anos, chave, ano);

/** Bloco no formato que montarKpis espera: valor e variação sobre o ano anterior (ou média, no período todo). */
export function kpisDoRecorte(d, ano, chaves) {
  const ultimo = d.anos[d.anos.length - 1];
  if (ano === TODO) {
    const out = { ano: ultimo, rotulo: `média ${d.anos[0]}–${ultimo}`, semVariacao: 'média anual do período' };
    chaves.forEach((c) => { out[c] = { valor: valorEntidade(d, c, TODO), var_pct: null }; });
    return out;
  }
  const i = d.anos.indexOf(ano);
  const out = { ano };
  chaves.forEach((c) => { out[c] = { valor: valorEntidade(d, c, ano), var_pct: i >= 0 ? d.variacao_anual_pct?.[c]?.[i] ?? null : null }; });
  return out;
}

/** Texto do recorte de tempo para legendas: "2024" ou "média anual 2001–2025". */
export const textoRecorte = (ano, d) => (ano === TODO ? `média anual ${d.anos[0]}–${d.anos[d.anos.length - 1]}` : String(ano));

/**
 * Quem avançou e quem recuou na produção: variação % da PRÓPRIA produção (quantidade) de cada município
 * entre o ano anterior e o ano escolhido. Em "Todo o período" compara o primeiro e o último ano da série.
 * Só entram municípios com produção > 0 nos dois anos: quem o IBGE não coletou (vazio/zero) não vira "queda de 100%"; minQ0 (mil t) exclui os
 * produtores muito pequenos, cujas variações percentuais enormes distorceriam o ranking.
 * Devolve { anoIni, anoFim, avancaram, recuaram } (até n de cada lado) ou { semBase: true } se não há ano anterior.
 */
export function avancouRecuou(municipios, anos, ano, n = 5, minQ0 = 0) {
  const iFim = ano === TODO ? anos.length - 1 : anos.indexOf(ano);
  const iIni = ano === TODO ? 0 : iFim - 1;
  if (iIni < 0 || iFim < 1) return { semBase: true };
  const itens = municipios.filter((m) => m.q[iIni] > 0 && m.q[iIni] >= minQ0 && m.q[iFim] > 0).map((m) => ({
    m, q0: m.q[iIni], q1: m.q[iFim], delta: (m.q[iFim] / m.q[iIni] - 1) * 100 }));
  return {
    anoIni: anos[iIni], anoFim: anos[iFim],
    avancaram: itens.filter((i) => i.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, n),
    recuaram: itens.filter((i) => i.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, n),
  };
}

/** Anos do filtro de período: [Todo o período, último, ..., 2001]. */
export function opcoesPeriodo(ultimoAno) {
  const anos = [];
  for (let a = ultimoAno; a >= ANO_INICIO; a -= 1) anos.push({ valor: a, rotulo: String(a) });
  return [{ valor: TODO, rotulo: 'Todo o período' }, ...anos];
}

/** Lê o valor de um <select> de período: número (ano) ou TODO. */
export const lerPeriodo = (v) => (v === TODO ? TODO : Number(v));

/**
 * Monta, a partir da série de um município (municipios.json), um objeto no mesmo formato do Brasil/estado
 * ({ anos, series, variacao_anual_pct, indice_base100 }), para a tela reaproveitar todos os gráficos.
 * deflator = fatores por ano (municipios.json › deflator_vbp) para o VBP do índice em R$ do último ano.
 */
export function entidadeMunicipio(m, anos, deflator = null) {
  const rend = anos.map((_, i) => rendimento(m.q[i], m.ac[i]));
  const series = { area_destinada: m.ad, area_colhida: m.ac, produtividade: rend, quantidade_mil_t: m.q, vbp_milhoes: m.v };
  const variacao = Object.fromEntries(Object.entries(series).map(([k, s]) =>
    [k, s.map((v, i) => (i > 0 && v != null && s[i - 1] > 0 ? (v / s[i - 1] - 1) * 100 : null))]));
  const vbpReal = deflator ? m.v.map((v, i) => (v != null && deflator[i] != null ? v * deflator[i] : null)) : m.v;
  const cols = { area_destinada: m.ad, area_colhida: m.ac, produtividade: rend, quantidade: m.q, vbp: vbpReal };
  const base = ['area_destinada', 'produtividade', 'quantidade', 'vbp'];
  const ib = anos.findIndex((_, i) => base.every((k) => cols[k][i] > 0));
  const indice = ib < 0 ? null : { ano_base: anos[ib], vbp_deflacionado: !!deflator, anos: anos.slice(ib),
    ...Object.fromEntries(Object.entries(cols).map(([k, s]) => [k, s.slice(ib).map((v) => (v == null ? null : (v / s[ib]) * 100))])) };
  return { anos, series, variacao_anual_pct: variacao, indice_base100: indice };
}
