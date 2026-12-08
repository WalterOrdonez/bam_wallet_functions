'use strict';

// Resultados posibles de parseTransfer.
const RESULT = Object.freeze({
  NOTIFY: 'notify', // hay que avisar
  SKIP: 'skip', // no corresponde avisar (R2)
  INVALID: 'invalid', // faltan datos necesarios (R3)
});

const VALID_CURRENCIES = ['usd', 'quetzal'];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Valida y normaliza el documento de la transferencia (R2, R3).
 * Pura: no lee ni escribe nada.
 *
 * @param {object|undefined} data Datos del documento.
 * @param {string} uid Uid del remitente (dueño de la subcolección).
 * @returns {{result: string, transfer?: object}}
 */
function parseTransfer(data, uid) {
  // R2: solo las transferencias a terceros avisan.
  if (!data || data.type !== 'third_party') {
    return { result: RESULT.SKIP };
  }
  if (typeof data.destinationUid !== 'string' || data.destinationUid === uid) {
    return { result: RESULT.SKIP };
  }

  // R3: datos mínimos para armar el aviso.
  const amount = data.destinationAmount;
  const validAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  if (
    !isNonEmptyString(data.destinationUid) ||
    !validAmount ||
    !VALID_CURRENCIES.includes(data.destinationCurrency)
  ) {
    return { result: RESULT.INVALID };
  }

  return {
    result: RESULT.NOTIFY,
    transfer: {
      senderUid: uid,
      destinationUid: data.destinationUid,
      destinationProductId: data.destinationProductId,
      sourceProductId: data.sourceProductId,
      amount,
      currency: data.destinationCurrency,
    },
  };
}

module.exports = { parseTransfer, RESULT, VALID_CURRENCIES };
