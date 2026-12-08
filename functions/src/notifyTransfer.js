'use strict';

const { parseTransfer, RESULT } = require('./transfer');
const { buildMessage, maskName } = require('./message');
const { cleanTokens, chunk, tokensToRemove } = require('./tokens');

/**
 * Lee el nombre enmascarado del remitente (R8). Cualquier problema devuelve ''
 * para que el aviso salga igual sin el nombre (R11).
 */
async function readSenderName({ db, logger }, { senderUid, sourceProductId }, transferId) {
  if (typeof sourceProductId !== 'string' || sourceProductId.length === 0) return '';
  try {
    const snap = await db.doc(`users/${senderUid}/products/${sourceProductId}`).get();
    return snap.exists ? maskName(snap.get('holderName')) : '';
  } catch (_) {
    // INV-4: solo el id de la transferencia, nunca el detalle del error.
    logger.warn('No se pudo leer el remitente', { transferId });
    return '';
  }
}

/**
 * Envía el mensaje por grupos de 500. Un fallo en un grupo no impide los demás (R11).
 * Devuelve conteos y los tokens que hay que limpiar (R10, R12).
 */
async function sendInGroups({ messaging, logger }, tokens, buildFor, transferId) {
  let sent = 0;
  let failed = 0;
  const toRemove = [];

  for (const group of chunk(tokens)) {
    try {
      const response = await messaging.sendEachForMulticast(buildFor(group));
      sent += response.successCount;
      failed += response.failureCount;
      toRemove.push(...tokensToRemove(group, response.responses));
    } catch (_) {
      failed += group.length;
      logger.error('Falló el envío de un grupo', { transferId, groupSize: group.length });
    }
  }
  return { sent, failed, toRemove };
}

/**
 * Quita de Firestore los tokens no registrados. Es la única escritura (INV-6).
 * Devuelve cuántos se limpiaron.
 */
async function removeTokens({ db, logger, FieldValue }, destinationUid, toRemove, transferId) {
  if (toRemove.length === 0) return 0;
  try {
    await db.doc(`users/${destinationUid}`).update({
      notificationTokens: FieldValue.arrayRemove(...toRemove),
    });
    return toRemove.length;
  } catch (_) {
    logger.error('No se pudieron limpiar los tokens', { transferId });
    return 0;
  }
}

/**
 * Orquesta el aviso de una transferencia recibida (R1-R12).
 * Las dependencias vienen inyectadas para probar sin red (INV-5).
 * Nunca lanza por un fallo de negocio (INV-3).
 *
 * @param {{uid: string, transferId: string, data: object|undefined}} event
 * @param {{db: object, messaging: object, logger: object, FieldValue: object}} deps
 */
async function notifyTransfer({ uid, transferId, data }, deps) {
  const { db, logger } = deps;

  const parsed = parseTransfer(data, uid);
  if (parsed.result === RESULT.SKIP) return;
  if (parsed.result === RESULT.INVALID) {
    logger.warn('Transferencia con datos incompletos, no se avisa', { transferId });
    return;
  }
  const { transfer } = parsed;

  // R4: tokens del destino. Si no hay ninguno, termina sin error.
  let tokens;
  try {
    const destSnap = await db.doc(`users/${transfer.destinationUid}`).get();
    tokens = cleanTokens(destSnap.exists ? destSnap.get('notificationTokens') : undefined);
  } catch (_) {
    logger.error('No se pudo leer el destino', { transferId });
    return;
  }
  if (tokens.length === 0) {
    logger.info('El destino no tiene tokens, no se avisa', { transferId });
    return;
  }

  const senderName = await readSenderName(deps, transfer, transferId);
  const buildFor = (group) =>
    buildMessage({
      tokens: group,
      transferId,
      destinationProductId: transfer.destinationProductId,
      amount: transfer.amount,
      currency: transfer.currency,
      senderName,
    });

  const { sent, failed, toRemove } = await sendInGroups(deps, tokens, buildFor, transferId);
  const cleaned = await removeTokens(deps, transfer.destinationUid, toRemove, transferId);

  // R12: solo id y conteos.
  logger.info('Aviso procesado', { transferId, tokens: tokens.length, sent, failed, cleaned });
}

module.exports = { notifyTransfer };
