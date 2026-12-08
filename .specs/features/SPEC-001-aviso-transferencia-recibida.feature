# Aclaración de escenarios · SPEC-001 · Aviso push al destino de una transferencia
> Documento de aclaración. Cada escenario referencia la regla de negocio (Rn) de la spec.
> Contexto: Walter Ordóñez García (uid "walter") transfiere a María López (uid "maria"). María tiene los tokens "t1" y "t2" en "notificationTokens". El producto origen "prod_001" tiene "holderName" "Walter Ordóñez García".
Escenario: Una transferencia a un tercero genera un aviso (R1, R4, R6)
    Cuando se crea "users/walter/transfers/T1" de tipo "third_party" con destinationUid "maria", destinationAmount 100 y destinationCurrency "quetzal"
    Entonces se envía un mensaje a "t1" y "t2"
    Y "notification.title" es "Transferencia recibida"
    Y "notification.body" es "Recibiste Q100.00 de Walter G."
Escenario: El monto usa la moneda y el formato del destino (R7)
    Cuando se crea una transferencia con destinationAmount 1250.5 y destinationCurrency "usd"
    Entonces "notification.body" contiene "$1,250.50"
Escenario: Un monto con más decimales se redondea a dos (R7)
    Cuando se crea una transferencia con destinationAmount 12.345 y destinationCurrency "quetzal"
    Entonces "notification.body" contiene "Q12.35"
Escenario: El mensaje lleva los datos para la app (R6)
    Cuando se crea "users/walter/transfers/T1" con destinationProductId "prod_002" y destinationAmount 100
    Entonces "data.type" es "transfer_received"
    Y "data.transferId" es "T1"
    Y "data.destinationProductId" es "prod_002"
    Y "data.amount" es "100.00"
    Y "data.currency" es "quetzal"
    Y todos los valores de "data" son textos
Escenario: Configuración de Android y agrupación por transferencia (R6)
    Cuando se crea "users/walter/transfers/T1"
    Entonces "android.priority" es "high"
    Y "android.notification.channelId" es "canal_alta_prioridad"
    Y "android.notification.tag" es "T1"
Escenario: El remitente aparece enmascarado (R8)
    Dado que el titular del producto origen es "Walter Ordóñez García"
    Cuando se crea la transferencia
    Entonces "notification.body" contiene "Walter G."
    Y no contiene "Ordóñez"
Escenario: Titular de una sola palabra (R8)
    Dado que el titular del producto origen es "Walter"
    Cuando se crea la transferencia
    Entonces "notification.body" es "Recibiste Q100.00 de Walter"
Escenario: Sin el nombre del remitente (R8)
    Dado que el producto origen no existe
    Cuando se crea la transferencia
    Entonces "notification.body" es "Recibiste Q100.00"
Escenario: Un error al leer el remitente no impide el aviso (R8, R11)
    Dado que la lectura del producto origen falla
    Cuando se crea la transferencia
    Entonces se envía el mensaje con "Recibiste Q100.00"
Escenario: Una transferencia entre cuentas propias no avisa (R2)
    Cuando se crea una transferencia de tipo "own"
    Entonces no se envía ningún mensaje
Escenario: Un destino igual al remitente no avisa (R2)
    Cuando se crea una transferencia "third_party" con destinationUid igual al uid
    Entonces no se envía ningún mensaje
Escenario: Datos incompletos no avisan y no fallan (R3, R11)
    Cuando se crea una transferencia sin destinationAmount
    Entonces no se envía ningún mensaje
    Y se registra un aviso con el "transferId"
    Y la función termina sin error
Escenario: Moneda desconocida no avisa (R3)
    Cuando se crea una transferencia con destinationCurrency "eur"
    Entonces no se envía ningún mensaje
Escenario: El destino no tiene tokens (R4)
    Dado que "maria" no tiene "notificationTokens"
    Cuando se crea la transferencia
    Entonces no se envía ningún mensaje
    Y la función termina sin error
Escenario: El destino no existe (R4)
    Dado que no existe "users/maria"
    Cuando se crea la transferencia
    Entonces no se envía ningún mensaje
    Y la función termina sin error
Escenario: Se descartan tokens vacíos, repetidos y que no son texto (R4)
    Dado que "notificationTokens" es ["t1", "t1", "", 5, "t2"]
    Cuando se crea la transferencia
    Entonces se envía un mensaje solo a "t1" y "t2"
Escenario: Más de 500 tokens se envían en grupos (R5)
    Dado que "maria" tiene 1200 tokens
    Cuando se crea la transferencia
    Entonces se hacen 3 envíos de 500, 500 y 200 tokens
Escenario: Se limpian los tokens que FCM marca como no registrados (R10)
    Dado que FCM responde "messaging/registration-token-not-registered" para "t2"
    Cuando se envía el aviso
    Entonces "t2" se quita de "notificationTokens" con arrayRemove
    Y "t1" se conserva
Escenario: Un argumento inválido no borra el token (R10)
    Dado que FCM responde "messaging/invalid-argument" para "t2"
    Cuando se envía el aviso
    Entonces "t2" se conserva en "notificationTokens"
Escenario: Un fallo del envío no afecta a la transferencia (R1, R11)
    Dado que el envío por FCM falla
    Cuando se crea la transferencia
    Entonces la transferencia y los saldos quedan aplicados
    Y la función termina sin error
Escenario: Un fallo en un grupo no impide los demás (R11)
    Dado que "maria" tiene 700 tokens y el primer envío falla
    Cuando se crea la transferencia
    Entonces se intenta también el segundo grupo
Escenario: El registro no incluye datos personales (R12)
    Cuando se crea la transferencia y se envía el aviso
    Entonces el registro menciona el "transferId", el número de tokens y los conteos
    Y no contiene tokens, montos, nombres ni números de cuenta
Escenario: Configuración de despliegue (R13)
    Entonces la función usa la región de Firestore, Node.js 22 y no tiene reintentos
    Y no usa variables de entorno ni secretos
