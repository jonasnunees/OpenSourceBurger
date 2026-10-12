export interface StoreData {
  categories?: { id: string; name: string; pointsPerReal?: number }[];
  rewards?: { id: string; name: string; requiredPoints: number }[];
  settings: {
    name: string;
    phone: string | null;
    address: string | null;
    timeZone: string;
    acceptingOrders: boolean;
    isOpen: boolean;
    deliveryMinutes: number;
    pickupMinutes: number;
    modalities: ('delivery' | 'pickup' | 'local')[];
  };
  hours: { weekday: number; opensAt: string; closesAt: string; enabled: boolean }[];
  areas: { id: string; neighborhood: string; city: string; state: string; fee: number }[];
}
