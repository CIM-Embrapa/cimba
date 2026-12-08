import { POLOS } from '../config-site.js';

// Itens padrão (Mercado Interno): Brasil + polos.
const ITENS_MERCADO_INTERNO = [{ slug: 'brasil', nome: 'Brasil', href: 'mercado-interno.html' },
  ...POLOS.map((p) => ({ slug: p.slug, nome: p.nome, href: `mercado-interno.html?polo=${p.slug}` }))];

/**
 * Subnavegação azul. ativo = slug do item atual; itens = [{slug, nome, href}] (padrão: Brasil + polos).
 * Rola na horizontal sem barra visível; quando há itens escondidos, as pontas ganham
 * esmaecimento com desfoque e uma seta discreta de "anterior"/"próximo".
 */
export function montarSubnav(ativo, { itens = ITENS_MERCADO_INTERNO, rotulo = 'Brasil e polos', destino = 'subnav' } = {}) {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'subnav';
  el.setAttribute('aria-label', rotulo);

  el.innerHTML = `
    <div class="container subnav-moldura">
      <button type="button" class="subnav-seta anterior" aria-label="Itens anteriores" tabindex="-1" hidden>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg></button>
      <div class="subnav-trilho">${itens.map((i) => `
        <a class="chip" href="${i.href}"${i.slug === ativo ? ' aria-current="page"' : ''}>${i.nome}</a>`).join('')}
      </div>
      <button type="button" class="subnav-seta proximo" aria-label="Próximos itens" tabindex="-1" hidden>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button>
    </div>`;

  const moldura = el.querySelector('.subnav-moldura');
  const trilho = el.querySelector('.subnav-trilho');
  const [btnAnt, btnProx] = el.querySelectorAll('.subnav-seta');
  const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  // Mostra/esconde cada ponta conforme ainda haja conteúdo daquele lado (folga de 2 px).
  const atualizar = () => {
    const antes = trilho.scrollLeft > 2;
    const depois = trilho.scrollLeft + trilho.clientWidth < trilho.scrollWidth - 2;
    moldura.classList.toggle('tem-antes', antes);
    moldura.classList.toggle('tem-depois', depois);
    btnAnt.hidden = !antes;
    btnProx.hidden = !depois;
  };
  const rolar = (sentido) => trilho.scrollBy({ left: sentido * trilho.clientWidth * 0.7, behavior: suave });
  btnAnt.addEventListener('click', () => rolar(-1));
  btnProx.addEventListener('click', () => rolar(1));
  trilho.addEventListener('scroll', atualizar, { passive: true });
  new ResizeObserver(atualizar).observe(trilho);

  // Leva o item ativo para o centro (útil quando o polo está no fim da lista).
  const atual = trilho.querySelector('[aria-current="page"]');
  if (atual) trilho.scrollLeft = atual.offsetLeft - (trilho.clientWidth - atual.offsetWidth) / 2;
  atualizar();
}
