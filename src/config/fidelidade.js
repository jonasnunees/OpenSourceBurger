/** @file Paginação e apresentação dos prêmios. A loja fornece definições de /api/premios
 * e produtos de /api/produtos. A política de pontos permanece em módulo próprio. */
import { loyaltyPolicy } from "./politica-de-fidelidade.js";
import { priceRewards } from "../scripts/regras-de-fidelidade.js";

// Quantidade exibida inicialmente e a cada clique em Mostrar mais prêmios.
export const rewardsPageSize = 10;
export { loyaltyPolicy };

// Coleção de referência para chamadas sem definições explícitas. demoPrice indica valor fictício.
// id identifica o prêmio; quantity é a quantidade; productIds relaciona produtos elegíveis.
// optionId seleciona uma opção do produto; referencePriceCents fornece preço de referência quando não há vínculo.
export const rewardDefinitions = [
  {
    "id": "reward-1",
    "name": "1 Unid de Paçoca",
    "quantity": 1,
    "referencePriceCents": 100,
    "demoPrice": true,
    "priceReference": "https://docestiade.com.br/pacocas/?produto=pacoca-rolha"
  },
  {
    "id": "reward-2",
    "name": "1 Unid de Picolé",
    "quantity": 1,
    "productIds": [
      "picole-acai",
      "picole-amendoim",
      "picole-chiclete",
      "picole-chocolate",
      "picole-coco",
      "picole-graviola",
      "picole-leite-cond",
      "picole-leite-ninho",
      "picole-limao",
      "picole-maracuja",
      "picole-morango",
      "picole-mousse-maracuja",
      "picole-pedacinho-ceu",
      "picole-tapioca-coco",
      "picole-uva"
    ]
  },
  {
    "id": "reward-3",
    "name": "2 Unids de Picolé",
    "quantity": 2,
    "productIds": [
      "picole-acai",
      "picole-amendoim",
      "picole-chiclete",
      "picole-chocolate",
      "picole-coco",
      "picole-graviola",
      "picole-leite-cond",
      "picole-leite-ninho",
      "picole-limao",
      "picole-maracuja",
      "picole-morango",
      "picole-mousse-maracuja",
      "picole-pedacinho-ceu",
      "picole-tapioca-coco",
      "picole-uva"
    ]
  },
  {
    "id": "reward-4",
    "name": "3 Unids de Picolé",
    "quantity": 3,
    "productIds": [
      "picole-acai",
      "picole-amendoim",
      "picole-chiclete",
      "picole-chocolate",
      "picole-coco",
      "picole-graviola",
      "picole-leite-cond",
      "picole-leite-ninho",
      "picole-limao",
      "picole-maracuja",
      "picole-morango",
      "picole-mousse-maracuja",
      "picole-pedacinho-ceu",
      "picole-tapioca-coco",
      "picole-uva"
    ]
  },
  {
    "id": "reward-5",
    "name": "5 Unids de Picolé",
    "quantity": 5,
    "productIds": [
      "picole-acai",
      "picole-amendoim",
      "picole-chiclete",
      "picole-chocolate",
      "picole-coco",
      "picole-graviola",
      "picole-leite-cond",
      "picole-leite-ninho",
      "picole-limao",
      "picole-maracuja",
      "picole-morango",
      "picole-mousse-maracuja",
      "picole-pedacinho-ceu",
      "picole-tapioca-coco",
      "picole-uva"
    ]
  },
  {
    "id": "reward-6",
    "name": "1 Unid de Refrigerante Lata",
    "quantity": 1,
    "productIds": [
      "coca-lata"
    ]
  },
  {
    "id": "reward-7",
    "name": "1 Unid de Cobertura 270g",
    "quantity": 1,
    "referencePriceCents": 1490,
    "demoPrice": true,
    "priceReference": "https://superkan.com.br/cobertura-para-sorvete-trivialy-chocolate-270g/7898012381162/d"
  },
  {
    "id": "reward-8",
    "name": "1 Unid de Batata Pequena",
    "quantity": 1,
    "productIds": [
      "batata-pequena"
    ]
  },
  {
    "id": "reward-9",
    "name": "1 Unid de Hambúrguer",
    "quantity": 1,
    "productIds": [
      "hamburguer"
    ]
  },
  {
    "id": "reward-10",
    "name": "1 Unid de Batata Grande",
    "quantity": 1,
    "productIds": [
      "batata-grande"
    ]
  },
  {
    "id": "reward-11",
    "name": "1 Unid de X-Burguer",
    "quantity": 1,
    "productIds": [
      "x-burguer"
    ]
  },
  {
    "id": "reward-12",
    "name": "1 Unid de Egg Burguer",
    "quantity": 1,
    "productIds": [
      "egg-burguer"
    ]
  },
  {
    "id": "reward-13",
    "name": "1 Unid de Coca Cola 1.5L",
    "quantity": 1,
    "productIds": [
      "coca-1-5l"
    ]
  },
  {
    "id": "reward-14",
    "name": "1 Unid de X-Frango",
    "quantity": 1,
    "productIds": [
      "x-frango"
    ]
  },
  {
    "id": "reward-15",
    "name": "1 Unid de Bacon Burguer",
    "quantity": 1,
    "productIds": [
      "bacon-burguer"
    ]
  },
  {
    "id": "reward-16",
    "name": "1 Unid de Calabresa Burguer",
    "quantity": 1,
    "productIds": [
      "calabresa-burguer"
    ]
  },
  {
    "id": "reward-17",
    "name": "1 Unid de Burguer Picanha",
    "quantity": 1,
    "productIds": [
      "burguer-picanha"
    ]
  },
  {
    "id": "reward-18",
    "name": "1 Unid de Egg Bacon",
    "quantity": 1,
    "productIds": [
      "egg-bacon"
    ]
  },
  {
    "id": "reward-19",
    "name": "1 Unid de X-Tudo",
    "quantity": 1,
    "productIds": [
      "x-tudo"
    ]
  },
  {
    "id": "reward-20",
    "name": "1 Unid de Copo Térmico",
    "quantity": 1,
    "referencePriceCents": 3990,
    "demoPrice": true,
    "priceReference": "https://lojasjalima.com/produtos/copo-termico-473ml-aco-inox/"
  },
  {
    "id": "reward-21",
    "name": "1 Unid de Açaí 1L",
    "quantity": 1,
    "productIds": [
      "acai"
    ],
    "optionId": "tam-1l"
  },
  {
    "id": "reward-22",
    "name": "1 Unid de Bacon Picanha",
    "quantity": 1,
    "productIds": [
      "bacon-picanha"
    ]
  },
  {
    "id": "reward-23",
    "name": "1 Unid de X-Tudo Picanha",
    "quantity": 1,
    "productIds": [
      "x-tudo-picanha"
    ]
  },
  {
    "id": "reward-24",
    "name": "1 Unid de Duplo Picanha",
    "quantity": 1,
    "productIds": [
      "duplo-picanha"
    ]
  },
  {
    "id": "reward-25",
    "name": "1 Unid de X-Tudão",
    "quantity": 1,
    "productIds": [
      "x-tudao"
    ]
  },
  {
    "id": "reward-26",
    "name": "1 Unid de Duplo Burguer",
    "quantity": 1,
    "productIds": [
      "duplo-burguer"
    ]
  },
  {
    "id": "reward-27",
    "name": "1 Unid de Duplo Cheese Artesanal",
    "quantity": 1,
    "productIds": [
      "duplo-cheese-artesanal"
    ]
  },
  {
    "id": "reward-28",
    "name": "1 Unid de Batata Gigante",
    "quantity": 1,
    "productIds": [
      "batata-gigante"
    ]
  },
  {
    "id": "reward-29",
    "name": "1 Unid de Pote de Sorvete",
    "quantity": 1,
    "productIds": [
      "sorvete-chocolate",
      "sorvete-flocos",
      "sorvete-milho-verde",
      "sorvete-morango",
      "sorvete-napolitano"
    ]
  },
  {
    "id": "reward-30",
    "name": "1 Unid de Batata Grande Premium",
    "quantity": 1,
    "productIds": [
      "batata-premium-grande"
    ]
  },
  {
    "id": "reward-31",
    "name": "1 Unid de Burguer Bacon Artesanal",
    "quantity": 1,
    "productIds": [
      "burguer-bacon-artesanal"
    ]
  },
  {
    "id": "reward-32",
    "name": "1 Unid de Triplo X",
    "quantity": 1,
    "productIds": [
      "triplo-x"
    ]
  },
  {
    "id": "reward-33",
    "name": "1 Unid de Combo 1",
    "quantity": 1,
    "referencePriceCents": 2990,
    "demoPrice": true,
    "priceReference": "https://rei-cheff.ola.click/products"
  },
  {
    "id": "reward-34",
    "name": "1 Unid de Burguer Bacon Duplo Artesanal",
    "quantity": 1,
    "productIds": [
      "burguer-bacon-duplo-artesanal"
    ]
  },
  {
    "id": "reward-35",
    "name": "1 Unid de Batata Gigante Premium",
    "quantity": 1,
    "productIds": [
      "batata-premium-gigante"
    ]
  },
  {
    "id": "reward-36",
    "name": "1 Unid de Fone de Ouvido",
    "quantity": 1,
    "referencePriceCents": 4990,
    "demoPrice": true,
    "priceReference": "https://www.amazon.com.br/"
  },
  {
    "id": "reward-37",
    "name": "1 Unid de Caixa de Som",
    "quantity": 1,
    "referencePriceCents": 4990,
    "demoPrice": true,
    "priceReference": "https://quantumstore.com.br/produtos/mini-caixa-de-som-portatil-bluetooth/"
  },
  {
    "id": "reward-38",
    "name": "1 Unid de Cheese Burguer Artesanal",
    "quantity": 1,
    "productIds": [
      "cheese-burguer-artesanal"
    ]
  }
];

/**
 * Calcula os custos e resolve as imagens relativas ao módulo.
 * @param {Object[]} products Produtos com os preços de referência.
 * @param {Object[]} [definitions] Prêmios a apresentar.
 * @returns {Object[]} Prêmios em ordem de pontos, com custos ausentes ao final.
 */
export function prepararPremios(products, definitions = rewardDefinitions) {
  return priceRewards(definitions, products, loyaltyPolicy)
    .map((reward) => ({
      ...reward,
      imageUrl: new URL(`../assets/images/rewards/${reward.id}.png`, import.meta.url).href,
    }))
    .sort((a, b) => (a.requiredPoints ?? Infinity) - (b.requiredPoints ?? Infinity));
}
