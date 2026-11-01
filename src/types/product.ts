/**
 * Descreve produtos, adicionais e grupos de opções usados no cardápio e na personalização.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
import type { Money } from './money';

export interface AddOn {
  id: string;
  name: string;
  price: Money;
  available: boolean;
}

export interface ProductOption {
  id: string;
  name: string;
  price: Money;
  exclusive?: boolean;
}

export interface ProductOptionGroup {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  replacesBasePrice?: boolean;
  options: readonly ProductOption[];
}

export interface Product {
  ingredients?: readonly string[];
  quickNotes?: readonly { id: string; name: string }[];
  companionIds?: readonly string[];
  id: string;
  categoryId: string;
  subcategoryId?: string | null;
  subcategoryName?: string | null;
  customizable?: boolean;
  startingPrice?: boolean;
  name: string;
  description: string;
  imageUrl?: string;
  price: Money;
  available: boolean;
  addOns: readonly AddOn[];
  optionGroups: readonly ProductOptionGroup[];
}
