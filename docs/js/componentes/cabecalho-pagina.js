import { dataBR, escapar } from '../formatadores.js';
import { NOME_COMPLETO } from '../config-site.js';

/** Texto do selo verde a partir do manifest.json (ou aviso de demonstração). */
export function textoSelo(manifest) {
  if (!manifest) return null;
  if (manifest.demo) return { texto: 'Dados de demonstração (fictícios)', demo: true };
  return { texto: `Dados atualizados em ${dataBR(manifest.gerado_em)} · atualização diária`, demo: false };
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
