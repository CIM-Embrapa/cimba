import { NOME_COMPLETO } from '../config-site.js';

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
          <p>Código aberto: github.com/[usuário]/observatorio-da-banana</p>
        </div>
        <div>
          <h3>Embrapa Mandioca e Fruticultura</h3>
          <p>Rua Embrapa s/nº, Caixa Postal 007</p>
          <p>CEP 44380-000 · Cruz das Almas, BA</p>
          <p>Telefone: (75) 3312-8048</p>
          <p>www.embrapa.br/mandioca-e-fruticultura</p>
        </div>
        <div>
          <h3>Informações para contato</h3>
          <p>Fulano da Silva</p>
          <p>fulano@email.exemplo</p>
          <p>Responsável pelo ${NOME_COMPLETO}</p>
        </div>
        <div></div>
      </div>
      <div class="base">${NOME_COMPLETO} · Dados atualizados diariamente</div>
    </div>`;
}
