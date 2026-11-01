/**
 * Busca e valida horários, áreas de entrega, categorias e demais configurações da loja.
 * Dados inválidos são rejeitados antes de chegar às telas ou aos cálculos.
 */
import type { StoreData } from '../types/store-data.ts';
import { ApiError } from '../types/api.ts';
import { getApiData } from './api-client.ts';

export function parseStoreData(input: unknown): StoreData {
  const data = input as StoreData | null;
  const settings = data?.settings;
  if (
    !settings ||
    typeof settings.name !== 'string' ||
    !settings.name.trim() ||
    ![settings.phone, settings.address].every(
      (value) => value === null || typeof value === 'string',
    ) ||
    typeof settings.timeZone !== 'string' ||
    typeof settings.acceptingOrders !== 'boolean' ||
    typeof settings.isOpen !== 'boolean' ||
    ![settings.deliveryMinutes, settings.pickupMinutes].every(
      (value) => Number.isInteger(value) && value > 0,
    ) ||
    !Array.isArray(settings.modalities) ||
    !settings.modalities.every((mode) => ['delivery', 'pickup', 'local'].includes(mode)) ||
    !Array.isArray(data?.hours) ||
    !data.hours.every(
      (hour) =>
        hour &&
        Number.isInteger(hour.weekday) &&
        hour.weekday >= 0 &&
        hour.weekday <= 6 &&
        typeof hour.enabled === 'boolean' &&
        [hour.opensAt, hour.closesAt].every(
          (time) =>
            typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time),
        ),
    ) ||
    !Array.isArray(data.areas) ||
    !data.areas.every(
      (area) =>
        area &&
        ['id', 'neighborhood', 'city', 'state'].every(
          (key) => typeof area[key as keyof typeof area] === 'string',
        ) &&
        Number.isSafeInteger(area.fee) &&
        area.fee >= 0,
    )
  )
    throw new ApiError('INVALID_RESPONSE', 'As configurações da loja estão incompletas.');
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: settings.timeZone });
  } catch {
    throw new ApiError('INVALID_RESPONSE', 'O fuso horário da loja é inválido.');
  }
  if (
    (data.categories !== undefined &&
      (!Array.isArray(data.categories) ||
        !data.categories.every(
          (category) =>
            category &&
            typeof category.id === 'string' &&
            typeof category.name === 'string' &&
            (category.pointsPerReal === undefined ||
              (Number.isInteger(category.pointsPerReal) &&
                category.pointsPerReal >= 0 &&
                category.pointsPerReal <= 2)),
        ))) ||
    (data.rewards !== undefined &&
      (!Array.isArray(data.rewards) ||
        !data.rewards.every(
          (reward) =>
            reward &&
            typeof reward.id === 'string' &&
            typeof reward.name === 'string' &&
            Number.isSafeInteger(reward.requiredPoints) &&
            reward.requiredPoints > 0,
        )))
  )
    throw new ApiError('INVALID_RESPONSE', 'Os dados do programa de fidelidade são inválidos.');
  return data;
}

export async function getStore(signal?: AbortSignal): Promise<StoreData> {
  return parseStoreData(await getApiData<unknown>('/api/store', undefined, signal));
}
