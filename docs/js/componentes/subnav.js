import { POLOS } from '../config-site.js';

/** Subnavegação azul: Brasil + polos. ativo = 'brasil' ou slug do polo. */
export function montarSubnav(ativo, destino = 'subnav') {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'subnav';
  const itens = [{ slug: 'brasil', nome: 'Brasil', href: 'mercado-interno.html' },
    ...POLOS.map((p) => ({ slug: p.slug, nome: p.nome, href: `mercado-interno.html?polo=${p.slug}` }))];
  el.innerHTML = `<div class="container" role="navigation" aria-label="Brasil e polos">${
    itens.map((i) => `<a class="chip" href="${i.href}"${i.slug === ativo ? ' aria-current="page"' : ''}>${i.nome}</a>`).join('')}</div>`;
}
