# WhatsApp de Meta conectado a VOLTI en Vercel, paso a paso

Con esto VOLTI envía las invitaciones desde un número de WhatsApp Business, con una plantilla aprobada por Meta. Sabe si el mensaje se entregó y se leyó, y **responde solo** cuando la persona invitada escribe (por ejemplo, «¿y cómo sé que me pagan?»).

| Modo | Cuándo | Cómo funciona |
|---|---|---|
| **Enlace** | Sin credenciales de Meta | Se abre WhatsApp con el mensaje escrito y la persona lo envía desde su celular |
| **Meta** | Con `WHATSAPP_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID` en Vercel | VOLTI envía la plantilla aprobada, recibe los estados de entrega y responde los mensajes |

**Antes:** VOLTI tiene que estar publicado en Vercel ([DESPLIEGUE.md](DESPLIEGUE.md)). Vercel da una dirección fija con HTTPS (por ejemplo `https://volti.vercel.app`), que es justo lo que Meta pide para el webhook y para el botón de la plantilla. En los pasos, reemplaza `TU-DOMINIO` por esa dirección.

> Los secretos van **solo** en Vercel → Settings → Environment Variables. Nunca en el código ni en chats.

---

## Parte 1 · Conectar con el número de prueba (30 minutos + aprobación de la plantilla)

### Paso 1. Cuenta de desarrollador y app

1. Entra a <https://developers.facebook.com> con tu Facebook → **Empezar** y acepta las condiciones.
2. **Mis apps** → **Crear app** → nombre `VOLTI` → caso de uso **Conectarte con clientes a través de WhatsApp**.
3. Elige o crea el **portfolio comercial** (*Business portfolio*) del proyecto y termina.

### Paso 2. Datos de la API

En la app: **WhatsApp** → **Configuración de la API** (*API Setup*):

- Copia el **Identificador del número de teléfono** (*Phone number ID*) → `WHATSAPP_PHONE_NUMBER_ID`.
- Pulsa **Generar token de acceso** → `WHATSAPP_TOKEN`. Es temporal y vence rápido; en el paso 7 lo cambias por uno permanente.
- En **Para** (*To*) → **Administrar lista de números**: agrega tu celular y confírmalo con el código que llega. Con el número de prueba solo se puede escribir a esa lista.
- Pulsa **Enviar mensaje**: si te llega `hello_world`, todo está bien.

### Paso 3. La plantilla de invitación

**Administrador de WhatsApp** (*WhatsApp Manager*) → **Plantillas de mensajes** → **Crear plantilla**:

| Campo | Valor |
|---|---|
| Categoría | **Utilidad** (si Meta la pasa a Marketing, acéptalo: cambia la tarifa, no el funcionamiento) |
| Nombre | `invitacion_volti` |
| Idioma | Español (`es`) |
| Cuerpo | El texto de abajo, con `{{1}}` a `{{5}}` en ese orden |
| Pie (opcional) | `VOLTI · Cajitas con intención` |
| Botón | Llamada a la acción → **Ir al sitio web** → texto `Ver propuesta` → URL **dinámica** `https://TU-DOMINIO/unirse/{{1}}` (ejemplo: `INV2T20`) |

```text
Hola {{1}}, {{2}} te invita a trabajar en «{{3}}», un paso de su cajita con intención en Belo.
El pago es de US$ {{4}} y la entrega es hasta el {{5}}.
El dinero se reserva antes de que empieces y se libera cuando se cumpla lo acordado.
Toca «Ver propuesta» para aceptarla.
```

Ejemplos para la revisión: `{{1}}` Valeria · `{{2}}` Ana Rodríguez · `{{3}}` Campaña de lanzamiento · `{{4}}` 450 · `{{5}}` 6 de junio de 2027.

Envíala y espera el estado **Activa / Aprobada** (Meta puede tardar hasta 24 h).

### Paso 4. Variables en Vercel

Vercel → tu proyecto → **Settings** → **Environment Variables** (marca Production y Preview):

| Variable | Valor |
|---|---|
| `WHATSAPP_TOKEN` | El token (temporal por ahora; permanente en el paso 7) |
| `WHATSAPP_PHONE_NUMBER_ID` | El identificador del número |
| `WHATSAPP_APP_SECRET` | App de Meta → **Configuración de la app** → **Básica** → **Clave secreta de la app** |
| `WHATSAPP_VERIFY_TOKEN` | Un texto que inventas (por ejemplo `volti-webhook-2026`) |
| `WHATSAPP_API_VERSION` | `v27.0` |
| `WHATSAPP_PLANTILLA` | `invitacion_volti` |
| `WHATSAPP_IDIOMA` | `es` |
| `VOLTI_URL_PUBLICA` | `https://TU-DOMINIO` (la misma del botón de la plantilla) |
| `WHATSAPP_LIMITE_DIA` | Opcional. Tope de envíos por día (por defecto 50) para cuidar el número y el costo |
| `WHATSAPP_DESTINOS_PERMITIDOS` | Opcional. Números separados por coma (`573001112222,573009998888`): solo se envía a esos. Útil en el piloto |

Luego **Deployments** → último → **⋯** → **Redeploy**.

### Paso 5. Webhook

App de Meta → **WhatsApp** → **Configuración** → **Webhook** → **Editar**:

- **URL de devolución de llamada:** `https://TU-DOMINIO/api/webhooks/whatsapp`
- **Token de verificación:** el mismo texto de `WHATSAPP_VERIFY_TOKEN`
- **Verificar y guardar** → en **Campos del webhook**, suscríbete a **messages**.

Con Meta conectado, VOLTI rechaza cualquier llamada al webhook que no venga firmada con la clave secreta de la app.

### Paso 6. Probar

1. En VOLTI abre **Conexión Belo**. En «Integraciones», WhatsApp debe decir **Meta conectado**, con el número, el nombre verificado y la calidad que informa Meta. Si dice **Revisar**, el mensaje explica qué falla (token vencido, identificador equivocado…).
2. Perfil **Ana Rodríguez** → cajita «Lanzar mi tienda online de café y arepas» → nodo **Desarrollo de la app** → **¿Quién recibe este pago?** → **Invitar por WhatsApp**.
3. Escribe el nombre y **tu celular** (el de la lista del paso 2) → **Enviar por WhatsApp Business**.
4. Te llega la invitación con el botón **Ver propuesta**. En el nodo, la invitación pasa a «entregada» y «leída».
5. Responde al mensaje «¿y cómo sé que me pagan?»: VOLTI contesta solo con la explicación y el link. Si respondes otra cosa, recibes el resumen de la invitación.

### Paso 7. Token permanente

1. **Configuración del negocio** → **Usuarios** → **Usuarios del sistema** → **Agregar** (`volti-servidor`, rol Administrador).
2. **Asignar activos**: la app y la cuenta de WhatsApp, con control total.
3. **Generar nuevo token** con los permisos `business_management`, `whatsapp_business_messaging` y `whatsapp_business_management`. Si te deja elegir vencimiento, elige **Nunca**.
4. Reemplaza `WHATSAPP_TOKEN` en Vercel y vuelve a publicar.

---

## Parte 2 · Pasar a un número real (escribir a cualquier persona)

Con el número de prueba solo llegan mensajes a la lista del paso 2. Para invitar a personas reales:

1. **Número propio de la empresa.** En el Administrador de WhatsApp → **Números de teléfono** → **Agregar**. Tiene que ser tuyo, con indicativo de país, y poder recibir SMS o llamadas: Meta lo verifica con un código y pide un **PIN de verificación en dos pasos**. Si ese número ya se usa en la app normal de WhatsApp, hay que darlo de baja allí primero.
2. **Nombre visible.** Meta revisa el nombre que verán las personas; su estado aparece como aprobado, pendiente o rechazado.
3. **Medio de pago.** Desde el 1 de julio de 2025 Meta cobra **por mensaje entregado**, y las plantillas de utilidad también se cobran según las tarifas publicadas por país. Las respuestas dentro de la ventana de atención tienen 1.000 mensajes gratis al mes por número. Agrega una tarjeta en **Configuración de pagos** del Administrador de WhatsApp. Sin medio de pago, los mensajes de servicio dejan de entregarse desde el 1 de octubre de 2026.
4. **Cambia el identificador:** el nuevo número tiene otro *Phone number ID*. Actualiza `WHATSAPP_PHONE_NUMBER_ID` en Vercel, vuelve a publicar y comprueba en **Conexión Belo**.
5. **Límites de envío.** Un portfolio nuevo puede escribir a **250 personas distintas en 24 horas**. Sube a **2.000** de una de tres formas: verificando el negocio, con la verificación de un socio, o enviando 2.000 plantillas entregadas fuera de la ventana de atención en 30 días con buena calidad. Después sube solo (10.000, 100.000, ilimitado) si la calidad se mantiene y usas al menos la mitad del límite.
6. Cuando todo esté listo, quita `WHATSAPP_DESTINOS_PERMITIDOS` (si la usaste) para escribir a cualquier número.

## Reglas que hay que respetar

- **Consentimiento:** escribe solo a quien espera tu mensaje. Si muchas personas bloquean o reportan el número, baja la calidad y Meta limita los envíos. La calidad se ve en **Conexión Belo**.
- **Ventana de 24 horas:** fuera de ella solo se envían plantillas aprobadas. Las respuestas automáticas de VOLTI se envían solo cuando la persona acaba de escribir.
- **Sin spam:** VOLTI limita las invitaciones por persona y por día, y el tope diario de `WHATSAPP_LIMITE_DIA`.
- **Sin marcas ajenas:** la plantilla habla de VOLTI y de Belo; no uses logos de WhatsApp ni de Meta.

## Si algo falla

| Lo que ves | Qué hacer |
|---|---|
| Conexión Belo dice «Enlace» | Faltan `WHATSAPP_TOKEN` o `WHATSAPP_PHONE_NUMBER_ID`, o no volviste a publicar |
| Dice «Revisar» con error de token | El token venció: genera el permanente (paso 7) |
| «El destinatario no está permitido» | Con el número de prueba, agrega ese celular a la lista (paso 2) |
| Error de plantilla o de idioma | Revisa que `invitacion_volti` esté **aprobada** y que `WHATSAPP_IDIOMA` sea el mismo idioma |
| El webhook no verifica | El token de verificación no coincide, o falta volver a publicar tras agregar la variable |
| El webhook responde 401 | Falta o está mal `WHATSAPP_APP_SECRET` |
| «Se alcanzó el tope de envíos de hoy» | Sube `WHATSAPP_LIMITE_DIA` o espera al día siguiente; mientras tanto se puede enviar por enlace |

## Para confirmar en el panel de Meta

La documentación pública no da estos datos con exactitud. Revísalos en tu panel antes de presentar:

- Cuánto dura el token temporal y cuántos destinatarios admite el número de prueba.
- Las tarifas vigentes por país para plantillas de utilidad.

## Dónde está en el código

| Archivo | Qué hace |
|---|---|
| `backend/src/servicios/whatsapp.ts` | Plantilla, texto libre, diagnóstico del número, verificación del webhook y firma |
| `backend/src/servicios/vinculos.ts` | `enviarPorMeta` (límites y lista de números permitidos), `registrarEstados` y `responderMensajes` |
| `backend/src/api/rutas.ts` | `POST /api/invitaciones/:id/enviar`, `GET /api/integraciones/whatsapp/diagnostico`, `GET` y `POST /api/webhooks/whatsapp` |
| `backend/src/api/paginas.ts` | Vista previa de los links de invitación en WhatsApp |
| `backend/tests/whatsapp.test.ts`, `produccion.test.ts` | Pruebas de la plantilla, el webhook, la firma, los límites y las vistas previas |
