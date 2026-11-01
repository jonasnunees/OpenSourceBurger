/**
 * Busca os produtos disponíveis na API e acrescenta as informações locais de apresentação.
 */
import type { Product } from '../types/product.ts';
import { getApiData } from './api-client.ts';
import { customizationDetails } from './customization-details.ts';

export async function getProducts(signal?: AbortSignal): Promise<Product[]> {
  const products = await getApiData<Product[]>('/api/products', undefined, signal);
  return products.map((product) => ({ ...customizationDetails[product.id], ...product }));
}
