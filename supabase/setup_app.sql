-- ============================================================================
--  SGDA · Sistema de Gestión de Distribución de Agua
--  Script de configuración de la base de datos para la aplicación web
--
--  Cómo usarlo:
--    Supabase → SQL Editor → New query → pega este archivo completo → Run.
--    Después ejecuta supabase/endpoints.sql (los endpoints que usa la app).
--    Ambos son idempotentes: se pueden ejecutar varias veces sin duplicar nada.
--
--  Secciones:
--    1. Extensiones
--    2. Sincronización de secuencias SERIAL       (obligatorio para insertar)
--    3. Seguridad de las tablas (RLS, sin acceso directo desde la API)
--    4. Triggers que mantienen deposito.cantidad_actual
--    5. Vistas para el dashboard y los reportes
--    6. Función interna para verificar contraseñas
--    7. (Opcional) Contraseña de demostración
--
--  Convenciones de catálogo usadas (coinciden con el script de inserción):
--    estado_incidente: 1 Pendiente · 2 En atención · 3 Resuelto · 4 Cancelado
--    prioridad:        4 Crítica
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. EXTENSIONES
--    pgcrypto permite verificar y generar hashes bcrypt dentro de PostgreSQL.
--    En Supabase las extensiones viven en el esquema "extensions".
-- ----------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;


-- ----------------------------------------------------------------------------
-- 2. SECUENCIAS
--    Los datos iniciales se insertaron con IDs explícitos (1, 2, 3...), así que
--    las secuencias SERIAL siguen en 1. Sin este paso, el primer INSERT desde la
--    app fallaría con "duplicate key value violates unique constraint".
-- ----------------------------------------------------------------------------
do $$
declare
  r     record;
  v_max bigint;
begin
  for r in
    select * from (values
      ('rol', 'id_rol'),
      ('tipo_incidente', 'id_tipo_incidente'),
      ('prioridad', 'id_prioridad'),
      ('estado_incidente', 'id_estado'),
      ('medio_transporte', 'id_medio_transporte'),
      ('fuente', 'id_fuente'),
      ('deposito', 'id_deposito'),
      ('usuario', 'id_usuario'),
      ('sector', 'id_sector'),
      ('localidad', 'id_localidad'),
      ('horario_suministro', 'id_horario'),
      ('ingreso_agua', 'id_ingreso'),
      ('traslado_interno', 'id_traslado'),
      ('distribucion', 'id_distribucion'),
      ('incidente', 'id_incidente')
    ) as t(tabla, columna)
  loop
    execute format('select coalesce(max(%I), 0) from public.%I', r.columna, r.tabla) into v_max;
    -- is_called = false  →  el próximo nextval() devuelve exactamente max + 1
    perform setval(pg_get_serial_sequence('public.' || r.tabla, r.columna), v_max + 1, false);
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- 3. SEGURIDAD DE LAS TABLAS
--    La app NO lee ni escribe las tablas directamente: todo pasa por los
--    endpoints (funciones SQL) de supabase/endpoints.sql.
--
--    Por eso el rol de la API (anon, la clave "publishable") no tiene ningún
--    permiso sobre tablas ni secuencias, y RLS queda activo sin políticas.
--    Los endpoints son SECURITY DEFINER: se ejecutan con los permisos de su
--    dueño, que sí puede acceder a las tablas.
-- ----------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'rol', 'tipo_incidente', 'prioridad', 'estado_incidente', 'medio_transporte',
    'fuente', 'deposito', 'usuario', 'sector', 'localidad', 'horario_suministro',
    'ingreso_agua', 'traslado_interno', 'distribucion', 'incidente'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    -- Política abierta de la versión anterior del script
    execute format('drop policy if exists app_acceso_total on public.%I', t);
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- 4. TRIGGERS DE INVENTARIO
--    Cada movimiento actualiza automáticamente deposito.cantidad_actual:
--      ingreso_agua      →  + volumen en el depósito
--      traslado_interno  →  − cantidad en origen, + cantidad en destino
--      distribucion      →  − volumen en el depósito
--    También al EDITAR o ELIMINAR un movimiento (se revierte el efecto anterior).
--    Si un movimiento deja un depósito con stock negativo o por encima de su
--    capacidad, la operación completa se cancela con un mensaje claro.
-- ----------------------------------------------------------------------------
create or replace function public.fn_aplicar_movimientos(p_depositos int[], p_deltas numeric[])
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  r       record;
  v_dep   public.deposito%rowtype;
  v_nuevo numeric;
begin
  -- Se agrupan los cambios por depósito para aplicar solo el efecto neto
  -- (por ejemplo, al editar el volumen de un ingreso del mismo depósito).
  for r in
    select m.id_deposito, sum(m.delta) as delta
      from unnest(p_depositos, p_deltas) as m(id_deposito, delta)
     where m.id_deposito is not null
     group by m.id_deposito
    having sum(m.delta) <> 0
     order by m.id_deposito          -- orden fijo: evita interbloqueos
  loop
    select * into v_dep from public.deposito where id_deposito = r.id_deposito for update;

    if not found then
      raise exception 'El depósito con id % no existe.', r.id_deposito;
    end if;

    v_nuevo := v_dep.cantidad_actual + r.delta;

    if v_nuevo < 0 then
      raise exception 'Stock insuficiente en "%": hay % m³ disponibles y la operación requiere % m³.',
        v_dep.nombre, v_dep.cantidad_actual, abs(r.delta)
        using hint = 'STOCK_INSUFICIENTE';
    end if;

    if v_nuevo > v_dep.capacidad_maxima then
      raise exception 'Capacidad excedida en "%": solo quedan % m³ libres y la operación agrega % m³.',
        v_dep.nombre, v_dep.capacidad_maxima - v_dep.cantidad_actual, r.delta
        using hint = 'CAPACIDAD_EXCEDIDA';
    end if;

    update public.deposito set cantidad_actual = v_nuevo where id_deposito = r.id_deposito;
  end loop;
end
$fn$;

-- Ingreso de agua
create or replace function public.trg_ingreso_agua_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if tg_op = 'INSERT' then
    perform public.fn_aplicar_movimientos(array[new.id_deposito], array[new.volumen]);
  elsif tg_op = 'UPDATE' then
    perform public.fn_aplicar_movimientos(
      array[old.id_deposito, new.id_deposito],
      array[-old.volumen,    new.volumen]);
  else
    perform public.fn_aplicar_movimientos(array[old.id_deposito], array[-old.volumen]);
  end if;
  return null;
end
$fn$;

drop trigger if exists tg_ingreso_agua_stock on public.ingreso_agua;
create trigger tg_ingreso_agua_stock
  after insert or update of id_deposito, volumen or delete on public.ingreso_agua
  for each row execute function public.trg_ingreso_agua_stock();

-- Traslado interno
create or replace function public.trg_traslado_interno_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if tg_op = 'INSERT' then
    perform public.fn_aplicar_movimientos(
      array[new.id_deposito_origen, new.id_deposito_destino],
      array[-new.cantidad,          new.cantidad]);
  elsif tg_op = 'UPDATE' then
    perform public.fn_aplicar_movimientos(
      array[old.id_deposito_origen, old.id_deposito_destino, new.id_deposito_origen, new.id_deposito_destino],
      array[old.cantidad,           -old.cantidad,           -new.cantidad,          new.cantidad]);
  else
    perform public.fn_aplicar_movimientos(
      array[old.id_deposito_origen, old.id_deposito_destino],
      array[old.cantidad,           -old.cantidad]);
  end if;
  return null;
end
$fn$;

drop trigger if exists tg_traslado_interno_stock on public.traslado_interno;
create trigger tg_traslado_interno_stock
  after insert or update of id_deposito_origen, id_deposito_destino, cantidad or delete on public.traslado_interno
  for each row execute function public.trg_traslado_interno_stock();

-- Distribución
create or replace function public.trg_distribucion_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if tg_op = 'INSERT' then
    perform public.fn_aplicar_movimientos(array[new.id_deposito], array[-new.volumen]);
  elsif tg_op = 'UPDATE' then
    perform public.fn_aplicar_movimientos(
      array[old.id_deposito, new.id_deposito],
      array[old.volumen,     -new.volumen]);
  else
    perform public.fn_aplicar_movimientos(array[old.id_deposito], array[old.volumen]);
  end if;
  return null;
end
$fn$;

drop trigger if exists tg_distribucion_stock on public.distribucion;
create trigger tg_distribucion_stock
  after insert or update of id_deposito, volumen or delete on public.distribucion
  for each row execute function public.trg_distribucion_stock();


-- ----------------------------------------------------------------------------
-- 5. VISTAS
--    security_invoker = on → la vista respeta los permisos de quien consulta.
--    Se consultan desde los endpoints (por ejemplo api_deposito_estado).
-- ----------------------------------------------------------------------------

-- Estado y balance acumulado de cada depósito
drop view if exists public.v_deposito_estado;
create view public.v_deposito_estado
with (security_invoker = on) as
select
  d.id_deposito,
  d.nombre,
  d.ubicacion,
  d.capacidad_maxima,
  d.cantidad_actual,
  d.activo,
  round(d.cantidad_actual * 100.0 / d.capacidad_maxima, 1)  as porcentaje,
  d.capacidad_maxima - d.cantidad_actual                     as espacio_libre,
  coalesce(ing.total, 0)::numeric(14,2)                      as total_ingresado,
  coalesce(ent.total, 0)::numeric(14,2)                      as total_traslado_entrada,
  coalesce(sal.total, 0)::numeric(14,2)                      as total_traslado_salida,
  coalesce(dis.total, 0)::numeric(14,2)                      as total_distribuido,
  coalesce(inc.abiertos, 0)::int                             as incidentes_abiertos,
  greatest(ing.ultimo, ent.ultimo, sal.ultimo, dis.ultimo)   as ultimo_movimiento
from public.deposito d
left join (select id_deposito, sum(volumen) as total, max(fecha_hora) as ultimo
             from public.ingreso_agua group by id_deposito) ing
       on ing.id_deposito = d.id_deposito
left join (select id_deposito_destino as id_deposito, sum(cantidad) as total, max(fecha_hora) as ultimo
             from public.traslado_interno group by id_deposito_destino) ent
       on ent.id_deposito = d.id_deposito
left join (select id_deposito_origen as id_deposito, sum(cantidad) as total, max(fecha_hora) as ultimo
             from public.traslado_interno group by id_deposito_origen) sal
       on sal.id_deposito = d.id_deposito
left join (select id_deposito, sum(volumen) as total, max(fecha + hora_fin) as ultimo
             from public.distribucion group by id_deposito) dis
       on dis.id_deposito = d.id_deposito
left join (select id_deposito, count(*) as abiertos
             from public.incidente where id_estado in (1, 2) group by id_deposito) inc
       on inc.id_deposito = d.id_deposito;

-- Totales diarios de agua que entra, sale y se mueve entre depósitos
drop view if exists public.v_movimiento_diario;
create view public.v_movimiento_diario
with (security_invoker = on) as
select
  m.fecha,
  sum(m.ingresado)::numeric(14,2)   as ingresado,
  sum(m.distribuido)::numeric(14,2) as distribuido,
  sum(m.trasladado)::numeric(14,2)  as trasladado
from (
  select fecha_hora::date as fecha, volumen as ingresado, 0::numeric as distribuido, 0::numeric as trasladado
    from public.ingreso_agua
  union all
  select fecha, 0, volumen, 0
    from public.distribucion
  union all
  select fecha_hora::date, 0, 0, cantidad
    from public.traslado_interno
) m
group by m.fecha;

-- Resumen por sector: responsable, cobertura, distribución e incidentes
drop view if exists public.v_resumen_sector;
create view public.v_resumen_sector
with (security_invoker = on) as
select
  s.id_sector,
  s.nombre,
  s.activo,
  s.id_responsable,
  nullif(trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')), '') as responsable,
  (select count(*) from public.localidad l where l.id_sector = s.id_sector)::int                    as localidades,
  (select count(*) from public.horario_suministro h where h.id_sector = s.id_sector and h.activo)::int as horarios_activos,
  coalesce(d.jornadas, 0)::int                as jornadas,
  coalesce(d.volumen, 0)::numeric(14,2)       as volumen_distribuido,
  coalesce(d.promedio, 0)::numeric(14,2)      as volumen_promedio,
  d.ultima_fecha,
  coalesce(i.abiertos, 0)::int                as incidentes_abiertos,
  coalesce(i.total, 0)::int                   as incidentes_total
from public.sector s
left join public.usuario u on u.id_usuario = s.id_responsable
left join (select id_sector, count(*) as jornadas, sum(volumen) as volumen, avg(volumen) as promedio, max(fecha) as ultima_fecha
             from public.distribucion group by id_sector) d
       on d.id_sector = s.id_sector
left join (select id_sector, count(*) as total, count(*) filter (where id_estado in (1, 2)) as abiertos
             from public.incidente where id_sector is not null group by id_sector) i
       on i.id_sector = s.id_sector;

-- Resumen por fuente de abastecimiento
drop view if exists public.v_resumen_fuente;
create view public.v_resumen_fuente
with (security_invoker = on) as
select
  f.id_fuente,
  f.nombre,
  f.ubicacion,
  f.activa,
  count(i.id_ingreso)::int                       as ingresos,
  coalesce(sum(i.volumen), 0)::numeric(14,2)     as volumen_total,
  coalesce(avg(i.volumen), 0)::numeric(14,2)     as volumen_promedio,
  max(i.fecha_hora)                              as ultimo_ingreso
from public.fuente f
left join public.ingreso_agua i on i.id_fuente = f.id_fuente
group by f.id_fuente;

-- Supabase da permisos por defecto a los objetos nuevos: se quitan para que
-- las vistas solo se lean a través de los endpoints.
revoke all on public.v_deposito_estado, public.v_movimiento_diario,
              public.v_resumen_sector, public.v_resumen_fuente
  from anon, authenticated;


-- ----------------------------------------------------------------------------
-- 6. FUNCIÓN INTERNA PARA CONTRASEÑAS
--    La usa el endpoint api_auth_login. No se puede llamar desde la API.
-- ----------------------------------------------------------------------------

-- Verifica una contraseña contra un hash bcrypt. pgcrypto reconoce el prefijo
-- $2a$; $2b$ y $2y$ son el mismo algoritmo, así que se normalizan.
create or replace function public.fn_verificar_contrasena(p_contrasena text, p_hash text)
returns boolean
language plpgsql
stable
set search_path = ''
as $fn$
declare
  v_hash text := p_hash;
begin
  if p_contrasena is null or p_hash is null then
    return false;
  end if;
  if v_hash like '$2b$%' or v_hash like '$2y$%' then
    v_hash := '$2a$' || substr(v_hash, 5);
  end if;
  return extensions.crypt(p_contrasena, v_hash) = v_hash;
exception when others then
  return false;
end
$fn$;

revoke execute on function public.fn_aplicar_movimientos(int[], numeric[]) from public, anon, authenticated;
revoke execute on function public.fn_verificar_contrasena(text, text)      from public, anon, authenticated;
revoke execute on function public.trg_ingreso_agua_stock()                 from public, anon, authenticated;
revoke execute on function public.trg_traslado_interno_stock()             from public, anon, authenticated;
revoke execute on function public.trg_distribucion_stock()                 from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 7. (OPCIONAL) CONTRASEÑA DE DEMOSTRACIÓN
--    Si no conoces las contraseñas originales de los usuarios de prueba, quita
--    los comentarios de la siguiente sentencia: TODOS los usuarios quedarán con
--    la contraseña  Agua2026!  (se guarda como hash bcrypt).
-- ----------------------------------------------------------------------------
-- update public.usuario
--    set contrasena_hash = extensions.crypt('Agua2026!', extensions.gen_salt('bf', 10));


-- Recargar la caché de esquema de la API (PostgREST)
notify pgrst, 'reload schema';
