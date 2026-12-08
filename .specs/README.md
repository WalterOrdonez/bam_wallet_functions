# Entrega: spec inicial del proyecto `bam_wallet_functions`

Esta carpeta es la **spec inicial del proyecto de Cloud Functions** que envía el push al destino de una transferencia ([ADR-017](../../adr/017-functions-en-proyecto-aparte.md) y [SPEC-009](../../features/SPEC-009-aviso-transferencia-recibida.md) de la app). Está escrita con el mismo formato de specs que usa la app, para copiarla al repositorio nuevo.

## Cómo usarla
1. Creá el repositorio `bam_wallet_functions` (nombre sugerido).
2. Copiá el contenido de esta carpeta (menos este README) a `.specs/` del repositorio nuevo:
   ```
   .specs/CONSTITUTION.md
   .specs/features/SPEC-001-aviso-transferencia-recibida.md
   .specs/features/SPEC-001-aviso-transferencia-recibida.feature
   .specs/features/SPEC-001-PLAN.md
   ```
3. Seguí las tareas de `SPEC-001-PLAN.md`, en orden.
4. Cuando el proyecto esté desplegado y verificado, esta carpeta se puede borrar de la app: la fuente del contrato sigue siendo SPEC-009.

## Fuente de verdad del contrato
El contrato (documento que dispara la función, campos, formato del mensaje FCM) vive en **SPEC-009 de la app**. La spec de este proyecto lo copia para poder leerse sola, con el sello "Contrato v1 (2026-12-08)". Si el contrato cambia, se cambia primero en SPEC-009 y después aquí.

## Antes de empezar (lo que hace falta de tu parte)
- El proyecto de Firebase en el plan **Blaze** (aceptado).
- La región de tu base de Firestore (Firebase Console, Firestore, Configuración).
- Firebase CLI instalado y con sesión (`firebase login`).
