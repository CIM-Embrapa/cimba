import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { POLOS, NOME_COMPLETO } from '../config-site.js';

// Quantidade de polos por extenso, para o título da seção de polos.
const POR_EXTENSO = { 10: 'Dez', 11: 'Onze', 12: 'Doze', 13: 'Treze', 14: 'Catorze', 15: 'Quinze', 16: 'Dezesseis' };

// Textos e ordem seguem a tela "Início" do protótipo no Figma.
const EIXOS = [
  ['01', 'Mercado Interno', 'Área, produtividade, volume e valor da produção por região.', 'mercado-interno.html'],
  ['02', 'Mercado Externo', 'Exportações, importações e o cenário mundial da banana.', 'exportacoes.html'],
  ['03', 'Mercado de Trabalho', 'Empregos e salários na cadeia produtiva.', 'mercado-trabalho.html'],
  ['04', 'Cotação', 'Preços ao produtor, deflacionados, e custos de produção.', 'em-construcao.html?secao=Cota%C3%A7%C3%A3o'],
];

const NOTICIAS = [
  ['img/web/noticia-1.jpg', 'Bananas maduras empilhadas em uma banca', 'Embrapa cria o CIMBA: Centro de Inteligência e Mercado da Banana', '14/12/2026'],
  ['img/web/noticia-2.jpg', 'Bananeiras', 'Duas cultivares da Embrapa são resistentes à mais grave doença mundial das bananeiras', '26/08/2025', 'https://www.embrapa.br/web/portal/busca-de-noticias/-/noticia/102605261/duas-cultivares-da-embrapa-sao-resistentes-a-mais-grave-doenca-mundial-das-bananeiras'],
  ['img/web/noticia-3.jpg', 'Sigatoka-negra da bananeira', 'Embrapa lança publicação técnica sobre a sigatoka-negra da bananeira no Brasil', '30/09/2026', 'https://www.embrapa.br/busca-de-noticias/-/noticia/148257872/embrapa-lanca-publicacao-tecnica-sobre--a-sigatoka-negra-da-bananeira-no-brasil?p_auth=MLEnKilE#p_buscanoticia_WAR_pcebusca'],
];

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
      <p class="corpo">Texto provisório. O Centro de Inteligência e Mercado da Banana reúne, em um só lugar, informações sobre a produção, o comércio e os preços da banana, para que produtores e empresários da fruticultura acompanhem o setor e planejem seus próximos passos.</p>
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
      <p class="kicker">Mapa</p>
      <h2>Visualize a bananicultura no território</h2>
      <p class="lead" >Veja onde estão os polos e os municípios que mais produzem banana no Brasil e navegue pelo mapa para comparar regiões.</p>
      <a class="botao" href="${EM_CONSTRUCAO('Mapa')}">Abrir o mapa →</a>
    </div>
    <figure class="mapa-figura">
      <img class="imagem" src="img/web/mapa.jpg" alt="Mapa de satélite com os municípios do Polo do Vale do Ribeira marcados" loading="lazy">
      <figcaption>Exemplificação: Polo do Vale do Ribeira.</figcaption>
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
    <div class="noticias">${NOTICIAS.map(([img, alt, titulo, data, href]) => `
      <article class="noticia"><img class="foto" src="${img}" alt="${alt}" loading="lazy"><p class="kicker">Notícias</p>
      <h3>${href ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${titulo}</a>` : titulo}</h3>
      <p>Texto provisório com um resumo curto da notícia, em até duas ou três linhas, para ilustrar a organização do cartão.</p><time>${data}</time></article>`).join('')}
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
