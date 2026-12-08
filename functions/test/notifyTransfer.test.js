'use strict';

// Pruebas del orquestador con el emulador de Firestore y un messaging simulado (D3).
// Se ejecutan con `npm test` (firebase emulators:exec).

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const { notifyTransfer } = require('../src/notifyTransfer');
const { NOT_REGISTERED } = require('../src/tokens');

const hasEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const opts = { skip: hasEmulator ? false : 'requiere el emulador de Firestore (npm test)' };

if (hasEmulator && getApps().length === 0) initializeApp({ projectId: 'demo-bam-wallet' });
const db = hasEmulator ? getFirestore() : null;

/** Logger simulado que guarda todo lo registrado. */
function fakeLogger() {
  const logs = [];
  const log = (level) => (msg, meta) => logs.push({ level, msg, meta });
  return { logs, info: log('info'), warn: log('warn'), error: log('error') };
}

/**
 * Messaging simulado. `failCodes` (token -> código) hace fallar tokens concretos;
 * `failCalls` (índices) hace lanzar al envío completo.
 */
function fakeMessaging({ failCodes = {}, failCalls = [] } = {}) {
  const calls = [];
  return {
    calls,
    async sendEachForMulticast(message) {
      const index = calls.length;
      calls.push(message);
      if (failCalls.includes(index)) throw new Error('fcm caído');
      const responses = message.tokens.map((t) =>
        failCodes[t] ? { success: false, error: { code: failCodes[t] } } : { success: true },
      );
      const failureCount = responses.filter((r) => !r.success).length;
      return { responses, successCount: responses.length - failureCount, failureCount };
    },
  };
}

const transferData = {
  type: 'third_party',
  sourceProductId: 'prod_001',
  destinationUid: 'maria',
  destinationProductId: 'prod_002',
  destinationAmount: 100,
  destinationCurrency: 'quetzal',
};

/** Prepara Firestore: usuario destino y producto origen. */
async function seed({ tokens = ['t1', 't2'], mariaExists = true, holderName = 'Walter Ordóñez García' } = {}) {
  await Promise.all([db.doc('users/maria').delete(), db.doc('users/walter/products/prod_001').delete()]);
  if (mariaExists) await db.doc('users/maria').set({ notificationTokens: tokens });
  if (holderName !== null) await db.doc('users/walter/products/prod_001').set({ holderName });
}

async function run(data = transferData, { messaging = fakeMessaging(), logger = fakeLogger(), database = db } = {}) {
  await notifyTransfer(
    { uid: 'walter', transferId: 'T1', data },
    { db: database, messaging, logger, FieldValue },
  );
  return { messaging, logger };
}

test('tercero: envía a todos los tokens con el mensaje del contrato (R1, R4, R6)', opts, async () => {
  await seed();
  const { messaging } = await run();
  assert.equal(messaging.calls.length, 1);
  const [msg] = messaging.calls;
  assert.deepEqual(msg.tokens, ['t1', 't2']);
  assert.equal(msg.notification.body, 'Recibiste Q100.00 de Walter G.');
  assert.equal(msg.data.transferId, 'T1');
  assert.equal(msg.android.notification.tag, 'T1');
});

test('own o destino igual al remitente no avisa (R2)', opts, async () => {
  await seed();
  for (const data of [{ ...transferData, type: 'own' }, { ...transferData, destinationUid: 'walter' }]) {
    const { messaging } = await run(data);
    assert.equal(messaging.calls.length, 0);
  }
});

test('datos incompletos: no avisa, registra el transferId y no lanza (R3, R11)', opts, async () => {
  await seed();
  const { messaging, logger } = await run({ ...transferData, destinationAmount: undefined });
  assert.equal(messaging.calls.length, 0);
  assert.equal(logger.logs[0].level, 'warn');
  assert.equal(logger.logs[0].meta.transferId, 'T1');
});

test('destino sin tokens o inexistente no avisa (R4)', opts, async () => {
  await seed({ tokens: [] });
  assert.equal((await run()).messaging.calls.length, 0);
  await seed({ mariaExists: false });
  assert.equal((await run()).messaging.calls.length, 0);
});

test('descarta tokens vacíos, repetidos y no texto (R4)', opts, async () => {
  await seed({ tokens: ['t1', 't1', '', 5, 't2'] });
  const { messaging } = await run();
  assert.deepEqual(messaging.calls[0].tokens, ['t1', 't2']);
});

test('más de 500 tokens se envían en grupos (R5)', opts, async () => {
  await seed({ tokens: Array.from({ length: 1200 }, (_, i) => `t${i}`) });
  const { messaging } = await run();
  assert.deepEqual(messaging.calls.map((c) => c.tokens.length), [500, 500, 200]);
});

test('remitente: una palabra, sin producto, sin nombre (R8)', opts, async () => {
  await seed({ holderName: 'Walter' });
  assert.equal((await run()).messaging.calls[0].notification.body, 'Recibiste Q100.00 de Walter');
  await seed({ holderName: null });
  assert.equal((await run()).messaging.calls[0].notification.body, 'Recibiste Q100.00');
  await seed({ holderName: '' });
  assert.equal((await run()).messaging.calls[0].notification.body, 'Recibiste Q100.00');
  await seed();
  const noProduct = await run({ ...transferData, sourceProductId: undefined });
  assert.equal(noProduct.messaging.calls[0].notification.body, 'Recibiste Q100.00');
});

test('un error al leer el remitente no impide el aviso (R8, R11)', opts, async () => {
  await seed();
  // Base que falla solo al leer el producto del remitente.
  const failingDb = {
    doc: (path) => (path.includes('/products/') ? { get: () => Promise.reject(new Error('x')) } : db.doc(path)),
  };
  const { messaging, logger } = await run(transferData, { database: failingDb });
  assert.equal(messaging.calls[0].notification.body, 'Recibiste Q100.00');
  assert.ok(logger.logs.some((l) => l.level === 'warn' && l.meta.transferId === 'T1'));
});

test('un error al leer el destino se registra y no lanza (R11)', opts, async () => {
  const failingDb = { doc: () => ({ get: () => Promise.reject(new Error('x')) }) };
  const { messaging, logger } = await run(transferData, { database: failingDb });
  assert.equal(messaging.calls.length, 0);
  assert.equal(logger.logs[0].level, 'error');
});

test('quita con arrayRemove los tokens no registrados y conserva el resto (R10)', opts, async () => {
  await seed();
  await run(transferData, { messaging: fakeMessaging({ failCodes: { t2: NOT_REGISTERED } }) });
  const snap = await db.doc('users/maria').get();
  assert.deepEqual(snap.get('notificationTokens'), ['t1']);
});

test('invalid-argument no borra el token (R10)', opts, async () => {
  await seed();
  await run(transferData, { messaging: fakeMessaging({ failCodes: { t2: 'messaging/invalid-argument' } }) });
  const snap = await db.doc('users/maria').get();
  assert.deepEqual(snap.get('notificationTokens'), ['t1', 't2']);
});

test('un fallo del envío no lanza y se registra (R1, R11)', opts, async () => {
  await seed();
  const { logger } = await run(transferData, { messaging: fakeMessaging({ failCalls: [0] }) });
  assert.ok(logger.logs.some((l) => l.level === 'error'));
});

test('un fallo en un grupo no impide los demás (R11)', opts, async () => {
  await seed({ tokens: Array.from({ length: 700 }, (_, i) => `t${i}`) });
  const { messaging } = await run(transferData, { messaging: fakeMessaging({ failCalls: [0] }) });
  assert.equal(messaging.calls.length, 2);
});

test('un error al limpiar tokens se registra y no lanza (R11)', opts, async () => {
  await seed();
  const failingUpdateDb = {
    doc: (path) => {
      const ref = db.doc(path);
      return path === 'users/maria'
        ? { get: () => ref.get(), update: () => Promise.reject(new Error('x')) }
        : ref;
    },
  };
  const { logger } = await run(transferData, {
    messaging: fakeMessaging({ failCodes: { t2: NOT_REGISTERED } }),
    database: failingUpdateDb,
  });
  assert.ok(logger.logs.some((l) => l.level === 'error'));
});

test('el registro solo lleva transferId y conteos (R12, INV-4)', opts, async () => {
  await seed();
  const { logger } = await run(transferData, {
    messaging: fakeMessaging({ failCodes: { t2: NOT_REGISTERED } }),
  });
  const summary = logger.logs.find((l) => l.msg === 'Aviso procesado');
  assert.deepEqual(summary.meta, { transferId: 'T1', tokens: 2, sent: 1, failed: 1, cleaned: 1 });
  const text = JSON.stringify(logger.logs);
  for (const secret of ['t1', 't2', 'Walter', 'Ordóñez', '100']) {
    assert.ok(!text.includes(`"${secret}"`) && !/Walter|Ordóñez|Q100/.test(text), `filtró ${secret}`);
  }
});
