/** @file Limites e formatos usados por mais de um fluxo comercial. */

// O total por produto inclui todas as variantes do carrinho.
export const MAX_LINHAS_PEDIDO = 200;
export const MAX_UNIDADES_PRODUTO = 99;
export const MAX_OBSERVACAO_ITEM = 500;
export const MAX_ENDERECOS = 5;

export const MIN_SENHA = 8;
export const MAX_SENHA = 128;
export const TELEFONE_COM_DDD = /^\d{10,11}$/;
export const MAX_LOCALIDADE = 150;
export const UFS = Object.freeze(
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "),
);
export const MODALIDADES = Object.freeze(["entrega", "retirada"]);

export const MAX_ID_PRODUTO = 200;
export const MAX_ID_OPCAO = 80;
export const MAX_NOME_PRODUTO = 150;
export const MAX_DESCRICAO_PRODUTO = 2000;
export const CATEGORIA_PROMOCOES = "promotions";
export const CODIGO_CUPOM = /^[A-Z0-9_-]{3,40}$/;

// O teto de armazenamento vale para preços e taxas individuais.
export const MAX_CENTAVOS = 2_147_483_647;
export const CENTAVOS_POR_REAL = 100;
export const PONTOS_BASE_INTEGRAL = 10_000;
