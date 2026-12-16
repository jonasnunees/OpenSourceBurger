// Lista fechada: não interpreta URLs, escapes, barras alternativas ou parâmetros.
const destinos = ["minha-conta", "meus-dados", "enderecos", "editar-endereco", "meus-pedidos", "meus-cupons", "carrinho", "programa-fidelidade"].map((pagina) => `/pages/${pagina}.html`);
destinos.push("/pages/programa-fidelidade.html#meus-pontos");
destinos.push('/pages/finalizar-pedido.html');
export function destinoSeguro(destino) {
  return destinos.includes(destino) ? destino : "/pages/minha-conta.html";
}

