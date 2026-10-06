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
}

export interface ProductOptionGroup {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  options: readonly ProductOption[];
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  imageUrl?: string;
  price: Money;
  available: boolean;
  addOns: readonly AddOn[];
  optionGroups: readonly ProductOptionGroup[];
}
