/**
 * Verificações automáticas de comportamento. Cada test descreve um cenário e assert compara
 * o resultado obtido com o esperado; uma divergência faz o teste falhar.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateFulfillment, validAddress } from './fulfillment-service.ts';
import { calculateOrderTotals } from '../utils/cart-calculations.ts';
import { money } from '../utils/money.ts';
import type { StoreData } from '../types/store-data.ts';
const store: StoreData = {
  settings: {
    name: 'Test',
    phone: null,
    address: null,
    timeZone: 'America/Sao_Paulo',
    acceptingOrders: true,
    isOpen: true,
    deliveryMinutes: 40,
    pickupMinutes: 20,
    modalities: ['delivery', 'pickup', 'local'],
  },
  hours: [],
  areas: [{ id: 'a', neighborhood: 'São José', city: 'São Pedro', state: 'RJ', fee: 1000 }],
};
const address = {
  id: '',
  recipient: '',
  postalCode: '12345678',
  street: 'Rua Teste',
  number: '1',
  neighborhood: 'sao jose',
  city: 'sao pedro',
  state: 'RJ',
};
test('delivery requires complete address and matching city, state and neighborhood', () => {
  assert.equal(evaluateFulfillment(store, { modality: 'delivery', address }).ready, true);
  for (const field of ['city', 'state', 'neighborhood']) {
    assert.equal(
      evaluateFulfillment(store, {
        modality: 'delivery',
        address: { ...address, [field]: 'other' },
      }).ready,
      false,
    );
  }
  assert.equal(validAddress({ ...address, street: ' ' }), false);
  assert.equal(validAddress({ ...address, postalCode: '123' }), false);
});
test('switching delivery to pickup or local removes the delivery fee', () => {
  const items = [
    {
      id: '1',
      productId: '1',
      name: 'Test',
      basePrice: money(4000),
      quantity: 1,
      selections: [],
      notes: '',
    },
  ];
  for (const modality of ['delivery', 'pickup', 'local'] as const) {
    const result = evaluateFulfillment(store, { modality, address });
    assert.equal(
      calculateOrderTotals(items, result.fee).total,
      modality === 'delivery' ? 5000 : 4000,
    );
  }
});
test('closed store and disabled modality block confirmation', () => {
  assert.equal(
    evaluateFulfillment(
      { ...store, settings: { ...store.settings, isOpen: false } },
      { modality: 'pickup', address: null },
    ).ready,
    false,
  );
  assert.equal(
    evaluateFulfillment(
      { ...store, settings: { ...store.settings, modalities: ['pickup'] } },
      { modality: 'delivery', address },
    ).ready,
    false,
  );
  assert.equal(evaluateFulfillment(store, { modality: 'pickup', address: null }).ready, true);
});
