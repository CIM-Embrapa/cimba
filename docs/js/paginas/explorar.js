import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho } from '../componentes/cabecalho-pagina.js';
import { escapar } from '../formatadores.js';

// Conteúdo da tela "Explorar" do protótipo no Figma.
// Para incluir um link: acrescente uma linha no grupo certo — [nome, descrição, endereço, arquivo do logo em img/logos/ (com extensão, se não for .png)].
// Os cartões de cada grupo aparecem em ordem alfabética, seja qual for a ordem aqui.
const GRUPOS = [
  {
    id: 'associacoes', titulo: 'Associações e cooperativas', links: [
      ['CONABAN', 'Confederação Nacional de Produtores de Banana', 'http://conaban.agr.br/'   /* o site não tem HTTPS */, 'conaban'],
      ['Associação Frutas Oeste', 'Associação de fruticultores da região Oeste', 'https://frutasoeste.com', 'frutas-oeste'],
      ['Coopatan', 'Cooperativa de Produtores Rurais de Presidente Tancredo Neves', 'https://coopatan.com.br', 'coopatan'],
      ['ADELBA', 'Associação dos Produtores de Banana de Delfinópolis e Região', 'https://www.instagram.com/adelbadelf/', 'adelba'],
      ['ABANORTE', 'Associação Central dos Fruticultores do Norte de Minas', 'https://site.abanorte.com.br', 'abanorte'],
      ['ASBANCO', 'Associação dos Bananicultores de Corupá', 'https://asbanco.com.br', 'asbanco'],
      ['ABLA', 'Associação dos Bananicultores de Luiz Alves', 'https://turismo.luizalves.sc.gov.br', 'abla'],
      ['ABAVAR', 'Associação dos Bananicultores do Vale do Ribeira', 'https://abavar.com.br', 'abavar'],
      ['Portal Vale do Ribeira', 'Portal da banana do Vale do Ribeira', 'https://bananadovaledoribeira.com.br', 'vale-do-ribeira'],
      ['ABASC', 'Associação dos Produtores de Banana de Sanga da Curva', 'https://www.instagram.com/abascsangadacurva/', 'abasc.jpg'],
    ],
  },
  {
    id: 'precificacao', titulo: 'Precificação da banana', links: [
      ['HF Brasil', 'CEPEA - Centro de Estudos Avançados em Economia Aplicada', 'https://www.hfbrasil.org.br', 'hf-brasil'],
      ['CEAGESP', 'Companhia de Entrepostos e Armazéns Gerais de São Paulo', 'https://ceagesp.gov.br', 'ceagesp'],
      ['PROHORT', 'Programa Brasileiro de Modernização do Mercado Hortigranjeiro', 'https://www.gov.br/conab', 'prohort'],
    ],
  },
  {
    id: 'cultivares', titulo: 'Cultivares de banana', links: [
      ['EMBRAPA', 'Cultivares de Banana da Embrapa', 'https://www.embrapa.br/cultivar/banana', 'embrapa'],
    ],
  },
  {
    id: 'projetos', titulo: 'Projetos voltados para desenvolvimento da bananicultura', links: [
      ['Projeto Jaíba', 'Projeto Jaíba', 'https://dij.org.br', 'projeto-jaiba'],
      ['DIBA', 'Distrito de Irrigação do Baixo Açu', 'https://diba.org.br', 'diba'],
      ['DIF', 'Distrito de Irrigação Formoso', 'https://distritoformoso.com.br', 'dif.jpg'],
    ],
  },
];

// Endereço "limpo" exibido no cartão (sem https://, www. e barra final).
const enderecoCurto = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

montarNavbar('explorar');
montarCabecalho({ atual: 'Explorar', titulo: 'Explorar',
  subtitulo: 'Associações, cooperativas, fontes de precificação, cultivares e projetos de referência para o setor bananeiro.' });

document.getElementById('conteudo').innerHTML = GRUPOS.map((g) => `
  <section class="explorar-grupo" id="${g.id}" aria-labelledby="t-${g.id}">
    <h2 class="kicker cinza" id="t-${g.id}">${escapar(g.titulo)}</h2>
    <div class="explorar-grade">${[...g.links].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([nome, desc, url, logo]) => `
      <a class="explorar-link" href="${escapar(url)}" target="_blank" rel="noopener">
        <img src="img/logos/${logo.includes('.') ? logo : `${logo}.png`}" alt="" width="90" height="90" loading="lazy">
        <div class="info">
          <div class="topo"><h3>${escapar(nome)}</h3><span class="seta" aria-hidden="true">↗</span></div>
          <p>${escapar(desc)}</p>
          <span class="url">${escapar(enderecoCurto(url))}<span class="sr-only"> (abre em nova aba)</span></span>
        </div>
      </a>`).join('')}
    </div>
  </section>`).join('');
montarRodape();
