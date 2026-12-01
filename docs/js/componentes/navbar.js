import { MENU, NOME_SITE } from '../config-site.js';

/** Barra de navegação. ativo = id do item do MENU (ex.: 'mercado-interno'). */
export function montarNavbar(ativo, destino = 'navbar') {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'navbar';
  el.innerHTML = `
    <div class="container">
      <a class="marca" href="index.html" aria-label="${NOME_SITE} — página inicial">
        <img src="img/logo-embrapa.jpg" alt="Embrapa">
        <span class="divisor"></span>
        <strong>${NOME_SITE}</strong>
      </a>
      <button class="menu-botao" type="button" aria-expanded="false" aria-controls="menu-principal">Menu</button>
      <nav class="menu" id="menu-principal" aria-label="Principal">
        ${MENU.map((m) => `<a href="${m.href}"${m.id === ativo ? ' aria-current="page"' : ''}>${m.rotulo}</a>`).join('')}
      </nav>
    </div>`;
  const botao = el.querySelector('.menu-botao');
  const menu = el.querySelector('.menu');
  botao.addEventListener('click', () => {
    const aberto = menu.classList.toggle('aberto');
    botao.setAttribute('aria-expanded', String(aberto));
  });
}
