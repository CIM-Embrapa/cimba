import { MENU, NOME_COMPLETO, POLOS, SUBNAV_MERCADO_EXTERNO, VARIEDADES_BANANA } from '../config-site.js';

// Subitens mostrados só no menu mobile ("Mobile · Menu aberto" no Figma).
const SUBITENS = {
  'mercado-interno': [{ nome: 'Brasil', href: 'mercado-interno.html' },
    ...POLOS.map((p) => ({ nome: p.nome, href: `mercado-interno.html?polo=${p.slug}` }))],
  'mercado-externo': SUBNAV_MERCADO_EXTERNO.map(({ nome, href }) => ({ nome, href })),
  cotacao: VARIEDADES_BANANA.map(({ nome, href }) => ({ nome, href })),
};

const SETA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';

/** Página atual (arquivo + ?polo=) para marcar o subitem ativo do menu mobile. */
function paginaAtual() {
  const arquivo = location.pathname.split('/').pop() || 'index.html';
  const polo = new URLSearchParams(location.search).get('polo');
  if (arquivo === 'cotacao.html') return VARIEDADES_BANANA.find((v) => location.search.includes(`banana=${v.slug}`))?.href || VARIEDADES_BANANA[0].href;
  return polo ? `${arquivo}?polo=${polo}` : arquivo;
}

/** Barra de navegação. ativo = id do item do MENU (ex.: 'mercado-interno'). */
export function montarNavbar(ativo, destino = 'navbar') {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'navbar';
  const atual = paginaAtual();
  const item = (m) => {
    const corrente = m.id === ativo ? ' aria-current="page"' : '';
    const sub = SUBITENS[m.id];
    if (!sub) return `<a href="${m.href}"${corrente}>${m.rotulo}</a>`;
    const aberto = m.id === ativo;
    return `<div class="menu-grupo${aberto ? ' aberto' : ''}">
      <div class="menu-linha"><a href="${m.href}"${corrente}>${m.rotulo}</a>
        <button type="button" class="menu-expandir" aria-expanded="${aberto}" aria-label="Ver páginas de ${m.rotulo}">${SETA}</button></div>
      <div class="submenu">${sub.map((s) => `<a href="${s.href}"${s.href === atual ? ' class="atual"' : ''}>${s.nome}</a>`).join('')}</div>
    </div>`;
  };
  el.innerHTML = `
    <div class="container">
      <a class="marca" href="index.html" aria-label="${NOME_COMPLETO} — página inicial">
        <img src="img/logo-embrapa.png" alt="Embrapa">
        <span class="divisor"></span>
        <strong>${NOME_COMPLETO}</strong>
      </a>
      <button class="menu-botao" type="button" aria-expanded="false" aria-controls="menu-principal" aria-label="Abrir menu">
        <span></span><span></span><span></span></button>
      <nav class="menu" id="menu-principal" aria-label="Principal">
        <div class="menu-itens">${MENU.map(item).join('')}</div>
        <div class="menu-rodape"><span class="menu-selo" hidden></span>
          <span>Embrapa Mandioca e Fruticultura · Cruz das Almas, BA</span></div>
      </nav>
    </div>`;
  const botao = el.querySelector('.menu-botao');
  const menu = el.querySelector('.menu');
  const alternar = (aberto) => {
    menu.classList.toggle('aberto', aberto);
    document.body.classList.toggle('menu-aberto', aberto);
    botao.setAttribute('aria-expanded', String(aberto));
    botao.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
  };
  botao.addEventListener('click', () => alternar(!menu.classList.contains('aberto')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { alternar(false); botao.focus(); } });
  el.querySelectorAll('.menu-expandir').forEach((b) => b.addEventListener('click', () => {
    const grupo = b.closest('.menu-grupo');
    b.setAttribute('aria-expanded', String(grupo.classList.toggle('aberto')));
  }));
}

/** Texto "Dados atualizados em …" no rodapé do menu mobile (chamado pelo cabeçalho da página). */
export function seloNoMenu(selo) {
  const el = document.querySelector('.menu-selo');
  if (!el || !selo) return;
  el.textContent = selo.texto;
  el.classList.toggle('demo', !!selo.demo);
  el.hidden = false;
}
