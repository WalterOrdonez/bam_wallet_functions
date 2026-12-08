'use strict';

// INV-7 / R13 / D5: debe ser la misma región que la base de Firestore.
// PENDIENTE (T9): confirmar en Firebase Console > Firestore > Configuración.
// "us-central1" es la región de una base multirregión nam5 / us-central.
const REGION = 'us-central1';

module.exports = { REGION };
