'use strict';

const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const logger = require('firebase-functions/logger');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

const { REGION } = require('./src/config');
const { notifyTransfer } = require('./src/notifyTransfer');

// INV-2: credenciales por defecto de la nube, sin llaves en el repositorio.
initializeApp();

/**
 * Trigger: se crea users/{uid}/transfers/{transferId} (R1).
 * Región = región de Firestore y sin reintentos (R13, INV-3).
 * Este archivo solo conecta; la lógica vive en src/ (INV-5).
 */
exports.onTransferCreatedNotify = onDocumentCreated(
  {
    document: 'users/{uid}/transfers/{transferId}',
    region: REGION,
    retry: false,
  },
  (event) =>
    notifyTransfer(
      { uid: event.params.uid, transferId: event.params.transferId, data: event.data?.data() },
      { db: getFirestore(), messaging: getMessaging(), logger, FieldValue },
    ),
);
