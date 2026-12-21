// Constantes do site (menu, polos, cores, métricas). Mudou o protótipo? Ajuste aqui.
export const CIMBA = 'CIMBA';
export const NOME_COMPLETO = 'Centro de Inteligência e Mercado da Banana';

export const MENU = [
  { id: 'inicio', rotulo: 'Início', href: 'index.html' },
  { id: 'mercado-interno', rotulo: 'Mercado Interno', href: 'mercado-interno.html' },
  { id: 'mercado-externo', rotulo: 'Mercado Externo', href: 'exportacoes.html' },
  { id: 'mercado-trabalho', rotulo: 'Mercado de Trabalho', href: 'mercado-trabalho.html' },
  { id: 'cotacao', rotulo: 'Cotação', href: 'cotacao.html' },
  { id: 'mapa', rotulo: 'Mapa da Banana', href: 'em-construcao.html?secao=Mapa%20da%20Banana' },
  { id: 'sobre', rotulo: 'Sobre', href: 'sobre.html' },
  { id: 'explorar', rotulo: 'Explorar', href: 'explorar.html' },
];

// Submenu do Mercado Externo (mesma ordem do protótipo)
export const SUBNAV_MERCADO_EXTERNO = [
  { slug: 'exportacoes', nome: 'Exportações Brasileiras', href: 'exportacoes.html' },
  { slug: 'importacoes', nome: 'Importações Brasileiras', href: 'importacoes.html' },
  { slug: 'mundo', nome: 'Mundo', href: 'mercado-externo.html' },
];

// Submenu da Cotação: as variedades cotadas pelo CEPEA. slug = chave em data/cotacao/cepea.json
export const VARIEDADES_BANANA = [
  ['nanica', 'Banana Nanica', 'Banana Nanica'],
  ['prata-ana', 'Banana Prata-anã', 'Banana Prata-anã'],
  ['prata-litoral', 'Banana Prata litoral', 'Banana Prata litoral'],
  ['pacova', 'Banana-da-terra | Pacovã', 'Banana Pacovã'],
].map(([slug, nome, titulo]) => ({ slug, nome, titulo, href: `cotacao.html?banana=${slug}` }));

// Polos do protótipo (a ordem é a do submenu). slug = nome do arquivo em data/mercado-interno/polos/
export const POLOS = [
  { slug: 'alto-do-rodrigues', nome: 'Alto do Rodrigues', estado: 'Rio Grande do Norte', cor: '#e2725b' },
  { slug: 'baixo-sul-baiano', nome: 'Baixo Sul Baiano', estado: 'Bahia', cor: '#74b959' },
  { slug: 'bom-jesus-da-lapa', nome: 'Bom Jesus da Lapa', estado: 'Bahia', cor: '#00979c' },
  { slug: 'centro-goiano', nome: 'Centro Goiano', estado: 'Goiás', cor: '#a3ccee' },
  { slug: 'delfinopolis', nome: 'Delfinópolis', estado: 'Minas Gerais', cor: '#f5a033' },
  { slug: 'jacinto-machado', nome: 'Jacinto Machado', estado: 'Santa Catarina e Rio Grande do Sul', cor: '#8fbfb0' },
  { slug: 'limoeiro-do-norte', nome: 'Limoeiro do Norte', estado: 'Ceará', cor: '#a8b820' },
  { slug: 'linhares', nome: 'Linhares', estado: 'Espírito Santo', cor: '#7b5ea7' },
  { slug: 'missao-velha', nome: 'Missão Velha', estado: 'Ceará', cor: '#e6a8d7' },
  { slug: 'norte-de-minas-gerais', nome: 'Norte de Minas Gerais', estado: 'Minas Gerais', cor: '#4a96d2' },
  { slug: 'norte-de-santa-catarina', nome: 'Norte de Santa Catarina', estado: 'Santa Catarina', cor: '#ffcd1c' },
  { slug: 'sudoeste-paraense', nome: 'Sudoeste Paraense', estado: 'Pará', cor: '#8a4b14' },
  { slug: 'vale-do-ribeira', nome: 'Vale do Ribeira', estado: 'São Paulo', cor: '#00773d' },
  { slug: 'vale-do-sao-francisco', nome: 'Vale do São Francisco', estado: 'Bahia e Pernambuco', cor: '#b5517b' },
  { slug: 'vicencia', nome: 'Vicência', estado: 'Pernambuco', cor: '#3c3c8c' },
];
export const COR_POLO = Object.fromEntries(POLOS.map((p) => [p.slug, p.cor]));
// Primeiro ano exibido no Mercado Interno (a quantidade produzida da PAM só é comparável desde 2001).
export const ANO_INICIO = 2001;
export const COR_FORA_DOS_POLOS = '#8e8e8d';

// Cores dos gráficos (grafico/1..5 do Figma)
export const COR = { verde: '#00773d', azulMedio: '#4a96d2', banana: '#ffcd1c', verdeClaro: '#74b959', azul: '#004993' };
export const CLASSES_MAPA = ['#d9eadf', '#a6cdb5', '#74b08c', '#3f9467', '#00773d'];   // menor -> maior
export const SEM_DADO_MAPA = '#f2f2f2';

// Métricas do Mercado Interno (ids = chaves dos JSON gerados pelo pipeline)
export const METRICAS = {
  area_destinada: { rotulo: 'Área plantada', unidade: 'ha', decimais: 0, cor: COR.verde, longo: 'hectares' },
  area_colhida: { rotulo: 'Área colhida', unidade: 'ha', decimais: 0, cor: COR.verdeClaro, longo: 'hectares' },
  produtividade: { rotulo: 'Rendimento', unidade: 't/ha', decimais: 1, cor: COR.banana, longo: 'toneladas por hectare' },
  quantidade_mil_t: { rotulo: 'Quantidade produzida', unidade: 'k t', decimais: 0, cor: COR.azul, longo: 'mil toneladas' },
  vbp_milhoes: { rotulo: 'VBP', unidade: 'R$ milhões', decimais: 0, cor: COR.azulMedio, longo: 'R$ milhões' },
};

// Texto padrão das fontes: "Fonte: <origem>. Dados reprocessados pelo CIMBA."
export const REPROCESSADO = 'Dados reprocessados pelo CIMBA.';
export const fonteCIMBA = (origem) => `Fonte: ${origem}. ${REPROCESSADO}`;

export const UF = {
  RO: ['11', 'Rondônia'], AC: ['12', 'Acre'], AM: ['13', 'Amazonas'], RR: ['14', 'Roraima'], PA: ['15', 'Pará'],
  AP: ['16', 'Amapá'], TO: ['17', 'Tocantins'], MA: ['21', 'Maranhão'], PI: ['22', 'Piauí'], CE: ['23', 'Ceará'],
  RN: ['24', 'Rio Grande do Norte'], PB: ['25', 'Paraíba'], PE: ['26', 'Pernambuco'], AL: ['27', 'Alagoas'],
  SE: ['28', 'Sergipe'], BA: ['29', 'Bahia'], MG: ['31', 'Minas Gerais'], ES: ['32', 'Espírito Santo'],
  RJ: ['33', 'Rio de Janeiro'], SP: ['35', 'São Paulo'], PR: ['41', 'Paraná'], SC: ['42', 'Santa Catarina'],
  RS: ['43', 'Rio Grande do Sul'], MS: ['50', 'Mato Grosso do Sul'], MT: ['51', 'Mato Grosso'],
  GO: ['52', 'Goiás'], DF: ['53', 'Distrito Federal'],
};
export const SIGLA_POR_CODIGO = Object.fromEntries(Object.entries(UF).map(([s, [c]]) => [c, s]));

/** [sigla, nome] dos estados em ordem alfabética (pelo nome). Use nas listas de filtro. */
export const UF_ALFABETICA = Object.entries(UF).map(([s, [, n]]) => [s, n])
  .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
