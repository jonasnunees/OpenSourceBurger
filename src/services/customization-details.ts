/**
 * Complementa a apresentação dos produtos com informações de personalização.
 * Os preços e a disponibilidade continuam sendo fornecidos pela API.
 */
// Informações de apresentação do cardápio; preços e disponibilidade vêm da API.
import type { Product } from '../types/product.ts';

export const customizationDetails: Record<
  string,
  Pick<Product, 'ingredients' | 'quickNotes' | 'companionIds'>
> = {
  'burguer-bacon-duplo-artesanal': {
    ingredients: [
      'Pão Brioche',
      '2 Blend 90g',
      '2 Fatias de Cheddar',
      'Bacon Fatia',
      'Cebola Roxa',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'catupiry-burguer-artesanal': {
    ingredients: ['Pão Brioche', 'Blend 90g', 'Bacon Picado', 'Catupiry', 'Cebola Roxa', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'burguer-bacon-artesanal': {
    ingredients: [
      'Pão Brioche',
      'Blend 90g',
      'Fatia de Bacon',
      'Cheddar ou Catupiry',
      'Cebola Roxa',
      'Maionese',
      '2 Ketchup',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'duplo-cheese-artesanal': {
    ingredients: ['Pão Brioche', '2 Blend 90g', '2 Fatias de Cheddar'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'cheese-burguer-artesanal': {
    ingredients: ['Pão Brioche', 'Blend 90g', 'Fatia de Cheddar', 'Maionese'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'triplo-x': {
    ingredients: [
      'Pão Tradicional',
      '3 Carnes',
      '3 Queijos',
      'Bacon Picado',
      'Calabresa Fatiada',
      'Ovos',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'duplo-burguer': {
    ingredients: [
      'Pão Tradicional',
      '2 Carnes',
      '2 Presuntos',
      '2 Queijos',
      'Bacon Picado',
      'Calabresa Fatiada',
      'Ovo',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'x-tudao': {
    ingredients: [
      'Pão Tradicional',
      'Carne',
      'Frango',
      'Presunto',
      'Queijo',
      'Cheddar Creme',
      'Bacon Picado',
      'Calabresa',
      'Ovo',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'duplo-picanha': {
    ingredients: [
      'Pão Tradicional',
      '2 Carnes',
      '2 Presuntos',
      '2 Queijos',
      '2 Maionese',
      '2 Ketchup',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'x-tudo-picanha': {
    ingredients: [
      'Pão Tradicional',
      'Carne',
      'Presunto',
      'Queijo',
      'Bacon Picado',
      'Calabresa Fatiada',
      'Ovo',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'bacon-picanha': {
    ingredients: ['Pão Tradicional', 'Carne', 'Presunto', 'Queijo', 'Bacon Picado', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'x-tudo': {
    ingredients: [
      'Pão Tradicional',
      'Carne',
      'Presunto',
      'Queijo',
      'Bacon Picado',
      'Calabresa',
      'Ovo',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'egg-bacon': {
    ingredients: [
      'Pão Tradicional',
      'Carne',
      'Presunto',
      'Queijo',
      'Bacon Picado',
      'Ovo',
      'Salada',
    ],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'burguer-picanha': {
    ingredients: ['Pão Tradicional', 'Carne', 'Presunto', 'Queijo', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'bacon-burguer': {
    ingredients: ['Pão Tradicional', 'Carne', 'Presunto', 'Queijo', 'Bacon Picado', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'calabresa-burguer': {
    ingredients: ['Pão Tradicional', 'Carne', 'Presunto', 'Queijo', 'Calabresa Fatiada', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'x-frango': {
    ingredients: ['Pão Tradicional', 'Frango Desfiado', 'Queijo', 'Presunto', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'egg-burguer': {
    ingredients: ['Pão Tradicional', 'Carne', 'Queijo', 'Ovo', 'Salada'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  'x-burguer': {
    ingredients: ['Pão Tradicional', 'Carne', 'Queijo', 'Maionese', 'Salada', '2 Ketchup'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
  hamburguer: {
    ingredients: ['Pão Tradicional', 'Carne', 'Maionese', 'Salada', '2 Ketchup'],
    quickNotes: [
      {
        id: 'obs-amassar-pao',
        name: 'Amassar o pão na chapa',
      },
      {
        id: 'obs-bem-passado',
        name: 'Carne bem passada',
      },
      {
        id: 'obs-sem-ketchup',
        name: 'Sem ketchup',
      },
      {
        id: 'obs-sem-maionese',
        name: 'Sem maionese',
      },
    ],
    companionIds: [
      'batata-pequena',
      'batata-premium-grande',
      'coca-1-5l',
      'coca-lata',
      'guarana-lata',
      'guaravita',
    ],
  },
};
