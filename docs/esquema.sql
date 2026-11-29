-- Base de datos de VOLTI en PostgreSQL (Neon / Vercel Postgres).
-- La API crea estas tablas sola la primera vez y carga los datos iniciales; este archivo es de referencia
-- y sirve para crear las vistas de lectura a mano si hiciera falta.
--
-- Cada registro de cada colección es una fila (coleccion, id, datos jsonb). Así el modelo de dominio
-- puede crecer sin migraciones, y las vistas de abajo lo muestran como tablas normales.

create table if not exists volti_registros (
  clave text primary key,              -- "coleccion:id"
  coleccion text not null,
  id text not null,
  datos jsonb not null,
  actualizado_en timestamptz not null default now()
);
create index if not exists volti_registros_coleccion on volti_registros (coleccion);

create table if not exists volti_meta (clave text primary key, valor jsonb not null);
create table if not exists volti_version (id integer primary key, version bigint not null);

-- ---------- Vistas de lectura ----------

create or replace view usuarios as
select id, datos->>'nombre' as nombre, datos->>'belotag' as belotag, datos->>'pais' as pais, datos->>'ciudad' as ciudad,
       datos->>'rol' as rol, (datos->>'verificado')::boolean as verificado, (datos->>'saldoUsd')::numeric as saldo_usd,
       datos->>'invitadoPor' as invitado_por
from volti_registros where coleccion = 'usuarios';

create or replace view cajitas as
select id, datos->>'duenoId' as dueno_id, datos->>'titulo' as titulo, datos->>'categoria' as categoria,
       (datos->>'metaUsd')::numeric as meta_usd, (datos->>'depositadoUsd')::numeric as depositado_usd, datos->>'estado' as estado
from volti_registros where coleccion = 'cajitas';

create or replace view nodos as
select id, datos->>'cajitaId' as cajita_id, datos->>'titulo' as titulo, datos->>'tipo' as tipo,
       (datos->>'montoUsd')::numeric as monto_usd, datos->>'estado' as estado, datos->>'beneficiarioId' as beneficiario_id
from volti_registros where coleccion = 'nodos';

create or replace view grupos as
select id, datos->>'nombre' as nombre, datos->>'tipo' as tipo, datos->>'liderId' as lider_id,
       (datos->>'cuotaUsd')::numeric as cuota_usd, (datos->>'reservaPct')::numeric as reserva_pct,
       (datos->>'personas')::int as personas, datos->>'estado' as estado, (datos->>'turnoActual')::int as turno_actual
from volti_registros where coleccion = 'grupos';

create or replace view cuotas as
select id, datos->>'grupoId' as grupo_id, datos->>'usuarioId' as usuario_id, (datos->>'periodo')::int as periodo,
       (datos->>'montoUsd')::numeric as monto_usd, (datos->>'reservaUsd')::numeric as reserva_usd,
       datos->>'estado' as estado, datos->>'moneda' as moneda
from volti_registros where coleccion = 'cuotas';

create or replace view pools as
select id, datos->>'nombre' as nombre, datos->>'clienteId' as cliente_id, datos->>'liderId' as lider_id,
       (datos->>'presupuestoCop')::bigint as presupuesto_cop, datos->>'estado' as estado
from volti_registros where coleccion = 'pools';

create or replace view hitos as
select id, datos->>'poolId' as pool_id, (datos->>'numero')::int as numero, datos->>'titulo' as titulo,
       (datos->>'montoCop')::bigint as monto_cop, datos->>'estado' as estado, (datos->>'comisionCop')::bigint as comision_cop
from volti_registros where coleccion = 'hitos';

create or replace view movimientos as
select id, datos->>'usuarioId' as usuario_id, datos->>'tipo' as tipo, (datos->>'montoUsd')::numeric as monto_usd,
       (datos->>'fecha')::timestamptz as fecha, datos->>'descripcion' as descripcion
from volti_registros where coleccion = 'movimientos';

-- Conteo por colección (todas tienen más de 50 registros)
create or replace view resumen_colecciones as
select coleccion, count(*) as registros from volti_registros group by coleccion order by coleccion;
