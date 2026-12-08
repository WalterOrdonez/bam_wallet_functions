'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { maskName, formatAmount, toPlainAmount, buildMessage } = require('../src/message');

test('maskName: primer nombre e inicial de la última palabra (R8)', () => {
  assert.equal(maskName('Walter Ordóñez García'), 'Walter G.');
  assert.equal(maskName('  walter   garcía '), 'walter G.');
});

test('maskName: una sola palabra queda igual (R8)', () => {
  assert.equal(maskName('Walter'), 'Walter');
});

test('maskName: vacío o no texto devuelve vacío (R8)', () => {
  assert.equal(maskName(''), '');
  assert.equal(maskName('   '), '');
  assert.equal(maskName(undefined), '');
  assert.equal(maskName(5), '');
});

test('formatAmount: símbolo, miles y dos decimales (R7)', () => {
  assert.equal(formatAmount(100, 'quetzal'), 'Q100.00');
  assert.equal(formatAmount(1250.5, 'usd'), '$1,250.50');
  assert.equal(formatAmount(1234567.891, 'quetzal'), 'Q1,234,567.89');
});

test('formatAmount: redondea a dos decimales (R7)', () => {
  assert.equal(formatAmount(12.345, 'quetzal'), 'Q12.35');
  assert.equal(formatAmount(1.005, 'usd'), '$1.01');
});

test('toPlainAmount: sin símbolo ni miles (R6)', () => {
  assert.equal(toPlainAmount(1250.5), '1250.50');
});

const base = {
  tokens: ['t1', 't2'],
  transferId: 'T1',
  destinationProductId: 'prod_002',
  amount: 100,
  currency: 'quetzal',
  senderName: 'Walter G.',
};

test('buildMessage: estructura completa del contrato (R6)', () => {
  assert.deepEqual(buildMessage(base), {
    tokens: ['t1', 't2'],
    notification: { title: 'Transferencia recibida', body: 'Recibiste Q100.00 de Walter G.' },
    data: {
      type: 'transfer_received',
      transferId: 'T1',
      destinationProductId: 'prod_002',
      amount: '100.00',
      currency: 'quetzal',
    },
    android: {
      priority: 'high',
      notification: { channelId: 'canal_alta_prioridad', tag: 'T1' },
    },
  });
});

test('buildMessage: todos los valores de data son texto (R6)', () => {
  const { data } = buildMessage({ ...base, destinationProductId: undefined });
  for (const value of Object.values(data)) assert.equal(typeof value, 'string');
});

test('buildMessage: sin remitente el cuerpo no lleva "de" (R8)', () => {
  assert.equal(buildMessage({ ...base, senderName: '' }).notification.body, 'Recibiste Q100.00');
  assert.equal(buildMessage({ ...base, senderName: undefined }).notification.body, 'Recibiste Q100.00');
});

test('buildMessage: nombre de una palabra (R8)', () => {
  assert.equal(
    buildMessage({ ...base, senderName: 'Walter' }).notification.body,
    'Recibiste Q100.00 de Walter',
  );
});
