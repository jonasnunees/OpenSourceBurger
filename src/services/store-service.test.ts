/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStoreData } from './store-service.ts';

const store = {
  settings: {
    name: 'Loja',
    phone: null,
    address: null,
    timeZone: 'America/Sao_Paulo',
    acceptingOrders: false,
    isOpen: false,
    deliveryMinutes: 30,
    pickupMinutes: 20,
    modalities: ['delivery', 'pickup', 'local'],
  },
  hours: [{ weekday: 6, opensAt: '18:00:00', closesAt: '02:00:00', enabled: true }],
  areas: [],
};

test('preserva pausa, horário noturno e contato ausente sem inventar valores', () => {
  assert.deepEqual(parseStoreData(store), store);
});

test('rejeita respostas incompletas e configurações inválidas', () => {
  for (const input of [
    null,
    {},
    { ...store, settings: undefined },
    { ...store, settings: { ...store.settings, phone: undefined } },
    { ...store, settings: { ...store.settings, timeZone: 'invalid' } },
    { ...store, settings: { ...store.settings, modalities: ['unknown'] } },
    { ...store, hours: [{ ...store.hours[0], opensAt: '25:00' }] },
    {
      ...store,
      areas: [{ id: 'area', neighborhood: 'Bairro', city: 'Cidade', state: 'RJ', fee: -1 }],
    },
  ])
    assert.throws(() => parseStoreData(input));
});

test('valida catálogo de fidelidade e multiplicadores recebidos do backend', () => {
  const loyalty = {
    ...store,
    categories: [{ id: 'burger', name: 'Tradicionais', pointsPerReal: 2 }],
    rewards: [{ id: 'reward', name: 'Paçoca', requiredPoints: 50 }],
  };
  assert.deepEqual(parseStoreData(loyalty), loyalty);
  assert.throws(() =>
    parseStoreData({ ...loyalty, categories: [{ ...loyalty.categories[0], pointsPerReal: 3 }] }),
  );
  assert.throws(() =>
    parseStoreData({ ...loyalty, rewards: [{ ...loyalty.rewards[0], requiredPoints: 0 }] }),
  );
});
