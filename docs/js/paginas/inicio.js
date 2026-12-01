import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { POLOS, NOME_COMPLETO } from '../config-site.js';

const EIXOS = [
  ['Eixo 1', 'Mercado Interno', 'Área, produção, produtividade e valor da produção no Brasil, nos estados e nos polos.', 'mercado-interno.html'],
  ['Eixo 2', 'Mercado Externo', 'Exportações e importações brasileiras de banana, destinos e preços.', 'em-construcao.html?secao=Mercado%20Externo'],
  ['Eixo 3', 'Mercado de Trabalho', 'Emprego formal e remuneração na cadeia da bananicultura.', 'em-construcao.html?secao=Mercado%20de%20Trabalho'],
  ['Eixo 4', 'Cotação', 'Preços recebidos pelos produtores nas principais praças.', 'em-construcao.html?secao=Cota%C3%A7%C3%A3o'],
];

montarNavbar('inicio');
document.getElementById('conteudo').innerHTML = `
  <section class="hero"><div class="container">
    <h1>${NOME_COMPLETO}</h1>
    <p>Informação estratégica para a tomada de decisão na bananicultura.</p>
  </div></section>

  <section class="secao"><div class="container projeto">
    <div>
      <p class="kicker">O projeto</p>
      <h2>Dados que viram decisão</h2>
      <p class="corpo">O CIMBA reúne, organiza e atualiza dados de pesquisas nacionais e internacionais sobre o agronegócio da banana, para apoiar produtores, empresários e instituições da fruticultura.</p>
      <ul class="pontos">
        <li><b>Séries históricas</b><span>Evolução de área, produção, produtividade e valor ao longo dos anos.</span></li>
        <li><b>Visão por polo</b><span>Os principais polos produtores acompanhados de perto.</span></li>
        <li><b>Atualização automática</b><span>Os dados são recalculados diariamente a partir das fontes oficiais.</span></li>
      </ul>
      <a class="link-forte" href="sobre.html">Saiba mais sobre o projeto →</a>
    </div>
    <div class="foto" role="img" aria-label="Bananal"></div>
  </div></section>

  <section class="secao eixos"><div class="container">
    <p class="kicker">Eixos de informação</p>
    <h2>Explore por tema</h2>
    <p class="lead">Quatro eixos organizam os indicadores do CIMBA.</p>
    <div class="eixos-grade">${EIXOS.map(([n, t, d, h]) => `
      <a class="eixo" href="${h}"><span class="n">${n}</span><span class="barra"></span><h3>${t}</h3><p>${d}</p><span class="ver">Ver →</span></a>`).join('')}
    </div>
  </div></section>

  <section class="secao"><div class="container mapas">
    <div>
      <p class="kicker">Mapas</p>
      <h2>Onde a banana é produzida</h2>
      <p class="lead">Veja a distribuição da produção pelos estados e pelos municípios dos polos.</p>
      <a class="botao" href="mercado-interno.html">Abrir o mercado interno →</a>
    </div>
    <div class="imagem" role="img" aria-label="Mapa do Brasil"></div>
  </div></section>

  <section class="secao polos"><div class="container">
    <p class="kicker">Polos</p>
    <h2>Polos de produção monitorados</h2>
    <p class="lead">Selecione um polo para acompanhar seus indicadores.</p>
    <div class="polos-grade">${POLOS.map((p) => `
      <a class="polo-cartao" href="mercado-interno.html?polo=${p.slug}"><i style="background:${p.cor}"></i>
      <div><b>${p.nome}</b><span>${p.estado}</span></div><em>→</em></a>`).join('')}
    </div>
    <p class="nota">Municípios fora dos polos aparecem como “Fora dos polos monitorados”.</p>
  </div></section>

  <section class="secao"><div class="container">
    <div class="cabeca-secao"><div><p class="kicker">Notícias</p><h2>Fique por dentro</h2></div>
      <a class="link-sublinhado" href="em-construcao.html?secao=Not%C3%ADcias">Ver todas</a></div>
    <div class="noticias">${['Safra', 'Mercado', 'Pesquisa'].map((k) => `
      <article class="noticia"><div class="foto"></div><p class="kicker">${k}</p>
      <h3>Título da notícia (exemplo)</h3><p>Texto de exemplo para a área de notícias.</p><time>—</time></article>`).join('')}
    </div>
  </div></section>

  <section class="secao"><div class="container">
    <p class="kicker">Links úteis</p><h2>Continue explorando</h2>
    <div class="links-grade">
      ${[['IBGE', 'Pesquisa Agrícola Municipal', 'https://sidra.ibge.gov.br/'], ['Embrapa', 'Mandioca e Fruticultura', 'https://www.embrapa.br/mandioca-e-fruticultura'],
         ['Comex Stat', 'Comércio exterior', 'https://comexstat.mdic.gov.br/'], ['FAOSTAT', 'Estatísticas mundiais', 'https://www.fao.org/faostat/']]
        .map(([t, d, h]) => `<a class="link-cartao" href="${h}" target="_blank" rel="noopener"><span class="tra"></span><h3>${t}</h3><p>${d}</p><span class="acessar">Acessar →</span></a>`).join('')}
    </div>
  </div></section>`;
montarRodape();
