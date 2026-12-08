# Constitución · bam_wallet_functions

## Propósito
Cloud Functions de Firebase de la wallet `bam_wallet_transfers` (app Flutter, repositorio aparte). Hoy tiene una sola función: enviar el aviso push al destino de una transferencia. Este proyecto no expone ninguna API ni participa en la integridad de los saldos: el cliente escribe las transferencias y las reglas de Firestore las validan (ADR-016 de la app).

## Stack
Node.js 22 · JavaScript (CommonJS) · `firebase-functions` (2.ª generación) · `firebase-admin` (Firestore y Messaging) · `node:test` · Firebase Emulator Suite (Firestore).

## Specs
- Formato: `.specs/features/SPEC-00N-<nombre>.md` + `.feature` + `SPEC-00N-PLAN.md`.
- Las reglas se citan en el código y en las pruebas como `(R5)` y los invariantes como `(INV-3)`.
- El contrato con la app se define en SPEC-009 de la app. Si cambia, se cambia primero allá.

## Invariantes
- **INV-1 · Contrato primero.** Los documentos que lee, los que escribe y el formato del mensaje FCM salen del contrato de SPEC-009. Ningún campo se inventa aquí.
- **INV-2 · Sin secretos en el repo.** La función usa las credenciales por defecto de Firebase en la nube. Nunca se guarda una llave de servicio (`*-firebase-adminsdk-*.json`) ni se pone en el repositorio.
- **INV-3 · Un fallo de negocio no lanza.** Datos incompletos, destino sin tokens o un error de FCM se registran y la función termina bien. Los reintentos están desactivados: un aviso duplicado es peor que uno perdido.
- **INV-4 · Logs sin datos personales.** El log nunca incluye tokens, montos, nombres ni números de cuenta. Solo ids (`transferId`) y conteos.
- **INV-5 · Lógica pura aparte de la E/S.** El texto del mensaje, el enmascarado y el formato del monto son funciones puras. La lectura y escritura en Firestore y el envío van inyectados, para probarlos sin red.
- **INV-6 · Mínimo privilegio de escritura.** La única escritura permitida es quitar tokens inválidos de `users/{destinationUid}.notificationTokens`. Nada más.
- **INV-7 · Región = región de Firestore.** La función se despliega en la misma región que la base de datos, para evitar latencia.
- **INV-8 · Cobertura.** Más de 80 % general, de ramas y del código nuevo. Todas las pruebas pasan antes de cada despliegue.

## Convenciones
- Funciones en camelCase, clases en PascalCase.
- Comentarios generales en la lógica no trivial.
- Mensajes de commit: `<tipo>(<alcance>): <descripción en minúsculas>`.
