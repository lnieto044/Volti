# VOLTI · Cajitas con intención

Prototipo para el hackathon de Belo «Plata sin fronteras» (primer mercado: Colombia).

Quien recibe plata en su cuenta Belo decide hacia dónde va: crea una **cajita con intención** (por ejemplo, «Lanzar mi tienda online») y la divide en una **red de nodos**. Cada nodo es un paso con su monto, su fecha y su condición de cumplimiento. Para los nodos que pagan a otra persona:

1. **Vincular a quien recibe:** la **IA de Belo** recomienda personas de la red de contactos con un puntaje explicable, o se **invita por WhatsApp** a alguien que todavía no está en Belo.
2. **Reservar el pago:** el monto queda apartado en la cajita (custodiado por un aliado regulado) antes de que la persona empiece.
3. **Liberar el pago:** cuando se cumple la lista de verificación y las dependencias, el dueño libera el pago (comisión de Belo: 1,5 %).

También incluye ahorro programado a corto, mediano y largo plazo, pagos por recibir, red de referidos y movimientos.

## Requisitos

- Node.js 16.14 o superior (probado con 16.20) y npm 8.

## Cómo correrlo

```powershell
npm install
npm run dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:4000/api>

Para una sola URL (producción): `npm run build` y luego `npm start` (la API sirve la web en <http://localhost:4000>).

| Comando | Qué hace |
|---|---|
| `npm run dev` | API y web con recarga automática |
| `npm run seed` | Regenera `backend/data/db.json` y los CSV |
| `npm test` | 25 pruebas del backend (reglas, datos, API, WhatsApp, configuración) |
| `npm run typecheck` | Revisión de tipos de backend y frontend |
| `npm run build` / `npm start` | Compila y arranca en modo producción |

## Datos de prueba

La base se genera con una semilla fija (`2026`), así que siempre sale igual: **1.620 registros** en 7 colecciones (todas con más de 50).

| Colección | Registros |
|---|---|
| usuarios | 66 |
| contactos | 424 |
| cajitas | 52 |
| nodos | 204 |
| propuestas | 101 |
| invitaciones | 60 |
| movimientos | 713 |

Todas las personas, teléfonos y montos son **ficticios**; ninguno corresponde a una persona real. La sesión se elige con el selector «Perfil» (encabezado `x-usuario-id`); en producción vendría del inicio de sesión de Belo. La pantalla **Datos** permite ver las colecciones y restaurar los datos iniciales. Los mismos datos están en `backend/data/csv`.

Recorrido sugerido: perfil **Ana Rodríguez** → cajita «Lanzar mi tienda online de café y arepas» → nodo «Desarrollo de la app» → **¿Quién recibe este pago?**

## WhatsApp

- **Sin configurar nada:** se abre WhatsApp con el mensaje escrito y la persona elige el contacto.
- **Con la API de Meta:** envío automático con plantilla aprobada y estados de entrega. Paso a paso en [docs/WHATSAPP_META.md](docs/WHATSAPP_META.md). Las credenciales van en `backend/.env` (ver `backend/.env.example`).

## Estructura

```text
backend/
  src/domain/        tipos y reglas del negocio (estados del nodo, liberación, comisión, plazos)
  src/data/          generador de datos con semilla
  src/repositorios/  almacén JSON y repositorio genérico (cambiable por una base de datos)
  src/servicios/     cajitas, nodos, vínculos (IA y WhatsApp), consultas, WhatsApp (Meta)
  src/api/           rutas Express, validación con zod, sesión
  tests/             pruebas con vitest y supertest
frontend/
  src/paginas/       Inicio, Cajitas, Cajita (mapa de entregas), Nodo (liberación del pago),
                     Vincular (IA de Belo y WhatsApp), Por recibir, Referidos, Movimientos, Datos, Unirse
  src/componentes/   red de nodos, red de candidatos, formulario de nodo personalizado, básicos
docs/
  WHATSAPP_META.md   conexión con la API de WhatsApp de Meta, paso a paso
```

## API principal

| Método y ruta | Uso |
|---|---|
| `GET /api/inicio` | Resumen de la cuenta, cajita principal, actividad |
| `GET/POST /api/cajitas`, `GET/PATCH /api/cajitas/:id` | Cajitas con intención |
| `POST /api/cajitas/:id/aportes` | Aportar desde el saldo Belo |
| `POST /api/cajitas/:id/nodos`, `GET/PATCH/DELETE /api/nodos/:id` | Nodos personalizados |
| `POST /api/nodos/:id/acciones/:accion` | `fondear`, `entregar`, `liberar`, `cumplir`, `cancelar`, `desvincular` |
| `GET /api/nodos/:id/recomendaciones` | IA de Belo (puntaje 0 a 100 con desglose) |
| `POST /api/nodos/:id/propuestas` | Enviar propuesta a alguien de la red |
| `POST /api/nodos/:id/invitaciones` | Invitar por WhatsApp (devuelve el enlace) |
| `POST /api/invitaciones/:id/enviar` | Enviar con la API de Meta |
| `GET /api/invitaciones/:codigo`, `POST .../aceptar` | Página pública de la invitación |
| `GET/POST /api/webhooks/whatsapp` | Webhook de Meta (verificación y estados) |
| `GET /api/por-recibir`, `/api/referidos`, `/api/movimientos`, `/api/datos` | Consultas |

## Límites del prototipo

- La IA de Belo es un motor de puntaje explicable (habilidad 40, red 25, reputación 20, tarifa 10, disponibilidad 5) detrás de una interfaz `MotorRecomendacion`; se puede cambiar por un modelo de lenguaje sin tocar el resto.
- La custodia, la verificación de identidad y el saldo Belo están representados en los datos; en producción vendrían de Belo y del aliado regulado.
- El envío por la API de Meta requiere una plantilla aprobada y el consentimiento de quien recibe el mensaje.
