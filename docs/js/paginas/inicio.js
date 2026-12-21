import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { POLOS, NOME_COMPLETO } from '../config-site.js';
import { mapaSatelite } from '../componentes/mapa-satelite.js';
import { getJSON } from '../api.js';

// Quantidade de polos por extenso, para o título da seção de polos.
const POR_EXTENSO = { 10: 'Dez', 11: 'Onze', 12: 'Doze', 13: 'Treze', 14: 'Catorze', 15: 'Quinze', 16: 'Dezesseis' };

// Textos e ordem seguem a tela "Início" do protótipo no Figma.
const EIXOS = [
  ['01', 'Mercado Interno', 'Área, rendimento, quantidade produzida e valor da produção por região.', 'mercado-interno.html'],
  ['02', 'Mercado Externo', 'Exportações, importações e o cenário mundial da banana.', 'exportacoes.html'],
  ['03', 'Mercado de Trabalho', 'Empregos e salários na cadeia produtiva.', 'mercado-trabalho.html'],
  ['04', 'Cotação', 'Preços ao produtor e no atacado, variação semanal, inflação e sazonalidade.', 'cotacao.html'],
];

// Notícias: um objeto por notícia, todas com os mesmos campos. A lista é ordenada da mais recente para a mais antiga
// (basta acrescentar uma linha; a ordem é calculada pela data em formato AAAA-MM-DD).
const NOTICIAS = [
  { data: '2026-12-14', imagem: 'img/web/noticia-1.jpg', alt: 'Bananas maduras empilhadas em uma banca', fonte: 'Embrapa',
    titulo: 'Embrapa cria o CIMBA: Centro de Inteligência e Mercado da Banana',
    resumo: 'O CIMBA reúne, em um só lugar, informações sobre a produção, o comércio e os preços da banana.', link: '' },
  { data: '2026-09-30', imagem: 'img/web/noticia-3.jpg', alt: 'Sigatoka-negra da bananeira', fonte: 'Embrapa',
    titulo: 'Embrapa lança publicação técnica sobre a sigatoka-negra da bananeira no Brasil',
    resumo: 'A publicação técnica reúne informações sobre a sigatoka-negra, doença que atinge as bananeiras no Brasil.',
    link: 'https://www.embrapa.br/busca-de-noticias/-/noticia/148257872/embrapa-lanca-publicacao-tecnica-sobre--a-sigatoka-negra-da-bananeira-no-brasil?p_auth=MLEnKilE#p_buscanoticia_WAR_pcebusca' },
  { data: '2025-08-26', imagem: 'img/web/noticia-2.jpg', alt: 'Bananeiras', fonte: 'Embrapa',
    titulo: 'Duas cultivares da Embrapa são resistentes à mais grave doença mundial das bananeiras',
    resumo: 'Duas cultivares desenvolvidas pela Embrapa apresentam resistência à doença mais grave das bananeiras no mundo.',
    link: 'https://www.embrapa.br/web/portal/busca-de-noticias/-/noticia/102605261/duas-cultivares-da-embrapa-sao-resistentes-a-mais-grave-doenca-mundial-das-bananeiras' },
].sort((x, y) => y.data.localeCompare(x.data));
const dataNoticia = (iso) => iso.split('-').reverse().join('/');

const LINKS = [
  ['Associações e cooperativas', 'Entidades que representam e organizam os produtores.', 'explorar.html#associacoes'],
  ['Precificação da banana', 'Referências de preço e cotação do mercado.', 'explorar.html#precificacao'],
  ['Cultivares', 'Variedades de banana e suas características.', 'explorar.html#cultivares'],
  ['Projetos de desenvolvimento', 'Iniciativas voltadas ao desenvolvimento da bananicultura.', 'explorar.html#projetos'],
];
const EM_CONSTRUCAO = (secao) => `em-construcao.html?secao=${encodeURIComponent(secao)}`;

montarNavbar('inicio');
document.getElementById('conteudo').innerHTML = `
  <section class="hero"><div class="container">
    <h1>CIMBA</h1>
    <p>${NOME_COMPLETO}</p>
  </div></section>

  <section class="secao"><div class="container projeto">
    <img class="foto" src="img/web/projeto.jpg" alt="Cacho de banana verde na bananeira" loading="lazy">
    <div>
      <p class="kicker">O projeto</p>
      <h2>Conhecimento que apoia a decisão no campo e no mercado</h2>
      <p class="corpo">O Centro de Inteligência e Mercado da Banana (CIMBA), da Embrapa Mandioca e Fruticultura, reúne em um só lugar os principais números da banana no Brasil e no mundo. Aqui você acompanha a produção no país e  nos 15 principais polos produtores. Também encontra informações do comércio exterior, do mercado de trabalho, além de cotações de preços e custos de produção. Os dados vêm de fontes oficiais e de pesquisa, e são atualizados sempre que cada fonte divulga novos números. Aqui você navega por gráficos, mapas e tabelas fáceis de consultar. O objetivo é apoiar quem produz, negocia ou pesquisa banana.</p>
      <ul class="pontos">
        <li><b>Informação reunida</b><span>Dados do Brasil e do mundo em um só lugar.</span></li>
        <li><b>Visão de mercado</b><span>Preços, exportações e custos lado a lado.</span></li>
        <li><b>Apoio à decisão</b><span>Painéis claros para quem produz e para quem negocia.</span></li>
      </ul>
      <a class="link-forte" href="sobre.html">Saiba mais sobre a nossa metodologia →</a>
    </div>
  </div></section>

  <section class="secao eixos"><div class="container">
    <p class="kicker">Onde explorar</p>
    <h2>Quatro eixos para entender a bananicultura</h2>
    <p class="lead">Escolha um eixo e navegue por gráficos, mapas e tabelas atualizados.</p>
    <div class="eixos-grade">${EIXOS.map(([n, t, d, h]) => `
      <a class="eixo" href="${h}"><span class="n">${n}</span><span class="barra"></span><h3>${t}</h3><p>${d}</p><span class="ver">Ver dados →</span></a>`).join('')}
    </div>
  </div></section>

  <section class="secao"><div class="container mapas">
    <div>
      <p class="kicker">Mapa da Banana</p>
      <h2>Visualize a bananicultura no território</h2>
      <p class="lead" >Veja onde estão os polos e os municípios que mais produzem banana no Brasil e navegue pelo mapa para comparar regiões.</p>
      <a class="botao" href="${EM_CONSTRUCAO('Mapa da Banana')}">Abrir o Mapa da Banana →</a>
    </div>
    <figure class="mapa-figura">
      <div class="imagem mapa-inicio" id="mapa-inicio" role="region" aria-label="Mapa de satélite com os municípios do Polo Vale do Ribeira"></div>
      <figcaption>Exemplificação: Polo Vale do Ribeira.</figcaption>
    </figure>
  </div></section>

  <section class="secao polos"><div class="container">
    <p class="kicker">Polos produtores</p>
    <h2>${POR_EXTENSO[POLOS.length] || POLOS.length} polos acompanhados de perto</h2>
    <p class="lead" >Compare produção e preços de cada polo e entenda onde a banana é cultivada.</p>
    <div class="polos-grade">${POLOS.map((p) => `
      <a class="polo-cartao" href="mercado-interno.html?polo=${p.slug}"><i style="background:${p.cor}"></i>
      <div><b>${p.nome}</b><span>${p.estado}</span></div><em>→</em></a>`).join('')}
    </div>
    <p class="nota">As cores acompanham a legenda dos polos nos gráficos e mapas do Mercado Interno.</p>
  </div></section>

  <section class="secao"><div class="container">
    <div class="cabeca-secao"><div><p class="kicker">Notícias</p><h2>Últimas notícias</h2></div>
      <a class="link-sublinhado" href="${EM_CONSTRUCAO('Notícias')}">Todas as notícias →</a></div>
    <div class="noticias">${NOTICIAS.map((n) => `
      <article class="noticia"><img class="foto" src="${n.imagem}" alt="${n.alt}" loading="lazy"><p class="kicker">Notícias</p>
      <h3>${n.link ? `<a href="${n.link}" target="_blank" rel="noopener noreferrer">${n.titulo}</a>` : n.titulo}</h3>
      <p>${n.resumo}</p><time datetime="${n.data}">${n.fonte} · ${dataNoticia(n.data)}</time></article>`).join('')}
    </div>
  </div></section>

  <section class="secao"><div class="container">
    <div class="cabeca-secao"><div><p class="kicker">Explorar</p><h2>Links úteis para quem produz e negocia</h2></div>
      <a class="link-sublinhado" href="explorar.html">Ver todos os links →</a></div>
    <div class="links-grade">${LINKS.map(([t, d, h]) => `
      <a class="link-cartao" href="${h}"><span class="tra"></span><h3>${t}</h3><p>${d}</p><span class="acessar">Acessar →</span></a>`).join('')}
    </div>
  </div></section>`;
montarRodape();

// Mapa de exemplo: o mesmo mapa de satélite da página de cada polo (Vale do Ribeira).
const POLO_EXEMPLO = 'vale-do-ribeira';
getJSON('geo/polos-municipios.json')
  .then((geo) => mapaSatelite(document.getElementById('mapa-inicio'), geo, POLO_EXEMPLO))
  .catch(() => { document.getElementById('mapa-inicio').innerHTML = '<div class="aviso-grafico">Mapa indisponível.</div>'; });
