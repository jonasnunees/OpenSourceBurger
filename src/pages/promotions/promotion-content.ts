/**
 * Define os textos e as imagens de apresentação das promoções, associados aos produtos do catálogo.
 */
// Apresentação preservada dos cartões antigos; preços e disponibilidade vêm da API.
export const PROMOTION_CONTENT = [
  {
    id: 'promo_1',
    title: '20 Unidades de Picolé com R$10,00 de Desconto',
    imageUrl: 'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?w=640&q=80',
    imageAlt: 'Picolés coloridos em close, destacando a promoção de 20 unidades',
    badge: 'Apenas Entrega e Retirada',
    detail: '*Picolé: 20 unidades, sai R$2,00 cada.*',
  },
  {
    id: 'promo_2',
    title: 'Super Combo',
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=640&q=80',
    imageAlt: 'Super Combo com hambúrguer artesanal, batata frita crocante e refrigerante gelado',
    badge: 'Apenas Retirada no Local',
    detail: '*Hambúrguer + batata frita + bebida 350ml por um super preço.*',
  },
  {
    id: 'promo_3',
    title: 'Combo Família',
    imageUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=640&q=80',
    imageAlt: 'Mesa farta com vários pratos e lanches para o Combo Família',
    badge: 'Apenas Entrega e Retirada',
    detail: '*4 hambúrgueres + 2 porções de fritas + 2 refrigerantes 600ml.*',
  },
  {
    id: 'promo_4',
    title: 'Açaí 500ml com Cobertura Grátis',
    imageUrl: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?w=640&q=80',
    imageAlt: 'Tigela de açaí cremoso com granola, banana e mel por cima',
    badge: 'Apenas Entrega',
    detail: '*Açaí 500ml com 1 cobertura à escolha inclusa no preço.*',
  },
  {
    id: 'promo_5',
    title: 'Pizza Grande + Refrigerante 2L',
    imageUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=640&q=80',
    imageAlt: 'Pizza grande com queijo derretido e coberturas variadas, pronta para servir',
    badge: 'Apenas Entrega e Retirada',
    detail: '*Pizza grande de até 2 sabores + 1 refrigerante 2L de brinde.*',
  },
  {
    id: 'promo_6',
    title: 'Sanduíche Duplo + Batata Frita',
    imageUrl: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=640&q=80',
    imageAlt: 'Sanduíche duplo com dois hambúrgueres, queijo e alface, acompanhado de batata frita',
    badge: 'Apenas Retirada no Local',
    detail: '*Sanduíche duplo + porção de batata frita média por preço especial.*',
  },
] as const;
