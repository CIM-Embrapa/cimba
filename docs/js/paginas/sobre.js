import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho } from '../componentes/cabecalho-pagina.js';

montarNavbar('sobre');
montarCabecalho({ atual: 'Sobre', titulo: 'Sobre o CIMBA',
  subtitulo: 'Como os dados chegam até você: da coleta à visualização.' });

const ETAPAS = [
  ['Coleta', 'Os dados são obtidos de fontes oficiais, como o IBGE (Pesquisa Agrícola Municipal), por meio de APIs públicas.'],
  ['Tratamento', 'Os dados são limpos e organizados em Python (Pandas), com cálculo de produtividade, variações e índices.'],
  ['Visualização', 'Os resultados são gravados em arquivos JSON e desenhados em gráficos e mapas neste site.'],
];
document.getElementById('conteudo').innerHTML = `
  <section class="cartao texto-cartao">
    <h2>O que é o CIMBA</h2>
    <p>O Centro de Inteligência e Mercado da Banana é um projeto da Embrapa Mandioca e Fruticultura que fornece informações estratégicas para apoiar a tomada de decisão de produtores e empresários da fruticultura, a partir de dados coletados ao longo do tempo por pesquisas nacionais e internacionais sobre o agronegócio da banana.</p>
    <p class="forte">Quatro eixos: Mercado Interno, Mercado Externo, Mercado de Trabalho e Cotação.</p>
  </section>
  <section class="cartao texto-cartao">
    <h2>Como funciona</h2>
    <div class="etapas">${ETAPAS.map(([t, d], i) => `
      <div class="etapa"><div class="t"><i>${i + 1}</i>${t}</div><p>${d}</p></div>`).join('')}</div>
    <p>Os dados são atualizados automaticamente todos os dias. A data da última atualização aparece no topo de cada tela.</p>
  </section>
  <section class="cartao texto-cartao">
    <h2>Fontes de dados</h2>
    <div class="tabela-rolagem"><table class="tabela simples">
      <thead><tr><th>Fonte</th><th>Uso</th><th>Eixo</th></tr></thead>
      <tbody>
        <tr><td>IBGE · SIDRA, tabela 1613</td><td>Área, quantidade produzida e valor da produção</td><td>Mercado Interno</td></tr>
        <tr><td>Planilha de polos (Embrapa)</td><td>Municípios de cada polo</td><td>Mercado Interno</td></tr>
      </tbody></table></div>
    <p>Mais fontes serão incluídas nas próximas etapas.</p>
  </section>`;
montarRodape();
