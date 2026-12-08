import { dataBR, escapar } from '../formatadores.js';
import { NOME_COMPLETO } from '../config-site.js';

/**
 * Texto do selo verde a partir do manifest.json (ou aviso de demonstração).
 * idDataset (opcional): usa a data, a periodicidade e o status do conjunto da página,
 * porque cada fonte tem seu próprio calendário (ex.: 'me-mundo', 'mi-brasil').
 */
export function textoSelo(manifest, idDataset = 'mi-brasil') {
  if (!manifest) return null;
  const d = (manifest.datasets || []).find((x) => x.id === idDataset) || {};
  const demo = d.demo ?? manifest.demo;
  if (demo) return { texto: 'Dados de demonstração (fictícios)', demo: true };
  const data = d.atualizado_em || manifest.gerado_em;
  return { texto: `Dados atualizados em ${dataBR(data)} · atualização ${d.periodicidade || 'anual'}`, demo: false };
}

/**
 * Cabeçalho da página: caminho (breadcrumb), selo, título, subtítulo e filtros opcionais.
 * filtros = [{ id, rotulo, opcoes: [{valor, rotulo}], desabilitado, dica }]
 */
export function montarCabecalho({ caminho = [], atual, titulo, subtitulo = '', selo = null, filtros = [] }, destino = 'cabecalho') {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'cabecalho-pagina';
  const trilha = [{ rotulo: NOME_COMPLETO, href: 'index.html' }, ...caminho]
    .map((c) => (c.href ? `<a href="${c.href}">${escapar(c.rotulo)}</a>` : `<span>${escapar(c.rotulo)}</span>`))
    .concat(`<span class="atual">${escapar(atual)}</span>`)
    .join('<span aria-hidden="true">›</span>');
  el.innerHTML = `
    <div class="container">
      <div class="topo">
        <nav class="caminho" aria-label="Você está em">${trilha}</nav>
        ${selo ? `<span class="selo${selo.demo ? ' demo' : ''}">${escapar(selo.texto)}</span>` : ''}
      </div>
      <h1>${escapar(titulo)}</h1>
      ${subtitulo ? `<p class="sub">${escapar(subtitulo)}</p>` : ''}
      ${filtros.length ? `<div class="filtros">${filtros.map((f) => `
        <div class="filtro"><label for="${f.id}">${escapar(f.rotulo)}</label>
        <select id="${f.id}"${f.desabilitado ? ' disabled' : ''}${f.dica ? ` title="${escapar(f.dica)}"` : ''}>
          ${f.opcoes.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.rotulo)}</option>`).join('')}
        </select></div>`).join('')}</div>` : ''}
    </div>`;
}
