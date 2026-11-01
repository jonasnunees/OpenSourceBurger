/**
 * Descreve o conjunto de dados da loja recebido pela interface, incluindo horários e áreas atendidas.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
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
