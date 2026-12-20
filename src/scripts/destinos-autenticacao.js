/** @file Restringe o retorno após autenticação às páginas previstas pela loja. */
// Lista fechada: não interpreta URLs, escapes, barras alternativas ou parâmetros.
const destinos = ["minha-conta", "meus-dados", "enderecos", "editar-endereco", "meus-pedidos", "meus-cupons", "carrinho", "programa-fidelidade"].map((pagina) => `/pages/${pagina}.html`);
destinos.push("/pages/programa-fidelidade.html#meus-pontos");
destinos.push('/pages/finalizar-pedido.html');
/**
 * Usa a área pessoal quando o destino não é reconhecido.
 * @param {unknown} destino Caminho solicitado antes do acesso.
 * @returns {string} Caminho interno permitido.
 */
export function destinoSeguro(destino) {
  return destinos.includes(destino) ? destino : "/pages/minha-conta.html";
}

