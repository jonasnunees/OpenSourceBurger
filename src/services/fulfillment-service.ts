/**
 * Valida a modalidade de atendimento e o endereço escolhido.
 * Cruza o endereço com as áreas atendidas para determinar a taxa e os impedimentos da compra.
 */
import type { Address } from '../types/address.ts';
import type { StoreData } from '../types/store-data.ts';
import { money } from '../utils/money.ts';

export type Modality = 'delivery' | 'pickup' | 'local';
export interface Fulfillment {
  modality: Modality | null;
  address: Address | null;
}
const key = 'osb-react-fulfillment-v1';
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

// Verifica campos obrigatórios, CEP com oito dígitos e sigla de estado com duas letras.
export function validAddress(value: unknown): value is Address {
  if (!value || typeof value !== 'object') return false;
  const address = value as Address;
  return (
    ['id', 'recipient', 'postalCode', 'street', 'number', 'neighborhood', 'city', 'state'].every(
      (field) => typeof address[field as keyof Address] === 'string',
    ) &&
    ['street', 'number', 'neighborhood', 'city', 'state'].every(
      (field) => !!address[field as keyof Address]?.trim(),
    ) &&
    /^\d{8}$/.test(address.postalCode) &&
    /^[A-Za-z]{2}$/.test(address.state) &&
    [address.complement, address.reference].every(
      (field) => field === undefined || typeof field === 'string',
    )
  );
}

// Procura a área atendida comparando bairro, cidade e estado sem diferenças de acentos e maiúsculas.
export function deliveryArea(store: StoreData, address: Address | null) {
  if (!address) return undefined;
  return store.areas.find(
    (area) =>
      normalize(area.neighborhood) === normalize(address.neighborhood) &&
      normalize(area.city) === normalize(address.city) &&
      normalize(area.state) === normalize(address.state),
  );
}

// Combina funcionamento da loja, modalidade e endereço; devolve a taxa e o motivo de eventual bloqueio.
export function evaluateFulfillment(store: StoreData, selection: Fulfillment) {
  const area = deliveryArea(store, selection.address);
  const fee = money(selection.modality === 'delivery' ? (area?.fee ?? 0) : 0);
  let error = '';
  if (!store.settings.isOpen || !store.settings.acceptingOrders)
    error = 'A loja não está recebendo pedidos agora.';
  else if (!selection.modality) error = 'Escolha a modalidade do pedido.';
  else if (!store.settings.modalities.includes(selection.modality))
    error = 'Esta modalidade está indisponível.';
  else if (selection.modality === 'delivery' && !validAddress(selection.address))
    error = 'Preencha o CEP, a rua, o número e a área de entrega.';
  else if (selection.modality === 'delivery' && !area)
    error = 'Este endereço está fora da área de entrega.';
  return { fee, error, ready: !error };
}

// Recupera a escolha da sessão da aba e descarta dados que não respeitam o formato esperado.
export function readFulfillment(): Fulfillment {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Fulfillment | null;
    if (
      !value ||
      !['delivery', 'pickup', 'local', null].includes(value.modality) ||
      (value.address !== null && !validAddress(value.address))
    )
      return { modality: null, address: null };
    return { modality: value.modality, address: value.address };
  } catch {
    return { modality: null, address: null };
  }
}

export function saveFulfillment(selection: Fulfillment) {
  if (
    !['delivery', 'pickup', 'local', null].includes(selection.modality) ||
    (selection.address !== null && !validAddress(selection.address))
  )
    throw new Error('Endereço inválido.');
  // As taxas são calculadas com os dados atuais da loja; valores antigos não são salvos nesta seleção.
  sessionStorage.setItem(key, JSON.stringify(selection));
}
