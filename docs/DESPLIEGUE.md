# Publicar VOLTI en Vercel con base de datos, paso a paso

El código ya está en GitHub (`lnieto044/Volti`). Vercel compila la web (React) y publica la API (Express) como función. La base de datos es PostgreSQL en **Neon**, que se conecta desde el mismo panel de Vercel.

Tiempo estimado: 10 a 15 minutos.

## Paso 1. Importar el repositorio

Atajo: <https://vercel.com/new/import?s=https://github.com/lnieto044/Volti> (abre directo la importación de tu repositorio).

1. Entra a <https://vercel.com> e inicia sesión con tu cuenta de GitHub.
2. Pulsa **Add New…** → **Project**.
3. En la lista de repositorios elige **Volti** → **Import**. Si no aparece, pulsa **Adjust GitHub App Permissions** y dale acceso a ese repositorio.
4. En la configuración del proyecto **no cambies nada**: el archivo `vercel.json` ya dice cómo instalar, compilar y dónde está la web.
   - Framework Preset: Other (o Vite, cualquiera sirve)
   - Root Directory: `./`
   - Node.js: lo toma de `package.json` (versión 22).
5. Pulsa **Deploy**. En 1 a 2 minutos tienes una dirección como `https://volti-xxxx.vercel.app`.

Hasta aquí ya funciona, pero sin base de datos los datos se reinician cada vez que la función arranca de nuevo.

## Paso 2. Crear la base de datos (Neon)

1. En el proyecto de Vercel abre la pestaña **Storage**.
2. Pulsa **Create Database** → elige **Neon** (Serverless Postgres) → **Continue**.
3. Elige la región más cercana (por ejemplo, Washington D.C. o São Paulo), el plan gratuito, y pulsa **Create**.
4. En **Connect Project** marca tu proyecto VOLTI y los entornos **Production**, **Preview** y **Development** → **Connect**.

Vercel agrega solo la variable `DATABASE_URL` (y otras de Neon) al proyecto. No hay que copiar nada a mano.

## Paso 3. Variables de entorno

En **Settings** → **Environment Variables** agrega:

| Variable | Valor | ¿Obligatoria? |
|---|---|---|
| `VOLTI_URL_PUBLICA` | La dirección de tu proyecto, por ejemplo `https://volti-xxxx.vercel.app` | Recomendada (va en los links de invitación) |
| `VOLTI_CLAVE_ADMIN` | Una clave que inventes | Recomendada: sin ella, cualquiera podría restaurar los datos desde la pantalla **Datos** |
| `ANTHROPIC_API_KEY` | Tu clave de la API de Claude | No: sin ella el verificador usa las reglas |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, … | Ver [WHATSAPP_META.md](WHATSAPP_META.md) | Para WhatsApp de Meta real; sin ellas funciona por enlace |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Las dos claves que imprime `npx web-push generate-vapid-keys` | Para las notificaciones push; sin ellas los avisos solo se ven en la campana |
| `VAPID_SUBJECT` | La dirección pública (`https://…vercel.app`) o un `mailto:` | Recomendada con las claves VAPID |
| `CRON_SECRET` | Una clave larga que inventes | Para el envío diario de recordatorios (cron de `vercel.json`, 8:00 a. m. hora de Colombia) |

`DATABASE_URL` ya la puso Neon en el paso 2.

## Paso 4. Volver a publicar

1. Ve a **Deployments**, abre el último y pulsa **⋯** → **Redeploy**.
2. Abre la dirección del proyecto. La **primera visita** tarda unos segundos más: la API crea las tablas en Neon y carga los 4.058 registros iniciales. Después responde normal.

## Paso 5. Comprobar que la base de datos funciona

- En VOLTI abre **Conexión Belo**: en «Integraciones de la plataforma», **Base de datos** debe decir **PostgreSQL**.
- En **Datos** ves las 17 colecciones con más de 50 registros cada una.
- En Vercel → **Storage** → tu base Neon → **Open in Neon Console** → **Tables**: aparece `volti_registros`, y las vistas `v_usuarios`, `v_grupos`, `v_cuotas`, `v_pools`… para ver cada colección como tabla. También `resumen_colecciones` con el conteo.

Cualquier cambio en la app (pagar una cuota, crear una cajita, aprobar un hito) queda guardado en Neon y lo ve cualquier persona que abra el link.

## Paso 6. Conectar WhatsApp de Meta

Sigue [WHATSAPP_META.md](WHATSAPP_META.md). Con Vercel ya tienes la dirección fija con HTTPS que pide Meta: el webhook queda en `https://TU-DOMINIO/api/webhooks/whatsapp`.

## Cada vez que cambies el código

Haz `git push` a la rama `main`: Vercel publica solo la versión nueva. No hace falta repetir los pasos.

## Si algo falla

| Lo que ves | Qué hacer |
|---|---|
| El build falla en Vercel | Abre el log del deployment; corre `npm run build -w frontend` en tu computador para ver el mismo error |
| La web carga pero dice «No hay conexión con la API» | Revisa en **Deployments** → **Functions** que exista `api/index`; vuelve a publicar |
| «Base de datos: Local» en Conexión Belo | Falta `DATABASE_URL`: repite el paso 2 y vuelve a publicar |
| Quieres empezar con los datos iniciales | En VOLTI → **Datos** → **Restaurar datos** (reemplaza todo en la base) |

## Probar con la base de datos en tu computador (opcional)

Copia la `DATABASE_URL` de Neon en `backend/.env` y corre `npm run dev`. La consola dirá `Base de datos: PostgreSQL`. Sin esa línea, usa el archivo `backend/data/db.json`.
