'use strict';

const SYMBOLS = { quetzal: 'Q', usd: '$' };
const CHANNEL_ID = 'canal_alta_prioridad';

/**
 * Enmascara el nombre del titular (R8): primer nombre + inicial de la última
 * palabra. "Walter Ordóñez García" -> "Walter G.". Una sola palabra queda igual.
 * Devuelve '' si no hay nombre utilizable.
 */
function maskName(name) {
  if (typeof name !== 'string') return '';
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0];
  const last = words[words.length - 1];
  return `${words[0]} ${last.charAt(0).toUpperCase()}.`;
}

/**
 * Monto con dos decimales y sin símbolo ni separador de miles: "1250.50" (R6, R7).
 * El redondeo con EPSILON evita errores de coma flotante (1.005 -> 1.01).
 */
function toPlainAmount(amount) {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  return rounded.toFixed(2);
}

/**
 * Monto con símbolo, miles con coma y dos decimales: "Q1,250.50" (R7).
 */
function formatAmount(amount, currency) {
  const [integer, decimals] = toPlainAmount(amount).split('.');
  const withThousands = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${SYMBOLS[currency]}${withThousands}.${decimals}`;
}

/**
 * Arma el mensaje FCM del contrato v1 (R6-R9).
 *
 * @param {object} params
 * @param {string[]} params.tokens Tokens destino (máximo 500).
 * @param {string} params.transferId
 * @param {string} params.destinationProductId
 * @param {number} params.amount
 * @param {string} params.currency `usd` | `quetzal`
 * @param {string} [params.senderName] Nombre ya enmascarado ('' si se desconoce).
 */
function buildMessage({ tokens, transferId, destinationProductId, amount, currency, senderName }) {
  const formatted = formatAmount(amount, currency);
  const body = senderName ? `Recibiste ${formatted} de ${senderName}` : `Recibiste ${formatted}`;

  return {
    tokens,
    notification: { title: 'Transferencia recibida', body },
    // FCM exige que todos los valores de data sean texto.
    data: {
      type: 'transfer_received',
      transferId: String(transferId),
      destinationProductId: String(destinationProductId ?? ''),
      amount: toPlainAmount(amount),
      currency,
    },
    android: {
      priority: 'high',
      notification: { channelId: CHANNEL_ID, tag: String(transferId) },
    },
  };
}

module.exports = { maskName, formatAmount, toPlainAmount, buildMessage, CHANNEL_ID };
