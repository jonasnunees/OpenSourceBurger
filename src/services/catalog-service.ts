import type { Product } from '../types/product.ts';
import { getApiData } from './api-client.ts';

export function getProducts(signal?: AbortSignal): Promise<Product[]> {
  return getApiData<Product[]>('/api/products', undefined, signal);
}
