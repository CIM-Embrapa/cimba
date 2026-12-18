import { montarNavbar } from '../componentes/navbar.js';
import { montarRodape } from '../componentes/rodape.js';
import { montarCabecalho } from '../componentes/cabecalho-pagina.js';

montarNavbar('sobre');
montarCabecalho({ atual: 'Sobre', titulo: 'Sobre o CIMBA',
  subtitulo: 'Como os dados chegam até você: da coleta à visualização.' });

const ETAPAS = [
  ['Coleta', 'Os dados são obtidos de fontes oficiais, como o IBGE (Pesquisa Agrícola Municipal), por meio de APIs públicas.'],
  ['Tratamento', 'Os dados são limpos e organizados em Python (Pandas), com cálculo de rendimento, variações e índices.'],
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
        <tr><td>Produção Agrícola Municipal (PAM) · IBGE, SIDRA tabela 1613</td><td>Área destinada à colheita, área colhida, quantidade produzida, rendimento e valor da produção (banana, cacho)</td><td>Mercado Interno</td></tr>
        <tr><td>Planilha de polos (Embrapa)</td><td>Municípios de cada polo</td><td>Mercado Interno</td></tr>
        <tr><td>Malha municipal · IBGE</td><td>Contornos dos municípios de cada polo, desenhados no mapa da apresentação do polo</td><td>Mercado Interno</td></tr>
        <tr><td>World Imagery · Esri (Maxar, Earthstar Geographics)</td><td>Imagem de satélite de fundo do mapa da apresentação do polo</td><td>Mercado Interno</td></tr>
        <tr><td>Comex Stat · MDIC/SECEX</td><td>Exportações e importações brasileiras de banana (valor FOB e volume, por país e via de transporte)</td><td>Mercado Externo</td></tr>
        <tr><td>FAOSTAT · FAO/ONU</td><td>Produção (QCL) e comércio (TCL) mundiais de banana</td><td>Mercado Externo</td></tr>
        <tr><td>Novo CAGED · MTE/PDET (microdados)</td><td>Admissões, desligamentos, salários e perfil dos trabalhadores, CNAE 0133-4/02 (cultivo de banana)</td><td>Mercado de Trabalho</td></tr>
        <tr><td>HF Brasil/Cepea · preços médios da banana</td><td>Preços semanais por variedade e local, ao produtor e no atacado</td><td>Cotação</td></tr>
        <tr><td>Conab · série histórica de custos de produção da banana</td><td>Custo operacional por safra, em municípios acompanhados pela Conab (agricultura familiar)</td><td>Cotação</td></tr>
        <tr><td>IGP-DI · FGV (série 190 do SGS/Banco Central)</td><td>Deflator dos salários de admissão e dos preços da banana</td><td>Mercado de Trabalho e Cotação</td></tr>
      </tbody></table></div>
    <p><b>Dados reprocessados pelo CIMBA.</b> Os números publicados aqui partem dessas fontes oficiais, mas passam por limpeza, agregação (por polo, estado e Brasil) e cálculo de variações, rendimento e índices. Por isso podem diferir, em recortes e arredondamentos, dos valores originais.</p>
    <p>Mais fontes serão incluídas nas próximas etapas.</p>
  </section>
  <section class="cartao texto-cartao">
    <h2>Unidades de medida e nomenclatura</h2>
    <p>Nos espaços apertados (eixos, tabelas) usamos <b>k</b> para mil e <b>mi</b> para milhões; quando há espaço, os textos trazem a unidade por extenso. A nomenclatura das variáveis segue a do IBGE.</p>
    <div class="tabela-rolagem"><table class="tabela simples">
      <thead><tr><th>Termo</th><th>Unidade</th><th>Significado</th></tr></thead>
      <tbody>
        <tr><td>Área plantada / Área destinada à colheita</td><td>ha (hectares)</td><td>Área destinada à colheita no ano</td></tr>
        <tr><td>Área colhida</td><td>ha (hectares)</td><td>Área efetivamente colhida no ano</td></tr>
        <tr><td>Quantidade produzida</td><td>mil t (mil toneladas) ou k t</td><td>Produção total de banana (cacho) no ano</td></tr>
        <tr><td>Rendimento</td><td>t/ha (toneladas por hectare)</td><td>Quantidade produzida ÷ área colhida</td></tr>
        <tr><td>VBP · Valor Bruto da Produção</td><td>R$ milhões (R$ mi), valores nominais</td><td>Valor da produção, a preços correntes de cada ano</td></tr>
        <tr><td>Valor exportado / importado</td><td>US$ milhões (US$ mi) ou US$ mil</td><td>Valor FOB, em dólares correntes</td></tr>
        <tr><td>Volume exportado / importado</td><td>t (toneladas) ou mil t</td><td>Peso líquido, convertido de quilogramas</td></tr>
        <tr><td>Preço médio</td><td>US$ por tonelada (US$/t)</td><td>Valor FOB ÷ volume</td></tr>
        <tr><td>Preço da banana (Cotação)</td><td>R$ por quilo (R$/kg)</td><td>Cotações por caixa (atacado e, ao produtor, antes da cotação por quilo) são divididas pelo peso da caixa, 20 ou 22 kg. Cotações por cento (100 frutos) não são convertidas</td></tr>
        <tr><td>Custo operacional de produção</td><td>R$ por hectare (R$/ha), valores nominais</td><td>Custo variável (custeio, outras despesas e juros) mais custo fixo (depreciações e outros)</td></tr>
        <tr><td>Preço deflacionado</td><td>R$/kg, em valores do último mês do IGP-DI</td><td>Preço corrigido pela inflação</td></tr>
        <tr><td>Variação semanal</td><td>% (porcentagem)</td><td>Comparação com a semana anterior</td></tr>
        <tr><td>Fator de sazonalidade</td><td>índice (1 = média do ano)</td><td>Ex.: 1,10 indica preço 10% acima da média do ano</td></tr>
        <tr><td>Inflação em 12 meses</td><td>% (porcentagem)</td><td>IGP-DI acumulado nos últimos 12 meses</td></tr>
        <tr><td>Salário médio de admissão</td><td>R$ por mês</td><td>Média dos salários de admissão (sem trabalho intermitente), em valores nominais ou deflacionados pelo IGP-DI</td></tr>
        <tr><td>Variação <i>vs.</i> ano</td><td>% (ou pontos percentuais, p.p.)</td><td>Comparação com o ano indicado; p.p. = variação da participação no total</td></tr>
      </tbody></table></div>
  </section>`;
montarRodape();
