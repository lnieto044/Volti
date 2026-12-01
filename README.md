<div align="center">

<img src="frontend/public/logo.svg" width="84" alt="VOLTI" />

# VOLTI · Cajitas con intención y ahorro colaborativo

**Ahorra con propósito, construye sin fronteras.**

Propuesta fintech para el reto **«Plata sin fronteras» de Belo** · hackathon **30X Makers** · mercado de entrada: Colombia

[**▶ Probar el prototipo en vivo**](https://volti-ruby.vercel.app) · [**🎬 Ver el pitch (3 min)**](#pitch-en-3-minutos) · [Arquitectura](#arquitectura) · [Flujos](#flujos-principales) · [Ejecutar localmente](#ejecutar-localmente) · [Alcance](#seguridad-alcance-y-límites) · [Equipo](#equipo)

![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178c6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169e1?logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Desplegado_en-Vercel-000000?logo=vercel&logoColor=white)
![Pruebas](https://img.shields.io/badge/pruebas-52_✓-0f9f74)

</div>

VOLTI busca conectar metas financieras con las personas y los compromisos que ayudan a hacerlas realidad.

> **¿Se hizo con herramientas no-code?** No. VOLTI está escrito en código: **TypeScript** de punta a punta, con frontend en React, API en Express, persistencia en PostgreSQL, integraciones listas para configurar (WhatsApp Business de Meta e IA de Claude), notificaciones push reales y 52 pruebas automáticas. Este repositorio público tiene todo el código fuente.

> **Prototipo de hackathon.** Los saldos, aportes, recomendaciones, verificaciones, onboarding y liberaciones de pago que aparecen en la experiencia son de demostración. No representan custodia ni movimiento real de fondos, ni una integración bancaria o con Belo, salvo que se indique explícitamente. Detalle en [Seguridad, alcance y límites](#seguridad-alcance-y-límites).

---

## Pitch en 3 minutos

<div align="center">

<a href="https://volti-ruby.vercel.app/video/VOLTI-pitch.mp4"><img src="docs/img/pitch-preview.gif" width="720" alt="Pitch de VOLTI en video: toca la imagen para verlo con sonido y subtítulos" /></a>

**[▶ Ver el pitch completo con sonido y subtítulos](https://volti-ruby.vercel.app/video/VOLTI-pitch.mp4)** · 2:57 min · [descargar el MP4](frontend/public/video/VOLTI-pitch.mp4)

</div>

El problema, la propuesta y la demo en seis pasos sobre la plataforma real, con los integrantes del equipo presentando cada parte: a Ana le llega un cobro del exterior y dirige una parte a su cajita, la IA de Belo recomienda a quién pagar, Ana invita a Sebas por WhatsApp y el pago, que estaba reservado, se libera cuando aprueba la entrega.

---

## ¿Qué propone VOLTI?

Millones de migrantes y freelancers mueven plata entre países, pero ahorran solos, sin plan, y cada vez que le pagan a alguien de otro país enfrentan comisiones, esperas y estafas. Al mismo tiempo, la tradición latinoamericana de *ahorrar juntos* (la junta en Perú, el pasanaku en Bolivia, la natillera en Colombia, la tanda en México) funciona por confianza… hasta que alguien no paga o quien organiza desaparece. El prototipo explora tres líneas de producto:

| | Línea | Qué propone |
|---|---|---|
| 👥 | **Cajitas sociales con líder** | Una experiencia digital para grupos de 5 a 12 personas inspirada en la junta, tanda, natillera o pasanaku: cuotas fijas en dólares digitales, **turnos visibles** sorteados en la app, una **reserva solidaria** con cascada de seis pasos y un **puntaje visible** para la líder. Sin intereses. |
| 🎯 | **Cajitas con intención** | La persona asigna un propósito a un ingreso (meta, plazo y aporte que ella decide), organiza el trabajo en una **red de nodos** y vincula a quien recibiría cada pago con **recomendaciones simuladas de IA** o una **invitación por WhatsApp**. El pago se representa reservado antes de empezar y **liberado al cumplirse el check**. |
| 🤝 | **Project Pool** | Proyectos colaborativos de freelancers para una empresa, con reparto e hitos. El flujo conceptual muestra el fondeo de cada hito con un **aliado regulado** y pagos directos a cada integrante, sin custodia por parte de Belo; el prototipo no ejecuta esos movimientos ni integra un aliado. |

Por encima de todo, **seguridad**: un verificador de estafas, llave de acceso, huella para cada pago, cuarentena de destinatarios nuevos y alertas en tiempo real.

### Así se ve funcionando

<table>
<tr>
<td width="50%"><img src="docs/img/globo-interactivo.gif" alt="Inicio con el globo interactivo de la cajita" /><br/><sub><b>Inicio:</b> al tocar a una persona del globo se ve su turno, si ya pagó y cuándo recibe el pozo.</sub></td>
<td width="50%"><img src="docs/img/red-de-turnos.gif" alt="Red de turnos de la cajita social" /><br/><sub><b>Mi cajita:</b> el pozo del mes al centro y el orden de turnos, visible para todos.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/whatsapp-y-verificador.gif" alt="Invitación por WhatsApp y verificador de estafas" /><br/><sub><b>Vincular:</b> la IA recomienda, Ana invita a Sebas por WhatsApp y el verificador frena una estafa.</sub></td>
<td width="50%"><img src="docs/img/pago-reservado-y-liberado.gif" alt="Pago reservado y liberado" /><br/><sub><b>Liberación:</b> Sebas ve su pago reservado y se libera cuando Ana aprueba (simulado).</sub></td>
</tr>
</table>

### Guía de primera vez y recordatorios

Lo agregamos después de que una persona de nuestra familia probara la demo sin ayuda: entendía cada pantalla por separado, pero no sabía por dónde empezar ni dónde estaba el verificador.

<table>
<tr>
<td width="33%"><img src="docs/img/guia-primera-vez.png" alt="Guía de primera vez: paso 1 de 4 resaltando el globo de la cajita" /><br/><sub><b>Guía de 4 pasos:</b> resalta en la pantalla real el globo, Garantía, el verificador y la campana. Sale sola la primera vez; se repite con «Ver la guía de la app».</sub></td>
<td width="33%"><img src="docs/img/avisos-recordatorios.png" alt="Campana de avisos con la próxima cuota y el botón para activar las notificaciones" /><br/><sub><b>Campana de avisos:</b> cuotas que vencen, cuotas atrasadas, aportes programados, pagos por liberar, propuestas e hitos por aprobar.</sub></td>
<td width="33%"><img src="docs/img/simular-atraso.png" alt="Garantía: resultado de simular un atraso, resaltado" /><br/><sub><b>Simular un atraso:</b> un solo botón; el resultado aparece resaltado con lo que cubre la reserva y lo que cobra quien tiene el turno.</sub></td>
</tr>
</table>

- **«Qué ves aquí» en cada módulo.** La primera vez que alguien entra a un módulo (Mi cajita, Garantía, Líder, Seguridad, la red de nodos, Project Pool y los demás), una tarjeta corta le dice qué mirar y qué tocar, con los nombres de los botones resaltados. Se cierra con «Entendido» y vuelve con el botón «?» junto al título; en el inicio, ese botón abre la guía de 4 pasos.
- **Recordatorios automáticos por notificación (Web Push).** Quien toca «Activar avisos en este dispositivo» recibe los recordatorios en el celular o el computador, también con la app cerrada: 3 días antes de cada cuota, un día antes, el día que vence y si quedó atrasada; además, pagos por liberar, propuestas recibidas e hitos por aprobar. Funciona en Chrome, Edge, Firefox y Safari (en iPhone, agregando VOLTI a la pantalla de inicio).
- **Envío diario automático.** Un cron de Vercel llama a `/api/tareas/recordatorios` todos los días a las 8:00 a. m. (hora de Colombia), protegido con `CRON_SECRET`. Cada aviso se manda una sola vez y los dispositivos que ya no existen se quitan solos. «Enviarme un aviso ahora» lo prueba al instante.

---

## Arquitectura

<p align="center"><img src="docs/img/arquitectura-3d.svg" alt="Arquitectura de VOLTI en 3D: web, API, dominio y datos, con WhatsApp, IA, Belo y el aliado regulado" width="100%" /></p>

VOLTI es un **monorepo** con npm workspaces (`backend` y `frontend`) que se despliega en Vercel como **una sola URL**: la web estática y la API como función.

| Capa | Tecnología | Qué hace |
|---|---|---|
| **Web** | React 18, TypeScript, React Router 6, Vite 4, CSS propio | 15 vistas responsivas (celular, tablet y computador). Diagramas interactivos en SVG: globo, red de turnos, red de nodos y red de candidatos. |
| **API** | Node.js, Express 4 en una función de Vercel (`api/index.ts`) | Más de 60 rutas REST, validación de cada entrada con **zod**, sesión por encabezado, páginas de invitación con vista previa para WhatsApp y webhook de Meta. |
| **Dominio y servicios** | TypeScript puro | Reglas sin dependencias externas: cálculo del pozo y la reserva, cascada de atraso, puntaje de la líder, sorteo de turnos, estados de nodos e hitos, reparto de Project Pool, verificador y motor de recomendaciones. |
| **Datos** | PostgreSQL en **Neon** (producción) · archivo JSON (local) | Repositorio genérico sobre un almacén con dos motores intercambiables. En PostgreSQL cada registro es una fila `jsonb`, con vistas SQL por colección y una versión global para sincronizar instancias. |
| **Pruebas** | Vitest, Supertest y pg-mem | 52 pruebas: reglas, cascada, puntaje, verificador, Project Pool, API, PostgreSQL, WhatsApp y recordatorios. |

En el diagrama, **Belo** y el **aliado regulado** aparecen como las integraciones que tendría la propuesta en producción; en este repositorio no están integrados.

<details>
<summary>Ver el diagrama de componentes como texto (Mermaid)</summary>

```mermaid
flowchart LR
    U(["📱 Persona en su celular"]) -->|HTTPS| W["Web · React + Vite<br>(Vercel, CDN)"]
    W -->|"/api · JSON"| A["API · Express<br>(función de Vercel)"]
    A --> V{{"Validación zod<br/>+ sesión"}}
    V --> S["Servicios<br/>grupos · cajitas · nodos · pools · seguridad"]
    S --> D["Dominio<br/>reglas puras"]
    S --> R[("Almacén<br/>PostgreSQL Neon · JSON")]
    S -->|"plantilla aprobada"| WA["WhatsApp Business<br/>Cloud API de Meta"]
    WA -->|"webhook firmado<br/>X-Hub-Signature-256"| A
    S -->|"opcional"| IA["IA · Claude<br/>verificador"]
    S -.->|"propuesta, no integrado"| B["Belo: KYC, cuentas USD,<br/>alcancías, intercambio"]
    S -.->|"propuesta, no integrado"| AL["Aliado regulado:<br/>custodia y pagos"]
```

</details>

**Decisiones de diseño**

- **Las reglas del negocio viven aparte** (`backend/src/domain`): son funciones puras, fáciles de probar y de auditar. El frontend reutiliza las mismas reglas para mostrar los cálculos (por ejemplo, la composición del pozo o el puntaje de la líder).
- **El almacén guarda solo lo que cambió**: en cada pedido la API sincroniza con PostgreSQL y, al responder, guarda únicamente los registros modificados (comparando huellas JSON).
- **VOLTI no custodia plata**: en la propuesta, la custodia y los pagos serían del aliado regulado; VOLTI organiza, reserva y ordena los pagos.
- **Seguro por defecto**: webhook de Meta con firma obligatoria, tope diario de invitaciones (10 por persona), lista de números permitidos para pruebas, restaurar datos solo con clave de administración y cabeceras de seguridad en Vercel.

---

## Flujos principales

### 1. Cajita social con líder

<p align="center"><img src="docs/img/cajita-social-3d.svg" alt="Cajita social en 3D: 8 personas, el pozo del mes y la reserva solidaria" width="100%" /></p>

Ejemplo del prototipo: **«Freelancers del Sur»**, 8 personas en 6 países, cuota de **US$ 50** más **10 %** de reserva. Cada mes el pozo es de **US$ 400** y una persona lo recibe completo; la líder recibe al final.

<p align="center"><img src="docs/img/flujo-cajita-social.svg" alt="Secuencia animada de la cajita social: armar, invitar, sortear turnos, pagar cuotas y entregar el pozo" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
sequenceDiagram
    autonumber
    actor L as Carmen (líder)
    participant V as VOLTI
    actor M as Integrantes
    participant R as Reserva solidaria
    L->>V: Arma la cajita: nombre, meta, cuota, personas, reserva
    V-->>L: Link de invitación con reglas y su puntaje
    L->>M: Comparte el link por WhatsApp
    M->>V: Se unen (verificación de identidad)
    V->>V: Grupo completo → sortea los turnos (líder al final)
    loop Cada mes
        V->>M: Recordatorio 3 días antes
        M->>V: Paga cuota + reserva, confirmada con huella
        V->>R: 10 % de cada cuota a la reserva
        V->>M: Entrega el pozo completo a quien tiene el turno
    end
    V->>M: Al cerrar, devuelve la reserva si nadie falló
```

</details>

**Si alguien no paga: la cascada de 6 pasos**

<p align="center"><img src="docs/img/flujo-cascada-atraso.svg" alt="Cascada animada de 6 pasos cuando alguien no paga" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
flowchart LR
    A["1 · Recordatorio<br/>3 días antes y el día"] --> B["2 · 3 días de gracia<br/>la líder puede escribirle"]
    B --> C["3 · Cubre la reserva<br/>quien recibe cobra completo"]
    C -->|"si no alcanza"| D["4 · Se reparte en el grupo<br/>en partes iguales"]
    C --> E["5 · Se descuenta de su turno<br/>y vuelve a la reserva"]
    D --> E
    E --> F["6 · Baja su reputación<br/>2 atrasos = 3 meses sin cajitas"]
    style C fill:#a16207,color:#fff,stroke:#ffcf80
```

</details>

**Puntaje de la líder (0 a 100)**: cajitas cerradas sin mora (hasta 50) + puntualidad de sus cuotas (hasta 30) + antigüedad como líder (hasta 10) + sin reclamos (hasta 10; máximo 5 si cerró menos de 10 cajitas). En los datos de demostración, Carmen tiene **94 = 50 + 29 + 10 + 5**.

### 2. Primera vez, sin banco (invitación por WhatsApp)

<p align="center"><img src="docs/img/flujo-alta-sin-banco.svg" alt="Secuencia animada del alta sin banco por WhatsApp" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
sequenceDiagram
    autonumber
    actor Lu as Lucía
    participant WA as WhatsApp
    actor Ro as Rosa (sin banco)
    participant V as VOLTI
    Lu->>WA: Envía el link de la cajita familiar
    WA->>Ro: Mensaje con vista previa: cuota, personas, «sin banco»
    Ro->>V: Abre el link (sin instalar nada)
    V-->>Ro: Invitación: reglas, cuota en soles, quiénes están
    Ro->>V: Onboarding con DNI, selfie y huella (simulado)
    Lu->>Ro: Le envía US$ 60 para su primera cuota (simulado)
    Ro->>V: Paga su primera cuota y la confirma con su huella
    V-->>Ro: ¡Listo! Ya es parte de la cajita, en un par de minutos
```

</details>

### 3. Cajita con intención: del ingreso al pago liberado

<p align="center"><img src="docs/img/flujo-dinero-3d.svg" alt="Flujo del dinero en 3D: cobro, cajita, nodos, vínculo, pago reservado y liberación" width="100%" /></p>

1. Recibir un ingreso en la billetera (representado en el prototipo).
2. Decidir qué parte destinar a un propósito.
3. Crear la cajita con intención: meta, horizonte y un aporte que la persona define (o partir de una plantilla en blanco).
4. Dividir el propósito en nodos con monto, responsable, plazo y condición.
5. Conectar colaboradores mediante matching simulado o invitaciones externas por WhatsApp.
6. Representar aportes, el pago reservado y el avance hacia el fondeo.
7. Revisar el entregable y simular el check y la liberación del pago.

**Caso de uso:** Ana, migrante en España, quiere lanzar una app de entregas en Colombia. Cobra **US$ 1.200**, crea **«Mi app de entregas»** (meta de US$ 3.000 en 9 meses) y la divide en nodos: marca, legal, diseño UX, desarrollo y capital de trabajo. Para el desarrollo explora perfiles compatibles o invita a un freelancer por WhatsApp.

<p align="center"><img src="docs/img/flujo-cajita-intencion.svg" alt="Secuencia animada de la cajita con intención, del cobro al pago liberado" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
sequenceDiagram
    autonumber
    actor A as Ana (dueña)
    participant V as VOLTI
    participant IA as Recomendaciones
    actor S as Sebas (freelancer)
    A->>V: Dirige parte del cobro a su cajita
    A->>V: Crea el nodo «Desarrollo de la app» · US$ 1.200 · condición
    V->>IA: ¿Quién puede hacerlo?
    IA-->>A: Daniela 94/100 (habilidad, red, reputación, tarifa, disponibilidad)
    A->>S: Prefiere invitar a Sebas por WhatsApp con un mensaje personalizado
    S->>V: Abre el link, crea su cuenta y acepta
    A->>V: Reserva los US$ 1.200 en la cajita (simulado)
    V-->>S: «Por recibir»: el pago aparece reservado antes de empezar
    S->>V: Completa la lista de verificación y entrega
    A->>V: Aprueba el check
    V-->>S: Liberación del pago (simulada) · comisión 1,5 % a cargo de Ana
```

</details>

**Estados de un nodo**

<p align="center"><img src="docs/img/flujo-estados-nodo.svg" alt="Recorrido animado por los estados de un nodo" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
stateDiagram-v2
    direction LR
    [*] --> por_vincular: nodo de servicio o compra
    [*] --> pendiente: nodo de ahorro o hito
    por_vincular --> propuesta_enviada: propuesta a alguien registrado
    por_vincular --> invitacion_enviada: invitación por WhatsApp
    propuesta_enviada --> vinculado: acepta
    invitacion_enviada --> vinculado: crea su cuenta y acepta
    vinculado --> fondeado: la dueña reserva el monto
    fondeado --> entregado: quien recibe marca el entregable
    entregado --> liberado: check aprobado → se libera el pago
    pendiente --> cumplido: ahorro reservado o hito hecho
    por_vincular --> cancelado
    liberado --> [*]
    cumplido --> [*]
```

</details>

**Cómo recomienda la «IA de Belo»**: es un motor de puntaje explicable y simulado, de 0 a 100, que suma habilidad para el nodo (40), cercanía en la red de contactos (25), reputación (20), tarifa frente al presupuesto (10) y disponibilidad (5). Cada recomendación muestra sus razones; la decisión es de la persona.

### 4. Seguridad y verificador de estafas

<p align="center"><img src="docs/img/flujo-verificador.svg" alt="Recorrido animado del verificador de estafas" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
flowchart TD
    M["Mensaje o invitación recibida"] --> V["Verificador de VOLTI"]
    V --> R["Reglas de detección<br/>pago por fuera · urgencia · captura en vez de pago<br/>promesa de ganancia · cobro por entrar · pirámide<br/>datos sensibles · «la app falla» · link externo"]
    V -.->|"con ANTHROPIC_API_KEY"| C["IA · Claude<br/>salida estructurada"]
    R --> S{"Riesgo"}
    C --> S
    S -->|alto| X["🔴 No pagues · señales citadas del mensaje<br/>+ qué hacer y a quién avisar"]
    S -->|medio| Y["🟡 Verifica antes de seguir"]
    S -->|bajo| Z["🟢 Parece una invitación real"]
```

</details>

El **centro de seguridad** combina capas: un nivel de protección de 60 a 95 (llave de acceso +10, huella +10, cuarentena de destinatarios nuevos +8, palabra antiphishing +7), tope de US$ 200 en 24 h para destinatarios nuevos, límite por operación, modo viaje, dispositivos de confianza y alertas con «qué hacer y a quién avisar». El mensaje verificado no se guarda.

### 5. Project Pool: empresa y freelancers (flujo conceptual)

<p align="center"><img src="docs/img/flujo-project-pool.svg" alt="Secuencia animada de Project Pool" width="100%" /></p>

<details>
<summary>Ver como texto (Mermaid)</summary>

```mermaid
sequenceDiagram
    autonumber
    actor L as Líder del equipo
    participant V as VOLTI
    actor C as Empresa cliente
    participant AL as Aliado regulado
    actor E as Integrantes
    L->>V: Crea el pool: hitos, fechas y reparto (45 % · 35 % · 20 %)
    E->>V: Cada uno acepta su parte
    C->>AL: Fondea el hito antes de que el equipo trabaje
    L->>V: Marca el hito como entregado
    alt el cliente aprueba
        C->>V: Aprueba el entregable
    else no responde en 5 días hábiles
        V->>V: Se aprueba solo
    end
    V->>AL: Orden de pago con el reparto
    AL-->>E: Cada integrante cobra su parte por Bre-B
    Note over V,AL: Propuesta: Belo cobraría 1,5 % al cliente y nunca recibiría la plata
```

</details>

Estados de un hito: `por_fondear → fondeado → entregado → aprobado → pagado`, con `en_disputa` para congelar solo ese hito.

---

## Vistas del prototipo

| # | Vista | Ruta |
|---|---|---|
| 1 | **Inicio:** globo interactivo con la cajita, saldo, moneda local, próxima cuota y actividad | `/` |
| 2 | **Mi cajita:** red de turnos interactiva alrededor del pozo, lista y próxima cuota con huella | `/mi-cajita` |
| 3 | **Garantía solidaria:** reserva, cascada recorrible, caso de Pedro y «Simular un atraso» con el resultado resaltado | `/garantia` |
| 4 | **Líder:** puntaje de 0 a 100, cajitas cerradas y creación de una cajita | `/lider` |
| 5 | **Familia** (hoja de ruta): cuota cubierta desde el exterior | `/familia` |
| 6 | **Seguridad:** capas, protecciones, alertas, dispositivos y verificador de estafas | `/seguridad` |
| 7 | **Conexión con Belo:** checklist de cumplimiento y funcionamiento por país | `/conexion` |
| 8 | **Primera vez, sin banco:** alta de Rosa desde un enlace y primera cuota | `/unirse-cajita/QUISPE5` |
| 9 | **Cómo llega por chat:** invitación familiar y resumen del grupo | `/chat` |
| 10 | **Te llegó plata:** dirigir el ingreso con una sugerencia de IA | `/ingreso` |
| 11 | **Crear cajita con intención:** plan libre (aporte, frecuencia y plazo), plantilla o en blanco | `/cajitas/nueva` |
| 12 | **Red de nodos:** mapa de entregas | `/cajitas/:id` |
| 13 | **Vincular al nodo:** recomendaciones o WhatsApp | `/nodos/:id/vincular` |
| 14 | **Invitación personalizada** y lo que recibe la persona invitada | `/unirse/:codigo` |
| 15 | **Check cumplido** y liberación simulada del pago | `/nodos/:id` |
| — | **Project Pool:** proyectos, reparto, hitos y flujo conceptual del dinero | `/proyectos` |
| — | **Datos:** las 17 colecciones con paginación | `/datos` |
| — | **Avisos:** campana con recordatorios y activación de notificaciones push | Campana, arriba (celular) o en la barra lateral (computador) |
| — | **Guía de primera vez:** 4 pasos sobre la pantalla real, y «Qué ves aquí» en cada módulo | `/?guia=1`, «Ver la guía de la app» o el botón «?» junto a cada título |

La interfaz se adapta a celular, tablet y computador.

## Recorridos sugeridos

El perfil de demostración se cambia desde el avatar (arriba a la derecha) o con `?perfil=` en la URL; viaja en el encabezado `x-usuario-id`. En una aplicación real, la identidad tendría que venir de un mecanismo de autenticación adecuado.

- **Cajita social:** Lucía Quispe → sigue la guía de 4 pasos → Inicio (toca a Pedro en el globo) → Mi cajita → Garantía («Simular un atraso») → campana: «Activar avisos» y «Enviarme un aviso ahora» → Líder (crea una cajita) → Seguridad (verifica «Falso líder») → Familia → abre el enlace de Rosa.
- **Cajita con intención:** Ana Rodríguez (`?perfil=usr_001`) → Te llegó plata → Dirigir mi ingreso → crea una cajita en blanco → nodo «Desarrollo de la app» → «¿Quién recibe este pago?».
- **Project Pool:** Tostadora Andina S.A.S. (`?perfil=usr_212`) → Proyectos → «App de pedidos para Tostadora Andina» → aprueba el hito 2.

## Ejecutar localmente

### Requisitos

- Node.js 16.14 o superior y menor que 23, según `package.json` (recomendado 20).
- npm 8 o superior.

### Instalación y desarrollo

```bash
git clone https://github.com/lnieto044/Volti.git
cd Volti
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
| `npm test` | Ejecuta 52 pruebas del backend: reglas, cascada, puntaje, verificador, Project Pool, API, PostgreSQL, WhatsApp y recordatorios |
| `npm run typecheck` | Revisa tipos de backend y frontend |
| `npm run build` | Compila backend y frontend |
| `npm start` | Arranca el backend compilado en modo producción; sirve la aplicación desde una sola URL en el puerto 4000 |

## Integraciones y despliegue

El prototipo está publicado en **Vercel** con **Neon (PostgreSQL)**: <https://volti-ruby.vercel.app>.

- **Base de datos:** JSON en local; PostgreSQL (Neon / Vercel Postgres) mediante `DATABASE_URL`. La API crea las tablas y carga datos iniciales en la primera visita. Consulta el [esquema SQL](docs/esquema.sql).
- **WhatsApp:** se puede generar un enlace sin configuración adicional o usar la API de Meta con una plantilla aprobada. Consulta [WhatsApp con Meta](docs/WHATSAPP_META.md). El envío por la API requiere plantilla aprobada y consentimiento de la persona destinataria.
- **Verificador con IA:** siempre aplica reglas de detección; con `ANTHROPIC_API_KEY` también usa Claude con salida estructurada. Esta integración requiere Node 20, como el entorno de Vercel.
- **Recordatorios por notificación:** Web Push estándar con claves VAPID (librería `web-push`) y un service worker (`frontend/public/sw.js`). Sin claves, los avisos se ven igual en la campana. El envío diario es un cron de Vercel (`vercel.json`); en local, el servidor revisa cada hora.
- **Vercel y PostgreSQL:** sigue la guía de [despliegue](docs/DESPLIEGUE.md) para importar el repositorio, conectar Neon desde Storage y volver a publicar.

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | PostgreSQL (la crea Neon al conectarlo en Vercel). Sin ella, usa el archivo JSON. |
| `VOLTI_CLAVE_ADMIN` | Protege la restauración de los datos de demostración. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Envío por la API de Meta. Sin ellas, la invitación se abre en WhatsApp por enlace. |
| `ANTHROPIC_API_KEY` | Suma Claude al verificador (las reglas funcionan siempre). |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notificaciones push. Se generan con `npx web-push generate-vapid-keys`; `VAPID_SUBJECT` es la URL pública o un `mailto:`. |
| `CRON_SECRET` | Protege el envío diario de recordatorios (Vercel lo manda en el encabezado `Authorization`). |

Ningún secreto va en el código: todos se configuran en las variables de entorno de Vercel o en `backend/.env`, que git ignora. Estas integraciones no cambian el alcance de demostración de las operaciones financieras: configurar una base de datos o un proveedor de IA no habilita custodia, pagos ni una integración con Belo.

## Datos de demostración

La base se genera con la semilla fija `2026`: **4.059 registros en 17 colecciones**, todas con más de 50. Son datos sintéticos; las personas, teléfonos y montos no corresponden a personas reales.

| Colección | Registros | Colección | Registros |
|---|---:|---|---:|
| usuarios | 84 | grupos (cajitas sociales) | 52 |
| contactos | 426 | miembros | 430 |
| cajitas (con intención) | 52 | cuotas | 962 |
| nodos | 202 | entregas (pozos) | 102 |
| propuestas | 101 | alertas | 73 |
| invitaciones | 60 | dispositivos | 121 |
| movimientos | 976 | verificaciones | 66 |
| pools | 53 | integrantes | 147 |
| hitos | 152 | | |

## Estructura del repositorio

```text
api/index.ts            función de Vercel (la misma API de Express)
backend/
  src/domain/           reglas puras: cajita social (pozo, reserva, cascada, puntaje, turnos),
                        nodos, verificador, Project Pool y plantillas
  src/servicios/        grupos, cajitas, nodos, vínculos (IA y WhatsApp), seguridad, pools, consultas, IA,
                        recordatorios (campana, notificaciones push y envío diario)
  src/repositorios/     almacén en memoria con archivo JSON o PostgreSQL, y repositorio genérico
  src/api/              rutas Express, validación con zod, sesión y páginas de invitación
  src/data/             generador de datos con semilla fija
  tests/                pruebas con vitest, supertest y pg-mem
frontend/src/
  paginas/              las vistas
  componentes/          globo, red de turnos, red de nodos, red de candidatos, verificador, recorrido,
                        campana de avisos, guía de primera vez y ayuda «Qué ves aquí»
frontend/public/sw.js   service worker que muestra las notificaciones push
frontend/public/video/  pitch en video
docs/                   despliegue, WhatsApp con Meta, esquema SQL e imágenes de este README
vercel.json             reescrituras, cron diario de recordatorios, encabezados de seguridad y caché
```

## Seguridad, alcance y límites

- No uses datos personales, credenciales ni datos bancarios reales en la demostración.
- Los saldos, aportes, cotizaciones, turnos, recomendaciones, verificaciones, onboarding y liberaciones pueden ser simulados. No deben interpretarse como transacciones o garantías reales.
- La custodia, la verificación de identidad, el saldo Belo y las cotizaciones son referencias visuales; no equivalen a KYC ni a servicios de Belo.
- La recomendación atribuida a la IA de Belo es un motor de puntaje explicable simulado: habilidad 40, red 25, reputación 20, tarifa 10 y disponibilidad 5. No representa usuarios reales ni una integración con una IA de Belo.
- Project Pool y el uso de un aliado regulado son una propuesta de flujo, no una integración o servicio financiero disponible en este repositorio.
- Las notificaciones push son reales, pero la sesión es simulada: quien active los avisos con un perfil de demostración recibe los recordatorios de ese perfil. Cada aviso lleva solo su título, el detalle y la pantalla que abre.
- La cajita familiar con regalo de cuota es una hoja de ruta: adelantar turnos a cambio de devolución sería un préstamo y requeriría licencia.
- Para llevar la propuesta a producción haría falta evaluar requisitos regulatorios, privacidad, seguridad, operación e integraciones autorizadas.

## Hackathon

Proyecto desarrollado para el reto **«Plata sin fronteras» de Belo**, en el contexto del hackathon **30X Makers**.

### Entregables del reto

| Entregable | Estado | Dónde verlo |
|---|:---:|---|
| Repositorio público con todo el código fuente | ✅ | Este repositorio |
| README que explica la aplicación, sus flujos y su arquitectura | ✅ | [Qué propone](#qué-propone-volti) · [Arquitectura](#arquitectura) · [Flujos](#flujos-principales) |
| Solución hecha con código, no con herramientas no-code | ✅ | TypeScript de punta a punta, 52 pruebas automáticas |
| Prototipo funcionando y publicado | ✅ | [volti-ruby.vercel.app](https://volti-ruby.vercel.app) |
| Pitch en video de 3 minutos, con subtítulos | ✅ | [Pitch en 3 minutos](#pitch-en-3-minutos) · [ver el video](https://volti-ruby.vercel.app/video/VOLTI-pitch.mp4) |
| Video de demo, infografía de uso de las cajitas con intención y pitch | ✅ | [Carpeta en Google Drive](https://drive.google.com/drive/folders/12fuvTIsto3n2wrz6eAykSJkLMcS3uyE7?usp=drive_link) |
| Una solución que ya existe y en qué se diferencia VOLTI | ✅ | [En qué nos diferenciamos](https://volti-ruby.vercel.app/comparacion): comparación con [TandaPlus](https://tandaplus.com/tandas-en-colombia/) |
| Qué haremos en los próximos 30 días, en 3 pasos | ✅ | [Próximos 30 días](https://volti-ruby.vercel.app/proximos-30-dias) |

## Equipo

Somos cuatro personas y trabajamos en los **cuatro roles que define el documento del reto**; todo el equipo participó en cada uno, incluido el desarrollo de la plataforma.

| Rol | Responsabilidades |
|---|---|
| **Producto y pitch** | Narrativa, guion de 3 minutos, ensayo y respuestas a preguntas del jurado |
| **Frontend y UX** | Vistas de la plataforma, pruebas en celular y demo en vivo |
| **Datos, IA y seguridad** | Verificador de estafas, casos de prueba, datos de demostración y checklist de cumplimiento |
| **Investigación y documentación** | Fuentes en APA, documento del proyecto, repositorio público y publicaciones de Construye en Público |


<table>
<tr>
<td align="center" valign="top" width="25%">
<img src="docs/img/equipo/jhader.svg" width="150" alt="Jhader Alvino Garcia" /><br/>
<b>Jhader Alvino Garcia</b><br/>
<sub>Desarrollo full stack</sub><br/><br/>
<sub>Producto y pitch · Frontend y UX · Datos, IA y seguridad · Investigación y documentación</sub>
</td>
<td align="center" valign="top" width="25%">
<img src="docs/img/equipo/lizbeth-grisales-castro.jpg" width="150" alt="Lizbeth Grisales Castro" /><br/>
<b>Lizbeth Grisales Castro</b><br/>
<sub>Desarrolladora Full Stack · Data &amp; AI</sub><br/><br/>
<sub>React · JavaScript · TypeScript · Node.js · Python · SQL · Firebase · APIs REST · análisis e integración de datos · dashboards · automatización con n8n y Make · inteligencia artificial · documentación técnica</sub>
</td>
<td align="center" valign="top" width="25%">
<img src="docs/img/equipo/luis-guillermo-nieto.jpg" width="150" alt="Luis Guillermo Nieto" /><br/>
<b>Luis Guillermo Nieto</b><br/>
<sub>Ingeniero de Sistemas · Full Stack</sub><br/><br/>
<sub>Node.js · Next.js · React · TypeScript · APIs REST · IA y seguridad · fintech · inclusión financiera · IA aplicada · ciberseguridad y pagos en LATAM</sub>
</td>
<td align="center" valign="top" width="25%">
<img src="docs/img/equipo/paula-katerin-barrera-ravelo.jpg" width="150" alt="Paula Katerin Barrera Ravelo" /><br/>
<b>Paula Katerin Barrera Ravelo</b><br/>
<sub>Desarrollo full stack</sub><br/><br/>
<sub>Producto y pitch · Frontend y UX · Datos, IA y seguridad · Investigación y documentación</sub>
</td>
</tr>
</table>

<div align="center"><br/><b>VOLTI — Ahorra con propósito, construye sin fronteras.</b></div>
