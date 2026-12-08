# Plan · SPEC-001 · Aviso push al destino de una transferencia
> Estado: propuesta. Nada implementado.
## Flujo
```
Firestore: se crea users/{uid}/transfers/{transferId}                  (la app, ya validado por las reglas)
└─ onTransferCreatedNotify (onDocumentCreated, región de Firestore, sin reintentos)   (R1, R13)
   ├─ parseTransfer(datos)           → inválido → log y fin                          (R2, R3)
   ├─ type != third_party o destinationUid == uid → fin                              (R2)
   ├─ lee users/{destinationUid}.notificationTokens → limpia → vacío → fin           (R4)
   ├─ lee users/{uid}/products/{sourceProductId}.holderName → enmascara              (R8)
   ├─ buildMessage(...)  (texto, monto, data, android)                               (R6, R7, R9)
   ├─ por cada grupo de 500 tokens: sendEachForMulticast                             (R5)
   └─ tokens con "registration-token-not-registered" → arrayRemove                   (R10)
```
## Estructura
```
bam_wallet_functions/
├─ firebase.json            functions.source = "functions"; emulador de Firestore
├─ .firebaserc              proyecto de Firebase (el mismo de la app)
├─ .specs/                  CONSTITUTION + SPEC-001
└─ functions/
   ├─ package.json          engines.node = "22"; scripts test / deploy
   ├─ index.js              solo conecta: trigger → notifyTransfer con las dependencias reales
   ├─ src/
   │  ├─ transfer.js        parseTransfer(data): valida y normaliza el documento          (R2, R3)
   │  ├─ message.js         maskName, formatAmount, buildMessage                         (R6-R9)
   │  ├─ tokens.js          cleanTokens, chunk, tokensToRemove                           (R4, R5, R10)
   │  └─ notifyTransfer.js  orquesta; recibe { db, messaging, logger } inyectados        (R4-R12)
   └─ test/                 una prueba por archivo de src/ + orquestador con el emulador
```
| Archivo | Responsabilidad | Pura |
|---|---|---|
| `transfer.js` | Devuelve `{ senderUid, destinationUid, destinationProductId, sourceProductId, amount, currency }` o `null` si no hay que avisar | sí |
| `message.js` | Texto y estructura del mensaje FCM | sí |
| `tokens.js` | Limpieza, grupos de 500 y detección de tokens a quitar | sí |
| `notifyTransfer.js` | Lee Firestore, envía, limpia | no (inyectada) |
| `index.js` | Registro del trigger y dependencias reales | no |
## Contrato (copia de SPEC-009 de la app, v1, 2026-12-08)
### Disparador y lecturas
| Dato | Valor |
|---|---|
| Evento | Creación de documento en Firestore |
| Ruta | `users/{uid}/transfers/{transferId}` |
| Campos que lee | `type` (`own` \| `third_party`), `sourceProductId`, `destinationUid`, `destinationProductId`, `destinationAmount` (número), `destinationCurrency` (`usd` \| `quetzal`) |
| Lee | `users/{destinationUid}.notificationTokens` (arreglo de textos), `users/{uid}/products/{sourceProductId}.holderName` |
| Escribe | Solo `arrayRemove` sobre `users/{destinationUid}.notificationTokens` |
### Mensaje FCM
```
{
  "tokens": ["t1", "t2"],
  "notification": {
    "title": "Transferencia recibida",
    "body": "Recibiste Q100.00 de Walter G."
  },
  "data": {
    "type": "transfer_received",
    "transferId": "T1",
    "destinationProductId": "prod_account_001",
    "amount": "100.00",
    "currency": "quetzal"
  },
  "android": {
    "priority": "high",
    "notification": { "channelId": "canal_alta_prioridad", "tag": "T1" }
  }
}
```
Los valores de `data` son todos texto. El `channelId` debe ser exactamente `canal_alta_prioridad`: es el canal que crea la app en Android.
### Documento de ejemplo (transferencia)
```
users/walter/transfers/T1
{
  "type": "third_party",
  "status": "approved",
  "reference": "T1",
  "date": <Timestamp>,
  "rate": 8,
  "sourceProductId": "prod_001",
  "sourceAccountNumber": "0101234567",
  "sourceCurrency": "quetzal",
  "amount": 100.0,
  "destinationUid": "maria",
  "destinationProductId": "prod_002",
  "destinationAccountNumber": "0209876543",
  "destinationCurrency": "quetzal",
  "destinationAmount": 100.0
}
```
## Brechas y riesgos
- B1. FCM marca como obsoleto el envío por tokens de registro a favor de los Firebase Installation IDs (FIDs). Hoy el campo `tokens` sigue funcionando y la app guarda tokens, así que la función usa `tokens`. Si FCM lo elimina, hay que migrar la app y la función a FIDs. No se hace ahora. (fuera de alcance)
- B2. `sendEachForMulticast` devuelve una respuesta por token, en el mismo orden. La limpieza (R10) depende de ese orden: la prueba debe cubrirlo.
- B3. Si FCM reporta `messaging/invalid-argument`, puede ser el contenido del mensaje y no el token; por eso no se borra (R10).
- B4. La región de la función debe coincidir con la de Firestore (INV-7). Hay que confirmarla antes del primer despliegue.
- B5. El Node.js local de desarrollo puede ser más nuevo que el del runtime (22). Las pruebas se escriben sin APIs exclusivas de versiones recientes.
- B6. Los triggers de Firestore entregan el evento al menos una vez: con los reintentos desactivados es raro, pero posible. El `tag` de Android evita el duplicado visible en la mayoría de los casos. (R6)
## Decisiones
- D1. Propuesta. JavaScript (CommonJS) en vez de TypeScript: son pocos archivos y evita una etapa de compilación.
- D2. Propuesta. La lógica va en funciones puras y la E/S inyectada (INV-5), para probar sin FCM ni red.
- D3. Propuesta. Las pruebas del orquestador usan el emulador de Firestore y un `messaging` simulado, no el emulador de Functions.
- D4. Propuesta. Una sola función. Si luego hay más avisos, se agregan en el mismo proyecto.
- D5. Pendiente. Región de despliegue: la de Firestore (confirmar cuál es).
## Tareas
- [ ] T1. Crear el repositorio y la estructura: `firebase init functions` (JavaScript) y `firebase init firestore` (para el emulador), con `engines.node` en 22. Copiar `.specs/`.
- [ ] T2. `message.js`: `maskName`, `formatAmount`, `buildMessage`. Pruebas de cada escenario de R6-R9.
- [ ] T3. `tokens.js`: `cleanTokens`, `chunk`, `tokensToRemove`. Pruebas (R4, R5, R10).
- [ ] T4. `transfer.js`: `parseTransfer`. Pruebas (R2, R3).
- [ ] T5. `notifyTransfer.js`: orquestación con `db`, `messaging` y `logger` inyectados. Pruebas con el emulador de Firestore y un `messaging` simulado: todos los escenarios de Firestore y de envío.
- [ ] T6. `index.js`: trigger `onDocumentCreated` con región, sin reintentos y las dependencias reales. Prueba de que exporta la función con esa configuración.
- [ ] T7. Cobertura > 80 % general, de ramas y del código nuevo (`node --test --experimental-test-coverage`).
- [ ] T8. README del proyecto: cómo probar, cómo desplegar (`firebase deploy --only functions`), cómo ver los logs y cómo revertir.
- [ ] T9. **Manual (Walter):** confirmar la región de Firestore, pasar el proyecto a Blaze, desplegar.
- [ ] T10. **Manual (Walter):** verificar de punta a punta en un Android con la app (SPEC-009 T4 de la app): transferencia a un tercero con la app en primer plano, en segundo plano y cerrada; un token inválido se limpia; una transferencia entre cuentas propias no avisa.
## Límites de las pruebas
Las pruebas no envían mensajes reales: `messaging` es simulado. El envío real y la entrega al teléfono solo se comprueban en T10. El emulador de Firestore valida la lectura y la escritura (`arrayRemove`), no las reglas de seguridad (el Admin SDK las ignora).
## Decisiones técnicas
ADR-017 y SPEC-009 de la app (`bam_wallet_transfers`).
