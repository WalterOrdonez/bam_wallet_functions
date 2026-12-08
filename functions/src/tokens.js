'use strict';

const MAX_TOKENS_PER_SEND = 500;
const NOT_REGISTERED = 'messaging/registration-token-not-registered';

/** Descarta valores que no son texto, vacíos y repetidos (R4). */
function cleanTokens(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter((t) => typeof t === 'string' && t.length > 0);
  return [...new Set(valid)];
}

/** Parte la lista en grupos del tamaño máximo que admite FCM (R5). */
function chunk(items, size = MAX_TOKENS_PER_SEND) {
  const groups = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups;
}

/**
 * Tokens que hay que quitar de Firestore (R10). `responses` llega en el mismo
 * orden que `tokens` (B2). Solo se quitan los "no registrados": otros errores,
 * como invalid-argument, pueden deberse al contenido del mensaje.
 */
function tokensToRemove(tokens, responses) {
  return tokens.filter((_, i) => responses[i]?.error?.code === NOT_REGISTERED);
}

module.exports = { cleanTokens, chunk, tokensToRemove, MAX_TOKENS_PER_SEND, NOT_REGISTERED };
