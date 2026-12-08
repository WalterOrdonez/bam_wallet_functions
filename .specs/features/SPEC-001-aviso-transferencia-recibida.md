# Feature: Aviso push al destino de una transferencia (SPEC-001)
> Estado: **Propuesta**. Contrato v1 (2026-12-08), tomado de SPEC-009 de la app.
## Contexto y objetivo
La app `bam_wallet_transfers` permite transferir dinero a la cuenta de un tercero. Para que el destino se entere aunque no tenga la app abierta, esta función envía una notificación push por FCM cuando se crea la transferencia. Enviar por FCM exige credenciales de servidor, por eso vive aquí y no en la app.
## Historia
Como titular de una cuenta quiero recibir una notificación en mi teléfono cuando alguien me transfiere dinero, para enterarme aunque no tenga la app abierta.
## Reglas de negocio
### Disparador
R1. La función `onTransferCreatedNotify` se activa al **crear** un documento `users/{uid}/transfers/{transferId}` en Firestore. Se ejecuta después de que la transferencia quedó aplicada: un fallo aquí nunca afecta a la transferencia ni a los saldos. Los reintentos están desactivados.
R2. Solo avisa si `type` es `third_party` y `destinationUid` es un texto distinto de `uid`. En cualquier otro caso termina sin enviar nada.
R3. Si falta un dato necesario (`destinationUid`, `destinationAmount` numérico mayor que cero, `destinationCurrency` igual a `usd` o `quetzal`), registra un aviso con el `transferId` y termina sin enviar nada (INV-3).
### Destinatarios
R4. Los destinatarios salen de `users/{destinationUid}.notificationTokens`. Se descartan los valores que no sean texto o estén vacíos y los repetidos. Si no queda ninguno, termina sin enviar nada y sin error. Si el documento del usuario no existe, se trata igual.
R5. Se envía a todos los tokens. FCM admite hasta 500 por envío múltiple, así que más de 500 se parten en grupos de 500.
### Mensaje
R6. El mensaje tiene:
- `notification.title`: "Transferencia recibida".
- `notification.body`: "Recibiste {monto} de {remitente}".
- `data` (todos los valores son texto): `type` = `transfer_received`, `transferId`, `destinationProductId`, `amount` (con dos decimales, sin símbolo) y `currency` (`usd` o `quetzal`).
- `android.priority` = `high`, `android.notification.channelId` = `canal_alta_prioridad` y `android.notification.tag` = `transferId`, de modo que un aviso repetido de la misma transferencia reemplaza al anterior.
R7. **Monto:** se usa `destinationAmount` y `destinationCurrency`, con el símbolo de la moneda (`Q` o `$`), miles con coma y punto decimal con dos decimales: `Q1,250.50`, `$100.00`. Un valor con más decimales se redondea a dos.
R8. **Remitente:** es el titular del producto origen (`users/{uid}/products/{sourceProductId}.holderName`), enmascarado: el primer nombre y la inicial de la última palabra ("Walter Ordóñez García" se ve "Walter G."). Un nombre de una sola palabra queda tal cual. Si no se puede obtener (producto inexistente, nombre vacío o error de lectura), el cuerpo es "Recibiste {monto}".
R9. El texto es siempre en español. El mensaje no incluye números de cuenta ni saldos.
### Limpieza de tokens
R10. Los tokens cuyo envío falla con el código `messaging/registration-token-not-registered` se quitan de `users/{destinationUid}.notificationTokens` con `arrayRemove`. Cualquier otro error (en particular, argumento inválido) no borra nada, porque puede deberse al contenido del mensaje y no al token.
### Fallos y registro
R11. Un error al enviar, al leer el remitente o al limpiar tokens se registra (sin datos personales, INV-4) y la función termina bien, excepto cuando ocurre antes de saber qué enviar. Un fallo en un grupo de 500 no impide enviar los demás.
R12. El registro dice, por transferencia: si se envió, a cuántos tokens, cuántos fallaron y cuántos se limpiaron. Nunca incluye tokens, montos, nombres ni cuentas.
### Despliegue
R13. La función se despliega en la región de la base de Firestore, con Node.js 22 y sin reintentos. No requiere variables ni secretos.
## Fuera de alcance
Avisar al remitente, avisos de otros movimientos, localizar el texto según el idioma del usuario, avisos en iOS (no está configurado en la app), preferencias para silenciar avisos, abrir una pantalla concreta al tocar el aviso, y migrar el envío a Firebase Installation IDs (ver riesgo en el PLAN).
## Contrato (copia de SPEC-009 de la app, v1)
Ver `SPEC-001-PLAN.md`, sección "Contrato".
