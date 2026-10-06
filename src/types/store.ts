import type { Address } from './address';
import type { Money } from './money';

export interface StoreSettings {
  name: string;
  currency: 'BRL';
  locale: 'pt-BR';
  timeZone: string;
  phone: string;
  address: Address;
  cartStorageKey: string;
  cartTtlMs: number;
  estimatedDeliveryMinutes: number;
  estimatedPickupMinutes: number;
  openingHours: readonly {
    weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    opensAt: string;
    closesAt: string;
  }[];
  deliveryAreas: readonly { neighborhood: string; fee: Money }[];
}
