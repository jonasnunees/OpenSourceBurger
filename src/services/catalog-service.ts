import type { Product } from '../types/product.ts';
import { getApiData } from './api-client.ts';
import { customizationDetails } from './customization-details.ts';

export async function getProducts(signal?: AbortSignal): Promise<Product[]> {
  const products = await getApiData<Product[]>('/api/products', undefined, signal);
  return products.map((product) => ({ ...customizationDetails[product.id], ...product }));
}
