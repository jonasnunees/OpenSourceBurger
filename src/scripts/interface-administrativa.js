/** @file Apresentação compartilhada e revisão local de formulários administrativos. */
/**
 * Busca um elemento do painel.
 * @param {string} seletor Seletor CSS.
 * @returns {?Element} Elemento encontrado.
 */
export const $ = (seletor) => document.querySelector(seletor);
/**
 * Exibe texto simples no painel.
 * @param {string} seletor Destino.
 * @param {*} valor Conteúdo.
 * @param {Node} [raiz] Raiz de busca.
 * @returns {void}
 */
export const texto = (seletor, valor, raiz = document) => {
  raiz.querySelector(seletor).textContent = valor ?? "";
};
/**
 * Formata um instante no fuso da loja.
 * @param {string} valor Data do servidor.
 * @returns {string} Data local.
 */
export const data = (valor) =>
  new Date(valor).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
/**
 * Mantém a data original disponível para leitura automática.
 * @param {HTMLTimeElement} elemento Destino.
 * @param {string} valor Instante original.
 * @returns {void}
 */
export function tempo(elemento, valor) {
  elemento.dateTime = valor;
  elemento.textContent = data(valor);
}

/**
 * O formulário só monta a proposta. A confirmação e a gravação ficam no painel.
 * @param {HTMLFormElement} form Editor da aba.
 * @param {HTMLElement} aviso Destino de erros locais.
 * @param {Function} revisar Monta e valida os dados antes de abrir a confirmação.
 * @returns {void}
 */
export function aoRevisar(form, aviso, revisar) {
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    try {
      revisar();
    } catch (erro) {
      aviso.textContent = erro.message;
    }
  });
}
