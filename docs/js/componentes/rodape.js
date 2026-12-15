import { NOME_COMPLETO } from '../config-site.js';
import { escapar } from '../formatadores.js';

const MESES_ABNT = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

/** Referência no padrão ABNT (NBR 6023, documento online). O endereço é o do site e a data de acesso é a de hoje. */
function citacao() {
  const hoje = new Date();
  const acesso = `${hoje.getDate()} ${MESES_ABNT[hoje.getMonth()]} ${hoje.getFullYear()}`;
  const link = location.href.split(/[?#]/)[0].replace(/[^/]*$/, '');
  return `MORAIS, G. A. S. <strong>CIMBA</strong>: Centro de Inteligência e Mercado da Banana. Cruz das Almas: Embrapa Mandioca e Fruticultura, ${hoje.getFullYear()}. Disponível em: &lt;${escapar(link)}&gt;. Acesso em: ${acesso}.`;
}

/** Rodapé. Os textos de endereço/contato são provisórios (iguais ao protótipo). */
export function montarRodape(destino = 'rodape') {
  const el = document.getElementById(destino);
  if (!el) return;
  el.className = 'rodape';
  el.innerHTML = `
    <div class="container">
      <div class="colunas">
        <div>
          <h3>Sobre o projeto</h3>
          <p>Plataforma de acompanhamento do agronegócio da banana, com dados de pesquisas nacionais e internacionais para apoiar a decisão de produtores e empresários da fruticultura.</p>
          <p>Código aberto disponível no <a href="https://github.com/Observatorio-Embrapa/cimba">GitHub</a>.</p>
        </div>
        <div>
          <h3>Embrapa Mandioca e Fruticultura</h3>
          <p>Rua Embrapa s/nº, Caixa Postal 007</p>
          <p>CEP 44380-000 · Cruz das Almas, BA</p>
          <p>Telefone: (75) 3312-8048</p>
        </div>
        <div>
          <h3>Autoria e responsabilidade</h3>
          <p>Gabriel Alves de Sampaio Morais</p>
          <p>gabriel.morais@embrapa.br</p>
          <p>Responsável pelo ${NOME_COMPLETO}.</p>
        </div>
        <div>
          <h3>Como citar</h3>
          <p class="citacao">${citacao()}</p>
        </div>
      </div>
      <div class="base">CIMBA · Dados atualizados conforme o calendário de cada fonte</div>
    </div>`;
}
