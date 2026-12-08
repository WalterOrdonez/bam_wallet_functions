'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { REGION } = require('../src/config');

test('exporta notifyTransferReceived con región, sin reintentos y ruta correcta (R1, R13)', () => {
  const { notifyTransferReceived } = require('../index');
  const endpoint = notifyTransferReceived.__endpoint;

  assert.deepEqual(endpoint.region, [REGION]);
  assert.equal(endpoint.eventTrigger.retry, false);
  assert.equal(endpoint.eventTrigger.eventType, 'google.cloud.firestore.document.v1.created');
  assert.equal(endpoint.eventTrigger.eventFilterPathPatterns.document, 'users/{uid}/transfers/{transferId}');
});

test('no declara variables de entorno ni secretos (R13)', () => {
  const { notifyTransferReceived } = require('../index');
  assert.equal(notifyTransferReceived.__endpoint.secretEnvironmentVariables, undefined);
});
