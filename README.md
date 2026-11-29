# VOLTI · Cajitas con intención y ahorro colaborativo

> **Plata sin fronteras. Ahorra con propósito, construye sin fronteras.**

VOLTI es una propuesta fintech para el reto **«Plata sin fronteras» de Belo**, con Colombia como mercado de entrada. Busca conectar metas financieras con personas y compromisos que ayudan a hacerlas realidad.

Este repositorio contiene un **prototipo funcional de hackathon**. Los saldos, aportes, recomendaciones, verificaciones, onboarding y liberaciones de pago que aparecen en la experiencia son de demostración. No representan custodia ni movimiento real de fondos, ni una integración bancaria o de Belo, salvo que se indique explícitamente.

## ¿Qué propone VOLTI?

El prototipo explora tres líneas de producto:

1. **Cajitas sociales con líder.** Una experiencia digital para grupos de 5 a 12 personas inspirada en la junta, tanda, natillera o pasanaku. Representa cuotas fijas en dólares digitales, turnos visibles, una reserva solidaria con cascada de seis pasos y un puntaje visible para la líder. No contempla intereses.
2. **Cajitas con intención.** La persona asigna un propósito a un ingreso, organiza el trabajo en una red de nodos y vincula a quien recibiría cada pago mediante recomendaciones simuladas de IA o una invitación por WhatsApp. El flujo representa la liberación del pago cuando se cumple el check del nodo.
3. **Project Pool.** Una propuesta para proyectos colaborativos de freelancers, con reparto e hitos. El flujo conceptual muestra el fondeo de hitos con un aliado regulado y pagos directos a integrantes, sin custodia por parte de Belo; el prototipo no ejecuta esos movimientos ni integra un aliado.

### Flujo de una Cajita con intención

1. Recibir un ingreso en la billetera (representado en el prototipo).
2. Decidir qué parte destinar a un propósito.
3. Crear la Cajita con intención, su meta y horizonte.
4. Dividir el propósito en nodos con monto, responsable, plazo y condición.
5. Conectar colaboradores mediante matching simulado o invitaciones externas.
6. Representar aportes y avance hacia el fondeo.
7. Revisar el entregable y simular el check y la liberación del pago.

**Caso de uso:** una persona migrante en España quiere iniciar un emprendimiento en Colombia. Crea «Mi emprendimiento», establece una meta y organiza nodos como identidad visual, desarrollo de la aplicación, marketing y capital de trabajo. Para un nodo puede explorar perfiles compatibles o invitar a un freelancer por WhatsApp. La adhesión, los aportes, la verificación y la liberación se muestran como parte de la demostración, no como operaciones reales.

## Vistas del prototipo

| # | Vista | Ruta |
|---|---|---|
| 1 | Inicio: globo con la cajita, saldo, moneda local, próxima cuota y actividad | `/` |
| 2 | Mi cajita: red de turnos alrededor del pozo, lista y próxima cuota con huella | `/mi-cajita` |
| 3 | Garantía solidaria: reserva, cascada recorrible, caso de Pedro y rentabilidad | `/garantia` |
| 4 | Líder: puntaje de 0 a 100, cajitas cerradas y creación de una cajita | `/lider` |
| 5 | Familia (hoja de ruta): cuota cubierta desde el exterior | `/familia` |
| 6 | Seguridad: ocho capas, protecciones, alertas, dispositivos y verificador de estafas | `/seguridad` |
| 7 | Conexión con Belo: checklist de cumplimiento y funcionamiento por país | `/conexion` |
| 8 | Primera vez, sin banco: alta de Rosa desde un enlace y primera cuota | `/unirse-cajita/QUISPE5` |
| 9 | Cómo llega por chat: invitación familiar y resumen del grupo | `/chat` |
| 10 | Te llegó plata: dirigir el ingreso con una sugerencia de IA | `/ingreso` |
| 11 | Crear Cajita con intención en tres pasos, con plantillas | `/cajitas/nueva` |
| 12 | Red de nodos: mapa de entregas | `/cajitas/:id` |
| 13 | Vincular al nodo: IA de Belo o WhatsApp | `/nodos/:id/vincular` |
| 14 | Invitación por WhatsApp y «¿cómo sé que me pagan?» | `/nodos/:id/vincular?via=whatsapp` |
| 15 | Check cumplido y liberación simulada del pago | `/nodos/:id` |
| — | Project Pool: proyectos, reparto, hitos y flujo conceptual del dinero | `/proyectos` |

La interfaz se adapta a celular, tablet y computador.

## Recorridos sugeridos

- **Cajita social:** selecciona el perfil **Lucía Quispe** → Inicio → Mi cajita → Garantía (prueba otro atraso) → Líder (crea una cajita) → Seguridad (verifica «Falso líder») → Familia → abre el enlace de Rosa.
- **Cajita con intención:** selecciona **Ana Rodríguez** → Te llegó plata → «Lanzar mi tienda online de café y arepas» → nodo «Desarrollo de la app» → «¿Quién recibe este pago?».
- **Project Pool:** selecciona **Tostadora Andina S.A.S.** → Proyectos → «App de pedidos para Tostadora Andina» → aprueba el hito 2.

El selector «Perfil» cambia el usuario de demostración mediante el encabezado `x-usuario-id`. En una aplicación real, la identidad tendría que venir de un mecanismo de autenticación adecuado.

## Tecnologías

- **Frontend:** React, TypeScript, Vite y React Router.
- **Backend:** Node.js, Express y TypeScript.
- **Persistencia:** archivo JSON en local o PostgreSQL cuando se configura `DATABASE_URL`.
- **Pruebas:** Vitest, Supertest y pg-mem.

El repositorio usa npm workspaces (`backend` y `frontend`). Revisa `package.json` para consultar las versiones y los scripts definidos.

## Ejecutar localmente

### Requisitos

- Node.js 16.14 o superior y menor que 23, según `package.json`.
- npm 8 o superior.

### Instalación y desarrollo

```bash
npm install
npm run dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:4000/api>

### Comandos disponibles

| Comando | Qué hace |
|---|---|
| `npm run dev` | Inicia API y web con recarga automática |
| `npm run seed` | Regenera `backend/data/db.json` y los CSV |
| `npm test` | Ejecuta 39 pruebas del backend: reglas, cascada, puntaje, verificador, Project Pool, API, PostgreSQL y WhatsApp |
| `npm run typecheck` | Revisa tipos de backend y frontend |
| `npm run build` | Compila backend y frontend |
| `npm start` | Arranca el backend compilado en modo producción; sirve la aplicación desde una sola URL en el puerto 4000 |

## Datos de demostración

La base se genera con la semilla fija `2026`: **4.058 registros en 17 colecciones**. Son datos sintéticos; las personas, teléfonos y montos no corresponden a personas reales.

| Colección | Registros | Colección | Registros |
|---|---:|---|---:|
| usuarios | 84 | grupos (cajitas sociales) | 52 |
| contactos | 424 | miembros | 430 |
| cajitas (con intención) | 52 | cuotas | 962 |
| nodos | 204 | entregas (pozos) | 102 |
| propuestas | 101 | alertas | 73 |
| invitaciones | 60 | dispositivos | 121 |
| movimientos | 975 | verificaciones | 66 |
| pools | 53 | integrantes | 147 |
| hitos | 152 | | |

## Integraciones y despliegue

- **Base de datos:** JSON en local; PostgreSQL (Neon / Vercel Postgres) mediante `DATABASE_URL`. La API crea las tablas y carga datos iniciales en la primera visita. Consulta el [esquema SQL](docs/esquema.sql).
- **WhatsApp:** se puede generar un enlace sin configuración adicional o usar la API de Meta con una plantilla aprobada. Consulta [WhatsApp con Meta](docs/WHATSAPP_META.md). El envío por la API requiere plantilla aprobada y consentimiento de la persona destinataria.
- **Verificador con IA:** siempre aplica reglas de detección; con `ANTHROPIC_API_KEY` también usa Claude con salida estructurada. Esta integración requiere Node 20, como el entorno de Vercel.
- **Vercel y PostgreSQL:** sigue la guía de [despliegue](docs/DESPLIEGUE.md) para importar el repositorio, conectar Neon desde Storage y volver a publicar.

Estas integraciones no cambian el alcance de demostración de las operaciones financieras: configurar una base de datos o un proveedor de IA no habilita custodia, pagos ni una integración con Belo.

## Estructura del repositorio

```text
api/index.ts         función de Vercel (la misma API de Express)
backend/
  src/domain/        reglas de cajita social, nodos, verificador, Project Pool y plantillas
  src/data/          generador de datos con semilla fija
  src/repositorios/  almacén en memoria, archivo JSON o PostgreSQL
  src/servicios/     grupos, seguridad, pools, cajitas, nodos, vínculos y consultas
  src/api/           rutas Express, validación con zod y sesión
  tests/             pruebas con vitest, supertest y pg-mem
frontend/src/        vistas, componentes y estilos
 docs/               despliegue, WhatsApp con Meta y esquema de base de datos
```

## Seguridad, alcance y límites

- No uses datos personales, credenciales ni datos bancarios reales en la demostración.
- Los saldos, aportes, cotizaciones, turnos, recomendaciones, verificaciones, onboarding y liberaciones pueden ser simulados. No deben interpretarse como transacciones o garantías reales.
- La custodia, la verificación de identidad, el saldo Belo y las cotizaciones son referencias visuales; no equivalen a KYC ni a servicios de Belo.
- La recomendación atribuida a IA de Belo es un motor de puntaje explicable simulado: habilidad 40, red 25, reputación 20, tarifa 10 y disponibilidad 5. No representa usuarios reales ni una integración con una IA de Belo.
- Project Pool y el uso de un aliado regulado son una propuesta de flujo, no una integración o servicio financiero disponible en este repositorio.
- La Cajita familiar con regalo de cuota es una hoja de ruta.
- Para llevar la propuesta a producción haría falta evaluar requisitos regulatorios, privacidad, seguridad, operación e integraciones autorizadas.

## Hackathon

Proyecto desarrollado para el reto **«Plata sin fronteras» de Belo**, en el contexto del hackathon **30X Makers**.

**VOLTI — Ahorra con propósito, construye sin fronteras.**
