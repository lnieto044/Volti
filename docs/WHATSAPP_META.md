# Conectar VOLTI con WhatsApp (API de Meta), paso a paso

VOLTI puede enviar las invitaciones de dos maneras:

| Modo | Cuándo se usa | Cómo funciona |
|---|---|---|
| **Enlace** (por defecto) | No hay credenciales de Meta en `backend/.env` | Se abre WhatsApp con el mensaje escrito; tú eliges el contacto y lo envías desde tu celular. No necesita aprobación de nadie. |
| **Meta** (WhatsApp Business Platform) | Pones `WHATSAPP_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID` | VOLTI envía la invitación desde un número de empresa con una **plantilla aprobada** por Meta, y recibe por webhook si se entregó y si se leyó. |

Para la demo basta el modo **Enlace**. Esta guía es para activar el modo **Meta**.

Tiempo estimado: 30 a 45 minutos de trabajo, más la espera de la aprobación de la plantilla (Meta indica que puede tardar hasta 24 horas).

---

## Antes de empezar

- Una cuenta de Facebook para entrar a Meta for Developers.
- Tu celular con WhatsApp, para recibir los mensajes de prueba.
- VOLTI funcionando en tu computador (`npm run dev`).

> **Los secretos solo van en `backend/.env`.** No los pegues en el código, en el documento del proyecto ni en chats. Ese archivo ya está excluido del repositorio en `.gitignore`.

---

## Paso 1. Crear la cuenta de desarrollador

1. Entra a <https://developers.facebook.com> e inicia sesión con Facebook.
2. Pulsa **Empezar** (*Get started*) y acepta las condiciones.
3. Verifica tu cuenta si te lo pide (celular o correo).

## Paso 2. Crear la app

1. Ve a **Mis apps** → **Crear app**.
2. Ponle un nombre, por ejemplo `VOLTI Invitaciones`.
3. En el caso de uso elige **Conectarte con clientes a través de WhatsApp** (*Connect with customers through WhatsApp*).
4. Cuando te pida un **portfolio comercial** (*Business portfolio*), elige uno o crea uno nuevo con el nombre del proyecto.
5. Termina la creación de la app.

## Paso 3. Copiar los datos de la API

1. Dentro de la app, abre **WhatsApp** → **Configuración de la API** (*API Setup*).
2. Meta te da un **número de prueba**. En esa pantalla copia:
   - **Identificador del número de teléfono** (*Phone number ID*) → irá en `WHATSAPP_PHONE_NUMBER_ID`.
   - **Identificador de la cuenta de WhatsApp Business** (*WhatsApp Business Account ID*). VOLTI no lo usa, pero guárdalo: lo necesitas para buscar tus plantillas.
3. Pulsa **Generar token de acceso** (*Generate access token*) y copia el token → irá en `WHATSAPP_TOKEN`.
   Es un **token temporal**: sirve para probar hoy, pero vence. En el paso 9 se cambia por uno permanente.

## Paso 4. Agregar tu celular como destinatario de prueba

Con el número de prueba solo se puede escribir a números que agregues tú.

1. En la misma pantalla, en el campo **Para** (*To*), elige **Administrar lista de números**.
2. Agrega tu celular con indicativo (ejemplo: `+57 300 000 0000`).
3. Escribe el código que te llega por WhatsApp.

## Paso 5. Probar que el token funciona (opcional, 2 minutos)

Desde la misma pantalla pulsa **Enviar mensaje**: te llega la plantilla de ejemplo `hello_world`.

También puedes probarlo desde PowerShell. Cambia los tres valores:

```powershell
$token = "PEGA_AQUI_EL_TOKEN"
$id    = "PEGA_AQUI_EL_PHONE_NUMBER_ID"
$para  = "+57XXXXXXXXXX"
$cuerpo = @{ messaging_product = "whatsapp"; to = $para; type = "template";
             template = @{ name = "hello_world"; language = @{ code = "en_US" } } } | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post -Uri "https://graph.facebook.com/v27.0/$id/messages" `
  -Headers @{ Authorization = "Bearer $token" } -ContentType "application/json" -Body $cuerpo
```

Si responde con `messages` y un `id` que empieza por `wamid.`, el token y el número están bien.

## Paso 6. Crear la plantilla de la invitación

Fuera de una conversación que haya abierto la otra persona, WhatsApp solo deja enviar **plantillas aprobadas**. VOLTI usa una llamada `invitacion_volti`.

1. Abre el **Administrador de WhatsApp** (*WhatsApp Manager*) → **Plantillas de mensajes** → **Crear plantilla**.
2. Completa así:

| Campo | Valor |
|---|---|
| Categoría | **Utilidad** (*Utility*). Si Meta la reclasifica como Marketing, acéptalo: funciona igual, cambia la tarifa. |
| Nombre | `invitacion_volti` (exactamente así) |
| Idioma | **Español** (código `es`) |
| Encabezado | Ninguno |
| Cuerpo | El texto de abajo, con las variables `{{1}}` a `{{5}}` en ese orden |
| Pie de página (opcional) | `VOLTI · Cajitas con intención` |
| Botón | **Llamada a la acción** → **Ir al sitio web**, texto `Ver propuesta`, URL **dinámica** |

**Cuerpo** (puedes ajustar las palabras, pero no el orden ni la cantidad de variables):

```text
Hola {{1}}, {{2}} te invita a trabajar en «{{3}}», un paso de su cajita con intención en Belo.
El pago es de US$ {{4}} y la entrega es hasta el {{5}}.
El dinero se reserva antes de que empieces y se libera cuando se cumpla lo acordado.
Toca «Ver propuesta» para aceptarla.
```

Qué pone VOLTI en cada variable:

| Variable | Contenido | Ejemplo para la revisión |
|---|---|---|
| `{{1}}` | Primer nombre de quien recibe la invitación | `Valeria` |
| `{{2}}` | Nombre de quien invita | `Ana Rodríguez` |
| `{{3}}` | Nombre del nodo | `Campaña de lanzamiento` |
| `{{4}}` | Monto en dólares | `450` |
| `{{5}}` | Fecha límite | `6 de junio de 2027` |

**URL del botón:** `https://TU-DOMINIO/unirse/{{1}}` con ejemplo `INV2T20`. VOLTI pone ahí el código de la invitación, que abre la página para aceptar.

> Usa un **dominio fijo** (el mismo de `VOLTI_URL_PUBLICA`). Si el dominio cambia, hay que crear otra plantilla, porque la URL queda fija en la aprobación.

3. Pulsa **Enviar** y espera a que el estado diga **Activa** o **Aprobada**.

## Paso 7. Configurar VOLTI

1. Copia `backend/.env.example` como `backend/.env`.
2. Completa como mínimo:

```ini
WHATSAPP_TOKEN=el_token_del_paso_3
WHATSAPP_PHONE_NUMBER_ID=el_id_del_paso_3
WHATSAPP_PLANTILLA=invitacion_volti
WHATSAPP_IDIOMA=es
VOLTI_URL_PUBLICA=https://TU-DOMINIO
```

3. Reinicia VOLTI (`Ctrl + C` y otra vez `npm run dev`). En la consola debe aparecer:

```text
WhatsApp: modo «meta»
```

4. Comprueba en el navegador: <http://localhost:4000/api/integraciones/whatsapp> debe responder `"modo":"meta"`.

## Paso 8. Enviar la primera invitación real

1. En VOLTI abre una cajita → un nodo **por vincular** → **¿Quién recibe este pago?** → **Invitar por WhatsApp**.
2. Escribe el nombre y **el celular que agregaste en el paso 4**, con indicativo.
3. Pulsa **Enviar por WhatsApp Business**.
4. Te llega el mensaje con el botón **Ver propuesta**. En VOLTI la invitación queda con el estado «Enviado a WhatsApp».

## Paso 9. Token permanente (para dejarlo funcionando)

El token del paso 3 vence. Para uno que no venza:

1. Entra a **Configuración del negocio** (*Business settings*) del portfolio.
2. **Usuarios** → **Usuarios del sistema** → **Agregar**. Ponle un nombre (`volti-servidor`) y rol **Administrador**.
3. **Asignar activos**: la app del paso 2 y la cuenta de WhatsApp, con control total.
4. **Generar nuevo token**: elige la app y marca estos permisos:
   - `business_management`
   - `whatsapp_business_messaging`
   - `whatsapp_business_management`
5. Si te deja elegir vencimiento, elige **Nunca**. Copia el token y reemplázalo en `WHATSAPP_TOKEN`. Reinicia VOLTI.

## Paso 10. Estados de entrega con webhook (opcional)

Con el webhook, VOLTI sabe si la invitación se **entregó** o se **leyó**, y lo muestra en el nodo.

Meta solo llama a direcciones **HTTPS** con certificado válido, así que VOLTI tiene que estar publicado:

1. Compila y arranca VOLTI en un solo puerto (la API sirve también la web):

```powershell
npm run build
npm start          # queda en http://localhost:4000
```

2. Publícalo con HTTPS: en un servidor con tu dominio, o con un túnel hacia el puerto 4000 (por ejemplo Cloudflare Tunnel o ngrok). Usa una dirección fija: es la misma de `VOLTI_URL_PUBLICA` y del botón de la plantilla.
3. En `backend/.env` agrega:

```ini
WHATSAPP_VERIFY_TOKEN=un-texto-que-inventes
WHATSAPP_APP_SECRET=la_clave_secreta_de_la_app
```

   La clave secreta está en la app → **Configuración de la app** → **Básica** → **Clave secreta de la app**. Con ella VOLTI rechaza cualquier llamada que no venga firmada por Meta.
4. Reinicia VOLTI.
5. En la app de Meta: **WhatsApp** → **Configuración** → **Webhook** → **Editar**:
   - **URL de devolución de llamada:** `https://TU-DOMINIO/api/webhooks/whatsapp`
   - **Token de verificación:** el mismo texto de `WHATSAPP_VERIFY_TOKEN`
   - Pulsa **Verificar y guardar**.
6. En **Campos del webhook**, suscríbete a **messages**.
7. Envía otra invitación: en el detalle del nodo, la invitación pasa a «entregada» y luego a «leída».

---

## Reglas que hay que respetar

- **Consentimiento:** escribe solo a personas que esperan tu mensaje (por ejemplo, alguien con quien ya hablaste del trabajo). Si muchas personas bloquean o reportan el número, Meta baja su calidad y limita los envíos.
- **Ventana de 24 horas:** fuera de una conversación abierta por la otra persona en las últimas 24 horas, solo se pueden enviar plantillas aprobadas. Por eso la invitación es una plantilla.
- **Plantilla exacta:** el nombre, el idioma y la cantidad de variables tienen que coincidir con lo aprobado (5 en el cuerpo y 1 en el botón).
- **Sin marcas ajenas:** el mensaje habla de VOLTI y de Belo como aliado; no uses logos de WhatsApp ni de Meta en la plantilla.

## Si algo falla

| Lo que ves | Causa probable | Qué hacer |
|---|---|---|
| La consola dice `modo «enlace»` | Falta el token o el Phone number ID, o `.env` no está en `backend/` | Revisa el paso 7 y reinicia |
| «WhatsApp no aceptó el envío» con error de autenticación | Token vencido o mal copiado | Genera otro (paso 3) o usa el permanente (paso 9) |
| Error de que el destinatario no está permitido | Con el número de prueba solo se escribe a la lista del paso 4 | Agrega ese celular en el paso 4 |
| Error de plantilla inexistente o de idioma | Nombre o idioma distinto, o la plantilla aún no está aprobada | Revisa `WHATSAPP_PLANTILLA` y `WHATSAPP_IDIOMA` y el estado en el Administrador de WhatsApp |
| Error por cantidad de parámetros | La plantilla no tiene 5 variables en el cuerpo y 1 en la URL | Ajusta la plantilla (paso 6) |
| El webhook no verifica | `WHATSAPP_VERIFY_TOKEN` distinto al del panel, o la URL no es HTTPS | Copia el mismo texto en ambos lados y revisa la URL |
| El webhook responde 401 | `WHATSAPP_APP_SECRET` equivocado | Copia de nuevo la clave secreta de la app |

## Para confirmar en el panel de Meta

Estos puntos no los fija VOLTI y Meta los puede cambiar; revísalos en el panel antes de presentar:

- Cuánto dura el token temporal.
- Cuántos destinatarios de prueba admite el número de prueba.
- Qué pide la verificación del negocio para pasar a un número propio y subir los límites de envío.
- Las tarifas por conversación según la categoría de la plantilla y el país.

## Dónde está esto en el código

| Archivo | Qué hace |
|---|---|
| `backend/src/servicios/whatsapp.ts` | Arma la plantilla, llama a `POST https://graph.facebook.com/<versión>/<PHONE_NUMBER_ID>/messages`, verifica el webhook y la firma `X-Hub-Signature-256` |
| `backend/src/servicios/vinculos.ts` | `enviarPorMeta` (envía y guarda el id del mensaje) y `registrarEstados` (actualiza entregado o leído) |
| `backend/src/api/rutas.ts` | `POST /api/invitaciones/:id/enviar`, `GET /api/integraciones/whatsapp`, `GET` y `POST /api/webhooks/whatsapp` |
| `backend/src/config.ts` | Lee `backend/.env` |
| `backend/tests/whatsapp.test.ts` | Pruebas de la plantilla, el modo, el webhook y la firma |
