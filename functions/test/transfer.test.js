'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTransfer, RESULT } = require('../src/transfer');

const valid = {
  type: 'third_party',
  sourceProductId: 'prod_001',
  destinationUid: 'maria',
  destinationProductId: 'prod_002',
  destinationAmount: 100,
  destinationCurrency: 'quetzal',
};

test('transferencia válida devuelve los datos normalizados', () => {
  assert.deepEqual(parseTransfer(valid, 'walter'), {
    result: RESULT.NOTIFY,
    transfer: {
      senderUid: 'walter',
      destinationUid: 'maria',
      destinationProductId: 'prod_002',
      sourceProductId: 'prod_001',
      amount: 100,
      currency: 'quetzal',
    },
  });
});

test('tipo own o sin datos no avisa (R2)', () => {
  assert.equal(parseTransfer({ ...valid, type: 'own' }, 'walter').result, RESULT.SKIP);
  assert.equal(parseTransfer(undefined, 'walter').result, RESULT.SKIP);
});

test('destino igual al remitente o que no es texto no avisa (R2)', () => {
  assert.equal(parseTransfer({ ...valid, destinationUid: 'walter' }, 'walter').result, RESULT.SKIP);
  assert.equal(parseTransfer({ ...valid, destinationUid: 7 }, 'walter').result, RESULT.SKIP);
});

test('datos incompletos son inválidos (R3)', () => {
  const invalid = [
    { destinationUid: '' },
    { destinationAmount: undefined },
    { destinationAmount: '100' },
    { destinationAmount: 0 },
    { destinationAmount: -5 },
    { destinationAmount: NaN },
    { destinationCurrency: 'eur' },
    { destinationCurrency: undefined },
  ];
  for (const override of invalid) {
    assert.equal(parseTransfer({ ...valid, ...override }, 'walter').result, RESULT.INVALID);
  }
});

test('acepta usd (R3)', () => {
  assert.equal(parseTransfer({ ...valid, destinationCurrency: 'usd' }, 'walter').result, RESULT.NOTIFY);
});
