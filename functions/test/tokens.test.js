'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanTokens, chunk, tokensToRemove, NOT_REGISTERED } = require('../src/tokens');

test('cleanTokens: descarta vacíos, repetidos y no texto (R4)', () => {
  assert.deepEqual(cleanTokens(['t1', 't1', '', 5, null, 't2']), ['t1', 't2']);
});

test('cleanTokens: si no es arreglo devuelve vacío (R4)', () => {
  assert.deepEqual(cleanTokens(undefined), []);
  assert.deepEqual(cleanTokens('t1'), []);
});

test('chunk: parte en grupos de 500 (R5)', () => {
  const tokens = Array.from({ length: 1200 }, (_, i) => `t${i}`);
  assert.deepEqual(chunk(tokens).map((g) => g.length), [500, 500, 200]);
});

test('chunk: lista vacía no genera grupos y un grupo exacto es uno solo (R5)', () => {
  assert.deepEqual(chunk([]), []);
  assert.equal(chunk(Array(500).fill('t')).length, 1);
});

test('tokensToRemove: solo los no registrados, respetando el orden (R10, B2)', () => {
  const responses = [
    { success: true },
    { success: false, error: { code: NOT_REGISTERED } },
    { success: false, error: { code: 'messaging/invalid-argument' } },
    { success: false, error: { code: NOT_REGISTERED } },
  ];
  assert.deepEqual(tokensToRemove(['a', 'b', 'c', 'd'], responses), ['b', 'd']);
});

test('tokensToRemove: tolera respuestas faltantes (R10)', () => {
  assert.deepEqual(tokensToRemove(['a', 'b'], [{ success: true }]), []);
});
