# bam_wallet_functions

Cloud Functions de Firebase de la wallet `bam_wallet_transfers`. Hoy tiene una función, `onTransferCreatedNotify`, que envía el aviso push al destino de una transferencia. Specs en `.specs/` (SPEC-001).

## Probar

Requiere Node.js, Java y Firebase CLI con sesión (`firebase login`).

```
cd functions
npm install
npm test          # emulador de Firestore + cobertura (todas las pruebas)
npm run test:unit # solo pruebas puras; las del orquestador se omiten sin emulador
```

## Desplegar

1. Confirmá la región de Firestore (Firebase Console, Firestore, Configuración) y ajustala en `functions/src/config.js` (INV-7).
2. Poné el proyecto en plan Blaze y creá `.firebaserc` con el id del proyecto (`firebase use --add`).
3. Corré `npm test` y verificá que todo pase.
4. `firebase deploy --only functions`

> **Registro npm:** Cloud Build instala las dependencias desde las URLs de `functions/package-lock.json` y no tiene credenciales del registro corporativo (JFrog). Si regenerás el lock en la red del banco, cambiá esas URLs a `https://registry.npmjs.org/` antes de desplegar; si no, el build falla con `E401`.

## Ver logs

```
firebase functions:log --only onTransferCreatedNotify
```

Los logs solo llevan `transferId` y conteos (INV-4).

## Revertir

- Quitar la función: `firebase functions:delete onTransferCreatedNotify --region <región>`.
- Volver a una versión anterior: `git checkout <commit>` y `firebase deploy --only functions`.
