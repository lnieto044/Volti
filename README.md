# VOLTI · Cajitas sociales con líder para Belo

Prototipo funcional para el reto de Belo «Plata sin fronteras» (mercado de entrada: Colombia). Tiene las tres líneas del documento del proyecto:

1. **Cajitas sociales con líder** (núcleo): la junta, tanda, natillera o pasanaku de toda la vida, dentro de Belo. De 5 a 12 personas, cuota fija en dólares digitales, turnos visibles, una **reserva solidaria** que cubre a quien se atrasa (cascada de 6 pasos) y una líder con **puntaje visible**. Sin intereses.
2. **Cajitas con intención**: cuando llega un cobro, la persona le da un propósito, arma una **red de nodos** y vincula a quien recibe cada pago con la **IA de Belo** o una **invitación por WhatsApp**. Belo libera el pago al cumplirse el check.
3. **Project Pool**: proyectos en común de freelancers. El cliente fondea cada hito con un **aliado regulado** y cada integrante cobra su parte directo; Belo cobra una comisión sin custodiar la plata.

## Vistas

| # | Vista | Ruta |
|---|---|---|
| 1 | Inicio: globo con la cajita, saldo, moneda local, próxima cuota, actividad | `/` |
| 2 | Mi cajita: red de turnos alrededor del pozo, lista, próxima cuota con huella | `/mi-cajita` |
| 3 | Garantía solidaria: reserva, cascada recorrible, caso de Pedro, rentabilidad | `/garantia` |
| 4 | Líder: puntaje 0 a 100, cajitas cerradas, armar una cajita en 1 minuto | `/lider` |
| 5 | Familia (hoja de ruta): cuota cubierta desde el exterior | `/familia` |
| 6 | Seguridad: 8 capas, protecciones, alertas, dispositivos y verificador de estafas | `/seguridad` |
| 7 | Conexión con Belo, checklist de cumplimiento y cómo funciona en cada país | `/conexion` |
| 8 | Primera vez, sin banco: alta de Rosa desde un link y primera cuota | `/unirse-cajita/QUISPE5` |
| 9 | Cómo llega por chat: invitación familiar y resumen del grupo | `/chat` |
| 10 | Te llegó plata: dirigir el ingreso con la sugerencia de la IA | `/ingreso` |
| 11 | Crear cajita con intención en 3 pasos, con plantillas | `/cajitas/nueva` |
| 12 | Red de nodos (mapa de entregas) | `/cajitas/:id` |
| 13 | Vincular al nodo: IA de Belo o WhatsApp | `/nodos/:id/vincular` |
| 14 | Invitación por WhatsApp y «¿cómo sé que me pagan?» | `/nodos/:id/vincular?via=whatsapp` |
| 15 | Check cumplido y liberación del pago | `/nodos/:id` |
| — | Project Pool: proyectos, reparto, hitos y flujo del dinero | `/proyectos` |

Funciona en celular, tablet y computador.

## Cómo correrlo en tu computador

Requisitos: Node.js 16.14 o superior y npm 8.

```powershell
npm install
npm run dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:4000/api>

| Comando | Qué hace |
|---|---|
| `npm run dev` | API y web con recarga automática |
| `npm run seed` | Regenera `backend/data/db.json` y los CSV |
| `npm test` | 39 pruebas del backend (reglas, cascada, puntaje, verificador, Project Pool, API, PostgreSQL, WhatsApp) |
| `npm run typecheck` | Revisión de tipos de backend y frontend |
| `npm run build` / `npm start` | Compila y arranca en modo producción (una sola URL en el puerto 4000) |

## Publicarlo en Vercel con base de datos

Paso a paso en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md): importar el repositorio en Vercel, conectar Neon (PostgreSQL) desde la pestaña Storage y volver a publicar. La API crea las tablas y carga los datos iniciales en la primera visita.

## Datos

La base se genera con una semilla fija (`2026`): **4.058 registros** en 17 colecciones, todas con más de 50.

| Colección | Registros | Colección | Registros |
|---|---|---|---|
| usuarios | 84 | grupos (cajitas sociales) | 52 |
| contactos | 424 | miembros | 430 |
| cajitas (con intención) | 52 | cuotas | 962 |
| nodos | 204 | entregas (pozos) | 102 |
| propuestas | 101 | alertas | 73 |
| invitaciones | 60 | dispositivos | 121 |
| movimientos | 975 | verificaciones | 66 |
| pools | 53 | integrantes | 147 |
| hitos | 152 | | |

Las personas, teléfonos y montos son de prueba; ninguno corresponde a una persona real. El perfil se elige con el selector «Perfil» (encabezado `x-usuario-id`); en producción vendría del inicio de sesión de Belo.

Recorridos sugeridos:

- **Cajita social:** perfil **Lucía Quispe** → Inicio → Mi cajita → Garantía (probar otro atraso) → Líder (crear una cajita) → Seguridad (verificar «Falso líder») → Familia → abrir el link de Rosa.
- **Cajita con intención:** perfil **Ana Rodríguez** → Te llegó plata → «Lanzar mi tienda online de café y arepas» → nodo «Desarrollo de la app» → ¿Quién recibe este pago?
- **Project Pool:** perfil **Tostadora Andina S.A.S.** → Proyectos → «App de pedidos para Tostadora Andina» → aprobar el hito 2.

## Integraciones

- **Base de datos:** archivo JSON en local; PostgreSQL (Neon / Vercel Postgres) con `DATABASE_URL`. Esquema y vistas en [docs/esquema.sql](docs/esquema.sql).
- **WhatsApp:** por enlace sin configurar nada, o por la API de Meta con plantilla aprobada: [docs/WHATSAPP_META.md](docs/WHATSAPP_META.md).
- **Verificador con IA:** reglas de detección siempre; con `ANTHROPIC_API_KEY` se suma Claude con salida estructurada (requiere Node 20, el de Vercel).

## Estructura

```text
api/index.ts         función de Vercel (la misma API de Express)
backend/
  src/domain/        reglas: cajita social (pozo, reserva, cascada, puntaje, turnos), nodos, verificador, Project Pool, plantillas
  src/data/          generador de datos con semilla
  src/repositorios/  almacén en memoria con archivo JSON o PostgreSQL, y repositorio genérico
  src/servicios/     grupos, seguridad, pools, cajitas, nodos, vínculos (IA y WhatsApp), consultas, IA
  src/api/           rutas Express, validación con zod, sesión
  tests/             pruebas con vitest, supertest y pg-mem
frontend/src/        vistas, componentes (globo, red de turnos, red de nodos, verificador) y estilos
docs/                despliegue, WhatsApp con Meta y esquema de la base de datos
```

## Límites del prototipo

- La custodia, la verificación de identidad, el saldo Belo y las cotizaciones son de referencia; en producción vendrían de Belo y del aliado regulado.
- La IA de Belo para recomendar personas es un motor de puntaje explicable (habilidad 40, red 25, reputación 20, tarifa 10, disponibilidad 5).
- La cajita familiar con regalo de cuota está marcada como hoja de ruta, igual que en el documento.
- El envío por la API de Meta requiere una plantilla aprobada y el consentimiento de quien recibe el mensaje.
