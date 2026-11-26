-- ============================================================================
--  SGDA · Sistema de Gestión de Distribución de Agua
--  ENDPOINTS DE LA API (funciones SQL)
--
--  La aplicación React NO consulta las tablas directamente. Cada pantalla hace
--  una petición HTTP a un "endpoint", y cada endpoint es una función de
--  PostgreSQL escrita con consultas SQL normales (SELECT, INSERT, UPDATE,
--  DELETE, JOIN, GROUP BY, UNION, funciones de ventana...).
--
--  Supabase (PostgREST) publica automáticamente cada función como:
--
--      POST https://<proyecto>.supabase.co/rest/v1/rpc/<nombre_funcion>
--      Content-Type: application/json
--      { "p_parametro": valor, ... }
--
--  Ejemplo:  POST /rest/v1/rpc/api_ingreso_agua_listar
--            { "p_desde": "2026-10-01", "p_hasta": "2026-10-31", "p_limite": 10 }
--
--  Convenciones:
--    · Nombre:      api_<tabla>_<acción>   (listar, crear, actualizar, eliminar…)
--    · Parámetros:  p_<columna>
--    · listar       → SELECT … devuelve filas (JSON array)
--    · crear        → INSERT … RETURNING id    (devuelve el id nuevo)
--    · actualizar   → UPDATE … RETURNING id    (null si el registro no existe)
--    · eliminar     → DELETE … RETURNING id    (null si el registro no existe)
--    · Las listas paginadas reciben p_orden, p_ascendente, p_limite y
--      p_desplazamiento, y devuelven total_filas (COUNT(*) OVER ()).
--
--  Seguridad:
--    · Las funciones son SECURITY DEFINER: se ejecutan con los permisos de su
--      dueño. El rol de la API (anon) solo tiene permiso EXECUTE sobre los
--      endpoints; ya no puede leer ni modificar las tablas directamente.
--
--  Cómo usarlo:
--    1. Ejecuta primero supabase/setup_app.sql (secuencias, triggers y vistas).
--    2. Supabase → SQL Editor → New query → pega este archivo → Run.
--    Es idempotente: se puede ejecutar varias veces.
--
--  Secciones:
--     0. Limpieza de la versión anterior
--     1. Autenticación
--     2. Dashboard
--     3. Depósitos
--     4. Fuentes
--     5. Sectores, localidades y horarios
--     6. Ingresos de agua
--     7. Traslados internos
--     8. Distribución
--     9. Incidentes
--    10. Usuarios
--    11. Catálogos
--    12. Diagnóstico
--    13. Notificaciones en vivo (Realtime)
--    14. Permisos
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0. LIMPIEZA DE LA VERSIÓN ANTERIOR
-- ----------------------------------------------------------------------------

-- Funciones RPC anteriores (se reemplazan por los endpoints api_*)
drop function if exists public.fn_login(text, text);
drop function if exists public.fn_crear_usuario(int, text, text, text, text, boolean);
drop function if exists public.fn_cambiar_contrasena(int, text);
drop function if exists public.fn_kpis(date, date);
drop function if exists public.fn_diagnostico();

-- Se borran los endpoints existentes para poder recrearlos aunque cambie su
-- lista de parámetros o columnas.
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as firma
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname like 'api\_%'
  loop
    execute 'drop function ' || f.firma;
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- 1. AUTENTICACIÓN
-- ----------------------------------------------------------------------------

-- La contraseña se compara dentro de PostgreSQL contra el hash bcrypt:
-- el hash nunca sale de la base de datos.
create function public.api_auth_login(p_correo text, p_contrasena text)
returns table (
  id_usuario int,
  id_rol     int,
  nombre     varchar,
  apellido   varchar,
  correo     varchar,
  activo     boolean,
  rol        varchar
)
language sql stable security definer set search_path = public
as $$
  select u.id_usuario, u.id_rol, u.nombre, u.apellido, u.correo, u.activo,
         r.nombre as rol
    from usuario u
    join rol r on r.id_rol = u.id_rol
   where lower(u.correo) = lower(trim(p_correo))
     and fn_verificar_contrasena(p_contrasena, u.contrasena_hash);
$$;
comment on function public.api_auth_login is 'Inicia sesión: devuelve el usuario si el correo y la contraseña (bcrypt) coinciden.';

create function public.api_auth_usuarios_demo()
returns table (
  id_usuario int,
  nombre     varchar,
  apellido   varchar,
  correo     varchar,
  id_rol     int,
  rol        varchar
)
language sql stable security definer set search_path = public
as $$
  select u.id_usuario, u.nombre, u.apellido, u.correo, u.id_rol,
         r.nombre as rol
    from usuario u
    join rol r on r.id_rol = u.id_rol
   where u.activo
   order by u.id_rol, u.nombre;
$$;
comment on function public.api_auth_usuarios_demo is 'Usuarios activos para los accesos rápidos de la pantalla de inicio de sesión.';


-- ----------------------------------------------------------------------------
-- 2. DASHBOARD
--    p_desde / p_hasta = null significa "sin límite".
-- ----------------------------------------------------------------------------

create function public.api_dashboard_kpis(p_desde date default null, p_hasta date default null)
returns table (
  volumen_ingresado             numeric,
  registros_ingreso             bigint,
  volumen_distribuido           numeric,
  jornadas_distribucion         bigint,
  volumen_trasladado            numeric,
  registros_traslado            bigint,
  almacenamiento_actual         numeric,
  capacidad_total               numeric,
  incidentes_abiertos           bigint,
  incidentes_criticos           bigint,
  incidentes_periodo            bigint,
  incidentes_resueltos_periodo  bigint
)
language sql stable security definer set search_path = public
as $$
  with rango as (
    select coalesce(p_desde, '-infinity'::date) as desde,
           coalesce(p_hasta, 'infinity'::date)  as hasta
  )
  select
    (select coalesce(sum(i.volumen), 0) from ingreso_agua i, rango r
      where i.fecha_hora::date between r.desde and r.hasta),
    (select count(*) from ingreso_agua i, rango r
      where i.fecha_hora::date between r.desde and r.hasta),
    (select coalesce(sum(d.volumen), 0) from distribucion d, rango r
      where d.fecha between r.desde and r.hasta),
    (select count(*) from distribucion d, rango r
      where d.fecha between r.desde and r.hasta),
    (select coalesce(sum(t.cantidad), 0) from traslado_interno t, rango r
      where t.fecha_hora::date between r.desde and r.hasta),
    (select count(*) from traslado_interno t, rango r
      where t.fecha_hora::date between r.desde and r.hasta),
    (select coalesce(sum(dp.cantidad_actual), 0) from deposito dp where dp.activo),
    (select coalesce(sum(dp.capacidad_maxima), 0) from deposito dp where dp.activo),
    (select count(*) from incidente x where x.id_estado in (1, 2)),                       -- pendiente / en atención
    (select count(*) from incidente x where x.id_estado in (1, 2) and x.id_prioridad = 4), -- crítica
    (select count(*) from incidente x, rango r
      where x.fecha::date between r.desde and r.hasta),
    (select count(*) from incidente x, rango r
      where x.id_estado = 3 and x.fecha::date between r.desde and r.hasta);              -- resuelto
$$;
comment on function public.api_dashboard_kpis is 'Indicadores del periodo: volúmenes, almacenamiento e incidentes.';

create function public.api_dashboard_movimiento_diario(p_desde date default null, p_hasta date default null)
returns table (fecha date, ingresado numeric, distribuido numeric, trasladado numeric)
language sql stable security definer set search_path = public
as $$
  select m.fecha, m.ingresado, m.distribuido, m.trasladado
    from v_movimiento_diario m
   where (p_desde is null or m.fecha >= p_desde)
     and (p_hasta is null or m.fecha <= p_hasta)
   order by m.fecha;
$$;
comment on function public.api_dashboard_movimiento_diario is 'Totales por día de agua ingresada, distribuida y trasladada (vista v_movimiento_diario).';

create function public.api_dashboard_ingresos_por_fuente(p_desde date default null, p_hasta date default null)
returns table (nombre varchar, cantidad bigint, total numeric)
language sql stable security definer set search_path = public
as $$
  select f.nombre,
         count(*)       as cantidad,
         sum(i.volumen) as total
    from ingreso_agua i
    join fuente f on f.id_fuente = i.id_fuente
   where (p_desde is null or i.fecha_hora::date >= p_desde)
     and (p_hasta is null or i.fecha_hora::date <= p_hasta)
   group by f.id_fuente, f.nombre
   order by total desc;
$$;
comment on function public.api_dashboard_ingresos_por_fuente is 'Volumen ingresado por fuente en el periodo (GROUP BY).';

create function public.api_dashboard_distribucion_por_sector(p_desde date default null, p_hasta date default null)
returns table (nombre varchar, cantidad bigint, total numeric)
language sql stable security definer set search_path = public
as $$
  select s.nombre,
         count(*)       as cantidad,
         sum(d.volumen) as total
    from distribucion d
    join sector s on s.id_sector = d.id_sector
   where (p_desde is null or d.fecha >= p_desde)
     and (p_hasta is null or d.fecha <= p_hasta)
   group by s.id_sector, s.nombre
   order by total desc;
$$;
comment on function public.api_dashboard_distribucion_por_sector is 'Volumen distribuido por sector en el periodo (GROUP BY).';

create function public.api_dashboard_incidentes_por_tipo(p_desde date default null, p_hasta date default null)
returns table (nombre varchar, total bigint)
language sql stable security definer set search_path = public
as $$
  select t.nombre,
         count(*) as total
    from incidente i
    join tipo_incidente t on t.id_tipo_incidente = i.id_tipo_incidente
   where (p_desde is null or i.fecha::date >= p_desde)
     and (p_hasta is null or i.fecha::date <= p_hasta)
   group by t.id_tipo_incidente, t.nombre
   order by total desc;
$$;
comment on function public.api_dashboard_incidentes_por_tipo is 'Cantidad de incidentes por tipo en el periodo (GROUP BY).';

-- p_dia: 1 = lunes … 7 = domingo
create function public.api_dashboard_suministro_del_dia(p_dia int)
returns table (
  id_horario           int,
  hora_inicio          time,
  hora_fin             time,
  id_sector            int,
  sector               varchar,
  responsable_nombre   varchar,
  responsable_apellido varchar
)
language sql stable security definer set search_path = public
as $$
  select h.id_horario, h.hora_inicio, h.hora_fin,
         s.id_sector, s.nombre as sector,
         u.nombre as responsable_nombre, u.apellido as responsable_apellido
    from horario_suministro h
    join sector s       on s.id_sector  = h.id_sector
    left join usuario u on u.id_usuario = s.id_responsable
   where h.dia_semana = p_dia
     and h.activo
   order by h.hora_inicio;
$$;
comment on function public.api_dashboard_suministro_del_dia is 'Sectores con horario de suministro activo en el día indicado (1 = lunes … 7 = domingo).';


-- ----------------------------------------------------------------------------
-- 3. DEPÓSITOS
-- ----------------------------------------------------------------------------

create function public.api_deposito_listar()
returns table (
  id_deposito      int,
  nombre           varchar,
  ubicacion        varchar,
  capacidad_maxima numeric,
  cantidad_actual  numeric,
  activo           boolean
)
language sql stable security definer set search_path = public
as $$
  select d.id_deposito, d.nombre, d.ubicacion, d.capacidad_maxima, d.cantidad_actual, d.activo
    from deposito d
   order by d.nombre;
$$;
comment on function public.api_deposito_listar is 'Depósitos para listas de selección y formularios.';

create function public.api_deposito_estado()
returns table (
  id_deposito            int,
  nombre                 varchar,
  ubicacion              varchar,
  capacidad_maxima       numeric,
  cantidad_actual        numeric,
  activo                 boolean,
  porcentaje             numeric,
  espacio_libre          numeric,
  total_ingresado        numeric,
  total_traslado_entrada numeric,
  total_traslado_salida  numeric,
  total_distribuido      numeric,
  incidentes_abiertos    int,
  ultimo_movimiento      timestamp
)
language sql stable security definer set search_path = public
as $$
  select v.id_deposito, v.nombre, v.ubicacion, v.capacidad_maxima, v.cantidad_actual, v.activo,
         v.porcentaje, v.espacio_libre, v.total_ingresado, v.total_traslado_entrada,
         v.total_traslado_salida, v.total_distribuido, v.incidentes_abiertos, v.ultimo_movimiento
    from v_deposito_estado v
   order by v.nombre;
$$;
comment on function public.api_deposito_estado is 'Nivel y balance acumulado de cada depósito (vista v_deposito_estado).';

-- Une los cuatro tipos de movimiento de un depósito en una sola línea de tiempo
create function public.api_deposito_movimientos(p_id_deposito int, p_limite int default 15)
returns table (
  tipo             text,
  id_movimiento    int,
  fecha            timestamp,
  cantidad         numeric,
  detalle          text,
  usuario_nombre   varchar,
  usuario_apellido varchar
)
language sql stable security definer set search_path = public
as $$
  select m.tipo, m.id_movimiento, m.fecha, m.cantidad, m.detalle, m.usuario_nombre, m.usuario_apellido
    from (
      select 'ingreso'::text   as tipo,
             i.id_ingreso      as id_movimiento,
             i.fecha_hora      as fecha,
             i.volumen         as cantidad,
             'Desde ' || f.nombre as detalle,
             u.nombre          as usuario_nombre,
             u.apellido        as usuario_apellido
        from ingreso_agua i
        join fuente f  on f.id_fuente  = i.id_fuente
        join usuario u on u.id_usuario = i.id_usuario
       where i.id_deposito = p_id_deposito

      union all

      select 'traslado_salida', t.id_traslado, t.fecha_hora, -t.cantidad,
             'Hacia ' || d.nombre, u.nombre, u.apellido
        from traslado_interno t
        join deposito d on d.id_deposito = t.id_deposito_destino
        join usuario u  on u.id_usuario  = t.id_usuario
       where t.id_deposito_origen = p_id_deposito

      union all

      select 'traslado_entrada', t.id_traslado, t.fecha_hora, t.cantidad,
             'Desde ' || o.nombre, u.nombre, u.apellido
        from traslado_interno t
        join deposito o on o.id_deposito = t.id_deposito_origen
        join usuario u  on u.id_usuario  = t.id_usuario
       where t.id_deposito_destino = p_id_deposito

      union all

      select 'distribucion', x.id_distribucion, x.fecha + x.hora_inicio, -x.volumen,
             'A ' || s.nombre, u.nombre, u.apellido
        from distribucion x
        join sector s  on s.id_sector  = x.id_sector
        join usuario u on u.id_usuario = x.id_usuario
       where x.id_deposito = p_id_deposito
    ) m
   order by m.fecha desc
   limit p_limite;
$$;
comment on function public.api_deposito_movimientos is 'Últimos movimientos de un depósito: ingresos, traslados y distribución (UNION ALL).';

create function public.api_deposito_crear(
  p_nombre           text,
  p_ubicacion        text,
  p_capacidad_maxima numeric,
  p_cantidad_actual  numeric default 0,
  p_activo           boolean default true
)
returns int
language sql security definer set search_path = public
as $$
  insert into deposito (nombre, ubicacion, capacidad_maxima, cantidad_actual, activo)
  values (trim(p_nombre), nullif(trim(p_ubicacion), ''), p_capacidad_maxima,
          coalesce(p_cantidad_actual, 0), coalesce(p_activo, true))
  returning id_deposito;
$$;
comment on function public.api_deposito_crear is 'Registra un depósito.';

create function public.api_deposito_actualizar(
  p_id_deposito      int,
  p_nombre           text,
  p_ubicacion        text,
  p_capacidad_maxima numeric,
  p_cantidad_actual  numeric,
  p_activo           boolean
)
returns int
language sql security definer set search_path = public
as $$
  update deposito
     set nombre           = trim(p_nombre),
         ubicacion        = nullif(trim(p_ubicacion), ''),
         capacidad_maxima = p_capacidad_maxima,
         cantidad_actual  = p_cantidad_actual,
         activo           = p_activo
   where id_deposito = p_id_deposito
  returning id_deposito;
$$;
comment on function public.api_deposito_actualizar is 'Modifica un depósito (incluye el ajuste manual del inventario).';

create function public.api_deposito_eliminar(p_id_deposito int)
returns int
language sql security definer set search_path = public
as $$
  delete from deposito where id_deposito = p_id_deposito
  returning id_deposito;
$$;
comment on function public.api_deposito_eliminar is 'Elimina un depósito (falla si tiene movimientos: llave foránea).';


-- ----------------------------------------------------------------------------
-- 4. FUENTES
-- ----------------------------------------------------------------------------

create function public.api_fuente_listar()
returns table (id_fuente int, nombre varchar, ubicacion varchar, activa boolean)
language sql stable security definer set search_path = public
as $$
  select f.id_fuente, f.nombre, f.ubicacion, f.activa
    from fuente f
   order by f.nombre;
$$;
comment on function public.api_fuente_listar is 'Fuentes de abastecimiento.';

create function public.api_fuente_resumen()
returns table (
  id_fuente        int,
  nombre           varchar,
  ubicacion        varchar,
  activa           boolean,
  ingresos         int,
  volumen_total    numeric,
  volumen_promedio numeric,
  ultimo_ingreso   timestamp
)
language sql stable security definer set search_path = public
as $$
  select v.id_fuente, v.nombre, v.ubicacion, v.activa, v.ingresos,
         v.volumen_total, v.volumen_promedio, v.ultimo_ingreso
    from v_resumen_fuente v
   order by v.volumen_total desc;
$$;
comment on function public.api_fuente_resumen is 'Aporte de cada fuente: ingresos, volumen total y promedio (vista v_resumen_fuente).';

create function public.api_fuente_crear(p_nombre text, p_ubicacion text default null, p_activa boolean default true)
returns int
language sql security definer set search_path = public
as $$
  insert into fuente (nombre, ubicacion, activa)
  values (trim(p_nombre), nullif(trim(p_ubicacion), ''), coalesce(p_activa, true))
  returning id_fuente;
$$;
comment on function public.api_fuente_crear is 'Registra una fuente.';

create function public.api_fuente_actualizar(p_id_fuente int, p_nombre text, p_ubicacion text, p_activa boolean)
returns int
language sql security definer set search_path = public
as $$
  update fuente
     set nombre    = trim(p_nombre),
         ubicacion = nullif(trim(p_ubicacion), ''),
         activa    = p_activa
   where id_fuente = p_id_fuente
  returning id_fuente;
$$;
comment on function public.api_fuente_actualizar is 'Modifica una fuente.';

create function public.api_fuente_eliminar(p_id_fuente int)
returns int
language sql security definer set search_path = public
as $$
  delete from fuente where id_fuente = p_id_fuente
  returning id_fuente;
$$;
comment on function public.api_fuente_eliminar is 'Elimina una fuente (falla si tiene ingresos: llave foránea).';


-- ----------------------------------------------------------------------------
-- 5. SECTORES, LOCALIDADES Y HORARIOS
-- ----------------------------------------------------------------------------

create function public.api_sector_listar()
returns table (
  id_sector            int,
  nombre               varchar,
  activo               boolean,
  id_responsable       int,
  responsable_nombre   varchar,
  responsable_apellido varchar,
  responsable_correo   varchar
)
language sql stable security definer set search_path = public
as $$
  select s.id_sector, s.nombre, s.activo, s.id_responsable,
         u.nombre   as responsable_nombre,
         u.apellido as responsable_apellido,
         u.correo   as responsable_correo
    from sector s
    left join usuario u on u.id_usuario = s.id_responsable
   order by s.nombre;
$$;
comment on function public.api_sector_listar is 'Sectores con los datos de su responsable (LEFT JOIN usuario).';

create function public.api_sector_resumen()
returns table (
  id_sector           int,
  nombre              varchar,
  activo              boolean,
  id_responsable      int,
  responsable         text,
  localidades         int,
  horarios_activos    int,
  jornadas            int,
  volumen_distribuido numeric,
  volumen_promedio    numeric,
  ultima_fecha        date,
  incidentes_abiertos int,
  incidentes_total    int
)
language sql stable security definer set search_path = public
as $$
  select v.id_sector, v.nombre, v.activo, v.id_responsable, v.responsable, v.localidades,
         v.horarios_activos, v.jornadas, v.volumen_distribuido, v.volumen_promedio,
         v.ultima_fecha, v.incidentes_abiertos, v.incidentes_total
    from v_resumen_sector v
   order by v.nombre;
$$;
comment on function public.api_sector_resumen is 'Cobertura, distribución e incidentes por sector (vista v_resumen_sector).';

create function public.api_sector_crear(p_nombre text, p_id_responsable int default null, p_activo boolean default true)
returns int
language sql security definer set search_path = public
as $$
  insert into sector (nombre, id_responsable, activo)
  values (trim(p_nombre), p_id_responsable, coalesce(p_activo, true))
  returning id_sector;
$$;
comment on function public.api_sector_crear is 'Registra un sector.';

create function public.api_sector_actualizar(p_id_sector int, p_nombre text, p_id_responsable int, p_activo boolean)
returns int
language sql security definer set search_path = public
as $$
  update sector
     set nombre         = trim(p_nombre),
         id_responsable = p_id_responsable,
         activo         = p_activo
   where id_sector = p_id_sector
  returning id_sector;
$$;
comment on function public.api_sector_actualizar is 'Modifica un sector y su responsable.';

create function public.api_sector_eliminar(p_id_sector int)
returns int
language sql security definer set search_path = public
as $$
  delete from sector where id_sector = p_id_sector
  returning id_sector;
$$;
comment on function public.api_sector_eliminar is 'Elimina un sector (falla si tiene localidades, horarios o movimientos).';

create function public.api_localidad_listar()
returns table (id_localidad int, id_sector int, nombre varchar, descripcion varchar)
language sql stable security definer set search_path = public
as $$
  select l.id_localidad, l.id_sector, l.nombre, l.descripcion
    from localidad l
   order by l.nombre;
$$;
comment on function public.api_localidad_listar is 'Localidades (colonias, barrios y aldeas) de todos los sectores.';

create function public.api_localidad_crear(p_id_sector int, p_nombre text, p_descripcion text default null)
returns int
language sql security definer set search_path = public
as $$
  insert into localidad (id_sector, nombre, descripcion)
  values (p_id_sector, trim(p_nombre), nullif(trim(p_descripcion), ''))
  returning id_localidad;
$$;
comment on function public.api_localidad_crear is 'Agrega una localidad a un sector.';

create function public.api_localidad_actualizar(p_id_localidad int, p_id_sector int, p_nombre text, p_descripcion text)
returns int
language sql security definer set search_path = public
as $$
  update localidad
     set id_sector   = p_id_sector,
         nombre      = trim(p_nombre),
         descripcion = nullif(trim(p_descripcion), '')
   where id_localidad = p_id_localidad
  returning id_localidad;
$$;
comment on function public.api_localidad_actualizar is 'Modifica una localidad.';

create function public.api_localidad_eliminar(p_id_localidad int)
returns int
language sql security definer set search_path = public
as $$
  delete from localidad where id_localidad = p_id_localidad
  returning id_localidad;
$$;
comment on function public.api_localidad_eliminar is 'Elimina una localidad.';

create function public.api_horario_suministro_listar()
returns table (
  id_horario  int,
  id_sector   int,
  dia_semana  smallint,
  hora_inicio time,
  hora_fin    time,
  activo      boolean,
  sector      varchar
)
language sql stable security definer set search_path = public
as $$
  select h.id_horario, h.id_sector, h.dia_semana, h.hora_inicio, h.hora_fin, h.activo,
         s.nombre as sector
    from horario_suministro h
    join sector s on s.id_sector = h.id_sector
   order by h.dia_semana, h.hora_inicio;
$$;
comment on function public.api_horario_suministro_listar is 'Programación semanal de suministro con el nombre del sector.';

create function public.api_horario_suministro_crear(
  p_id_sector   int,
  p_dia_semana  int,
  p_hora_inicio time,
  p_hora_fin    time,
  p_activo      boolean default true
)
returns int
language sql security definer set search_path = public
as $$
  insert into horario_suministro (id_sector, dia_semana, hora_inicio, hora_fin, activo)
  values (p_id_sector, p_dia_semana, p_hora_inicio, p_hora_fin, coalesce(p_activo, true))
  returning id_horario;
$$;
comment on function public.api_horario_suministro_crear is 'Programa un horario de suministro.';

create function public.api_horario_suministro_actualizar(
  p_id_horario  int,
  p_id_sector   int,
  p_dia_semana  int,
  p_hora_inicio time,
  p_hora_fin    time,
  p_activo      boolean
)
returns int
language sql security definer set search_path = public
as $$
  update horario_suministro
     set id_sector   = p_id_sector,
         dia_semana  = p_dia_semana,
         hora_inicio = p_hora_inicio,
         hora_fin    = p_hora_fin,
         activo      = p_activo
   where id_horario = p_id_horario
  returning id_horario;
$$;
comment on function public.api_horario_suministro_actualizar is 'Modifica un horario de suministro.';

create function public.api_horario_suministro_eliminar(p_id_horario int)
returns int
language sql security definer set search_path = public
as $$
  delete from horario_suministro where id_horario = p_id_horario
  returning id_horario;
$$;
comment on function public.api_horario_suministro_eliminar is 'Elimina un horario de suministro.';


-- ----------------------------------------------------------------------------
-- 6. INGRESOS DE AGUA
--    Al insertar, editar o eliminar, el trigger tg_ingreso_agua_stock
--    actualiza deposito.cantidad_actual (ver setup_app.sql).
-- ----------------------------------------------------------------------------

create function public.api_ingreso_agua_listar(
  p_desde               date    default null,
  p_hasta               date    default null,
  p_id_fuente           int     default null,
  p_id_deposito         int     default null,
  p_id_medio_transporte int     default null,
  p_orden               text    default 'fecha_hora',
  p_ascendente          boolean default false,
  p_limite              int     default 10,
  p_desplazamiento      int     default 0
)
returns table (
  id_ingreso          int,
  id_fuente           int,
  id_deposito         int,
  id_medio_transporte int,
  id_usuario          int,
  volumen             numeric,
  fecha_hora          timestamp,
  fuente              varchar,
  deposito            varchar,
  medio_transporte    varchar,
  usuario_nombre      varchar,
  usuario_apellido    varchar,
  total_filas         bigint
)
language sql stable security definer set search_path = public
as $$
  select i.id_ingreso, i.id_fuente, i.id_deposito, i.id_medio_transporte, i.id_usuario,
         i.volumen, i.fecha_hora,
         f.nombre   as fuente,
         d.nombre   as deposito,
         m.nombre   as medio_transporte,
         u.nombre   as usuario_nombre,
         u.apellido as usuario_apellido,
         count(*) over () as total_filas        -- total sin LIMIT, para la paginación
    from ingreso_agua i
    join fuente f           on f.id_fuente           = i.id_fuente
    join deposito d         on d.id_deposito         = i.id_deposito
    join medio_transporte m on m.id_medio_transporte = i.id_medio_transporte
    join usuario u          on u.id_usuario          = i.id_usuario
   where (p_desde is null or i.fecha_hora::date >= p_desde)
     and (p_hasta is null or i.fecha_hora::date <= p_hasta)
     and (p_id_fuente is null or i.id_fuente = p_id_fuente)
     and (p_id_deposito is null or i.id_deposito = p_id_deposito)
     and (p_id_medio_transporte is null or i.id_medio_transporte = p_id_medio_transporte)
   order by
     case when p_orden = 'fecha_hora' and     p_ascendente then i.fecha_hora end asc,
     case when p_orden = 'fecha_hora' and not p_ascendente then i.fecha_hora end desc,
     case when p_orden = 'fuente'     and     p_ascendente then f.nombre     end asc,
     case when p_orden = 'fuente'     and not p_ascendente then f.nombre     end desc,
     case when p_orden = 'deposito'   and     p_ascendente then d.nombre     end asc,
     case when p_orden = 'deposito'   and not p_ascendente then d.nombre     end desc,
     case when p_orden = 'volumen'    and     p_ascendente then i.volumen    end asc,
     case when p_orden = 'volumen'    and not p_ascendente then i.volumen    end desc,
     i.id_ingreso desc
   limit p_limite offset p_desplazamiento;
$$;
comment on function public.api_ingreso_agua_listar is 'Ingresos de agua con filtros, orden y paginación (JOIN a fuente, depósito, medio y usuario).';

create function public.api_ingreso_agua_resumen(
  p_desde               date default null,
  p_hasta               date default null,
  p_id_fuente           int  default null,
  p_id_deposito         int  default null,
  p_id_medio_transporte int  default null
)
returns table (registros bigint, volumen_total numeric, volumen_promedio numeric)
language sql stable security definer set search_path = public
as $$
  select count(*),
         coalesce(sum(i.volumen), 0),
         coalesce(round(avg(i.volumen), 2), 0)
    from ingreso_agua i
   where (p_desde is null or i.fecha_hora::date >= p_desde)
     and (p_hasta is null or i.fecha_hora::date <= p_hasta)
     and (p_id_fuente is null or i.id_fuente = p_id_fuente)
     and (p_id_deposito is null or i.id_deposito = p_id_deposito)
     and (p_id_medio_transporte is null or i.id_medio_transporte = p_id_medio_transporte);
$$;
comment on function public.api_ingreso_agua_resumen is 'Totales de los ingresos que cumplen los filtros (COUNT, SUM, AVG).';

create function public.api_ingreso_agua_crear(
  p_id_fuente           int,
  p_id_medio_transporte int,
  p_id_deposito         int,
  p_id_usuario          int,
  p_volumen             numeric,
  p_fecha_hora          timestamp default null
)
returns int
language sql security definer set search_path = public
as $$
  insert into ingreso_agua (id_fuente, id_medio_transporte, id_deposito, id_usuario, volumen, fecha_hora)
  values (p_id_fuente, p_id_medio_transporte, p_id_deposito, p_id_usuario, p_volumen,
          coalesce(p_fecha_hora, localtimestamp))
  returning id_ingreso;
$$;
comment on function public.api_ingreso_agua_crear is 'Registra un ingreso de agua (el trigger suma el volumen al depósito).';

create function public.api_ingreso_agua_actualizar(
  p_id_ingreso          int,
  p_id_fuente           int,
  p_id_medio_transporte int,
  p_id_deposito         int,
  p_volumen             numeric,
  p_fecha_hora          timestamp
)
returns int
language sql security definer set search_path = public
as $$
  update ingreso_agua
     set id_fuente           = p_id_fuente,
         id_medio_transporte = p_id_medio_transporte,
         id_deposito         = p_id_deposito,
         volumen             = p_volumen,
         fecha_hora          = p_fecha_hora
   where id_ingreso = p_id_ingreso
  returning id_ingreso;
$$;
comment on function public.api_ingreso_agua_actualizar is 'Modifica un ingreso (el trigger aplica la diferencia en el stock).';

create function public.api_ingreso_agua_eliminar(p_id_ingreso int)
returns int
language sql security definer set search_path = public
as $$
  delete from ingreso_agua where id_ingreso = p_id_ingreso
  returning id_ingreso;
$$;
comment on function public.api_ingreso_agua_eliminar is 'Elimina un ingreso (el trigger resta el volumen del depósito).';


-- ----------------------------------------------------------------------------
-- 7. TRASLADOS INTERNOS
--    deposito se une dos veces (origen y destino) con alias distintos.
-- ----------------------------------------------------------------------------

create function public.api_traslado_interno_listar(
  p_desde               date    default null,
  p_hasta               date    default null,
  p_id_deposito_origen  int     default null,
  p_id_deposito_destino int     default null,
  p_orden               text    default 'fecha_hora',
  p_ascendente          boolean default false,
  p_limite              int     default 10,
  p_desplazamiento      int     default 0
)
returns table (
  id_traslado         int,
  id_deposito_origen  int,
  id_deposito_destino int,
  id_usuario          int,
  cantidad            numeric,
  fecha_hora          timestamp,
  origen              varchar,
  destino             varchar,
  usuario_nombre      varchar,
  usuario_apellido    varchar,
  total_filas         bigint
)
language sql stable security definer set search_path = public
as $$
  select t.id_traslado, t.id_deposito_origen, t.id_deposito_destino, t.id_usuario,
         t.cantidad, t.fecha_hora,
         o.nombre   as origen,
         d.nombre   as destino,
         u.nombre   as usuario_nombre,
         u.apellido as usuario_apellido,
         count(*) over () as total_filas
    from traslado_interno t
    join deposito o on o.id_deposito = t.id_deposito_origen
    join deposito d on d.id_deposito = t.id_deposito_destino
    join usuario u  on u.id_usuario  = t.id_usuario
   where (p_desde is null or t.fecha_hora::date >= p_desde)
     and (p_hasta is null or t.fecha_hora::date <= p_hasta)
     and (p_id_deposito_origen is null or t.id_deposito_origen = p_id_deposito_origen)
     and (p_id_deposito_destino is null or t.id_deposito_destino = p_id_deposito_destino)
   order by
     case when p_orden = 'fecha_hora' and     p_ascendente then t.fecha_hora end asc,
     case when p_orden = 'fecha_hora' and not p_ascendente then t.fecha_hora end desc,
     case when p_orden = 'origen'     and     p_ascendente then o.nombre     end asc,
     case when p_orden = 'origen'     and not p_ascendente then o.nombre     end desc,
     case when p_orden = 'destino'    and     p_ascendente then d.nombre     end asc,
     case when p_orden = 'destino'    and not p_ascendente then d.nombre     end desc,
     case when p_orden = 'cantidad'   and     p_ascendente then t.cantidad   end asc,
     case when p_orden = 'cantidad'   and not p_ascendente then t.cantidad   end desc,
     t.id_traslado desc
   limit p_limite offset p_desplazamiento;
$$;
comment on function public.api_traslado_interno_listar is 'Traslados entre depósitos con filtros, orden y paginación.';

create function public.api_traslado_interno_resumen(
  p_desde               date default null,
  p_hasta               date default null,
  p_id_deposito_origen  int  default null,
  p_id_deposito_destino int  default null
)
returns table (registros bigint, volumen_total numeric, volumen_promedio numeric)
language sql stable security definer set search_path = public
as $$
  select count(*),
         coalesce(sum(t.cantidad), 0),
         coalesce(round(avg(t.cantidad), 2), 0)
    from traslado_interno t
   where (p_desde is null or t.fecha_hora::date >= p_desde)
     and (p_hasta is null or t.fecha_hora::date <= p_hasta)
     and (p_id_deposito_origen is null or t.id_deposito_origen = p_id_deposito_origen)
     and (p_id_deposito_destino is null or t.id_deposito_destino = p_id_deposito_destino);
$$;
comment on function public.api_traslado_interno_resumen is 'Totales de los traslados que cumplen los filtros.';

create function public.api_traslado_interno_crear(
  p_id_deposito_origen  int,
  p_id_deposito_destino int,
  p_id_usuario          int,
  p_cantidad            numeric,
  p_fecha_hora          timestamp default null
)
returns int
language sql security definer set search_path = public
as $$
  insert into traslado_interno (id_deposito_origen, id_deposito_destino, id_usuario, cantidad, fecha_hora)
  values (p_id_deposito_origen, p_id_deposito_destino, p_id_usuario, p_cantidad,
          coalesce(p_fecha_hora, localtimestamp))
  returning id_traslado;
$$;
comment on function public.api_traslado_interno_crear is 'Registra un traslado (el trigger resta del origen y suma al destino).';

create function public.api_traslado_interno_actualizar(
  p_id_traslado         int,
  p_id_deposito_origen  int,
  p_id_deposito_destino int,
  p_cantidad            numeric,
  p_fecha_hora          timestamp
)
returns int
language sql security definer set search_path = public
as $$
  update traslado_interno
     set id_deposito_origen  = p_id_deposito_origen,
         id_deposito_destino = p_id_deposito_destino,
         cantidad            = p_cantidad,
         fecha_hora          = p_fecha_hora
   where id_traslado = p_id_traslado
  returning id_traslado;
$$;
comment on function public.api_traslado_interno_actualizar is 'Modifica un traslado.';

create function public.api_traslado_interno_eliminar(p_id_traslado int)
returns int
language sql security definer set search_path = public
as $$
  delete from traslado_interno where id_traslado = p_id_traslado
  returning id_traslado;
$$;
comment on function public.api_traslado_interno_eliminar is 'Elimina un traslado (el trigger devuelve el agua al origen).';


-- ----------------------------------------------------------------------------
-- 8. DISTRIBUCIÓN
-- ----------------------------------------------------------------------------

create function public.api_distribucion_listar(
  p_desde          date    default null,
  p_hasta          date    default null,
  p_id_sector      int     default null,
  p_id_deposito    int     default null,
  p_orden          text    default 'fecha',
  p_ascendente     boolean default false,
  p_limite         int     default 10,
  p_desplazamiento int     default 0
)
returns table (
  id_distribucion  int,
  id_deposito      int,
  id_sector        int,
  id_usuario       int,
  fecha            date,
  hora_inicio      time,
  hora_fin         time,
  volumen          numeric,
  deposito         varchar,
  sector           varchar,
  usuario_nombre   varchar,
  usuario_apellido varchar,
  total_filas      bigint
)
language sql stable security definer set search_path = public
as $$
  select x.id_distribucion, x.id_deposito, x.id_sector, x.id_usuario,
         x.fecha, x.hora_inicio, x.hora_fin, x.volumen,
         d.nombre   as deposito,
         s.nombre   as sector,
         u.nombre   as usuario_nombre,
         u.apellido as usuario_apellido,
         count(*) over () as total_filas
    from distribucion x
    join deposito d on d.id_deposito = x.id_deposito
    join sector s   on s.id_sector   = x.id_sector
    join usuario u  on u.id_usuario  = x.id_usuario
   where (p_desde is null or x.fecha >= p_desde)
     and (p_hasta is null or x.fecha <= p_hasta)
     and (p_id_sector is null or x.id_sector = p_id_sector)
     and (p_id_deposito is null or x.id_deposito = p_id_deposito)
   order by
     case when p_orden = 'fecha'    and     p_ascendente then x.fecha + x.hora_inicio end asc,
     case when p_orden = 'fecha'    and not p_ascendente then x.fecha + x.hora_inicio end desc,
     case when p_orden = 'sector'   and     p_ascendente then s.nombre  end asc,
     case when p_orden = 'sector'   and not p_ascendente then s.nombre  end desc,
     case when p_orden = 'deposito' and     p_ascendente then d.nombre  end asc,
     case when p_orden = 'deposito' and not p_ascendente then d.nombre  end desc,
     case when p_orden = 'volumen'  and     p_ascendente then x.volumen end asc,
     case when p_orden = 'volumen'  and not p_ascendente then x.volumen end desc,
     x.id_distribucion desc
   limit p_limite offset p_desplazamiento;
$$;
comment on function public.api_distribucion_listar is 'Distribución a sectores con filtros, orden y paginación.';

create function public.api_distribucion_resumen(
  p_desde       date default null,
  p_hasta       date default null,
  p_id_sector   int  default null,
  p_id_deposito int  default null
)
returns table (registros bigint, volumen_total numeric, volumen_promedio numeric)
language sql stable security definer set search_path = public
as $$
  select count(*),
         coalesce(sum(x.volumen), 0),
         coalesce(round(avg(x.volumen), 2), 0)
    from distribucion x
   where (p_desde is null or x.fecha >= p_desde)
     and (p_hasta is null or x.fecha <= p_hasta)
     and (p_id_sector is null or x.id_sector = p_id_sector)
     and (p_id_deposito is null or x.id_deposito = p_id_deposito);
$$;
comment on function public.api_distribucion_resumen is 'Totales de la distribución que cumple los filtros.';

create function public.api_distribucion_crear(
  p_id_deposito int,
  p_id_sector   int,
  p_id_usuario  int,
  p_fecha       date,
  p_hora_inicio time,
  p_hora_fin    time,
  p_volumen     numeric
)
returns int
language sql security definer set search_path = public
as $$
  insert into distribucion (id_deposito, id_sector, id_usuario, fecha, hora_inicio, hora_fin, volumen)
  values (p_id_deposito, p_id_sector, p_id_usuario, p_fecha, p_hora_inicio, p_hora_fin, p_volumen)
  returning id_distribucion;
$$;
comment on function public.api_distribucion_crear is 'Registra una jornada de distribución (el trigger resta el volumen del depósito).';

create function public.api_distribucion_actualizar(
  p_id_distribucion int,
  p_id_deposito     int,
  p_id_sector       int,
  p_fecha           date,
  p_hora_inicio     time,
  p_hora_fin        time,
  p_volumen         numeric
)
returns int
language sql security definer set search_path = public
as $$
  update distribucion
     set id_deposito = p_id_deposito,
         id_sector   = p_id_sector,
         fecha       = p_fecha,
         hora_inicio = p_hora_inicio,
         hora_fin    = p_hora_fin,
         volumen     = p_volumen
   where id_distribucion = p_id_distribucion
  returning id_distribucion;
$$;
comment on function public.api_distribucion_actualizar is 'Modifica una jornada de distribución.';

create function public.api_distribucion_eliminar(p_id_distribucion int)
returns int
language sql security definer set search_path = public
as $$
  delete from distribucion where id_distribucion = p_id_distribucion
  returning id_distribucion;
$$;
comment on function public.api_distribucion_eliminar is 'Elimina una jornada de distribución (el volumen regresa al depósito).';


-- ----------------------------------------------------------------------------
-- 9. INCIDENTES
--    usuario se une dos veces: quién reportó (uc) y quién atiende (ua).
-- ----------------------------------------------------------------------------

create function public.api_incidente_listar(
  p_buscar            text    default null,
  p_id_tipo_incidente int     default null,
  p_id_prioridad      int     default null,
  p_id_estado         int     default null,
  p_ubicacion         text    default null,    -- 'deposito' | 'sector'
  p_solo_abiertos     boolean default false,   -- pendientes y en atención
  p_orden             text    default 'fecha',
  p_ascendente        boolean default false,
  p_limite            int     default 10,
  p_desplazamiento    int     default 0
)
returns table (
  id_incidente       int,
  id_tipo_incidente  int,
  id_prioridad       int,
  id_estado          int,
  id_deposito        int,
  id_sector          int,
  id_usuario_creo    int,
  id_usuario_atendio int,
  descripcion        varchar,
  fecha              timestamp,
  tipo               varchar,
  prioridad          varchar,
  estado             varchar,
  deposito           varchar,
  sector             varchar,
  creador_nombre     varchar,
  creador_apellido   varchar,
  atendio_nombre     varchar,
  atendio_apellido   varchar,
  total_filas        bigint
)
language sql stable security definer set search_path = public
as $$
  select i.id_incidente, i.id_tipo_incidente, i.id_prioridad, i.id_estado,
         i.id_deposito, i.id_sector, i.id_usuario_creo, i.id_usuario_atendio,
         i.descripcion, i.fecha,
         t.nombre    as tipo,
         p.nombre    as prioridad,
         e.nombre    as estado,
         d.nombre    as deposito,
         s.nombre    as sector,
         uc.nombre   as creador_nombre,
         uc.apellido as creador_apellido,
         ua.nombre   as atendio_nombre,
         ua.apellido as atendio_apellido,
         count(*) over () as total_filas
    from incidente i
    join tipo_incidente t   on t.id_tipo_incidente = i.id_tipo_incidente
    join prioridad p        on p.id_prioridad      = i.id_prioridad
    join estado_incidente e on e.id_estado         = i.id_estado
    join usuario uc         on uc.id_usuario       = i.id_usuario_creo
    left join usuario ua    on ua.id_usuario       = i.id_usuario_atendio
    left join deposito d    on d.id_deposito       = i.id_deposito
    left join sector s      on s.id_sector         = i.id_sector
   where (p_buscar is null or i.descripcion ilike '%' || p_buscar || '%')
     and (p_id_tipo_incidente is null or i.id_tipo_incidente = p_id_tipo_incidente)
     and (p_id_prioridad is null or i.id_prioridad = p_id_prioridad)
     and (p_id_estado is null or i.id_estado = p_id_estado)
     and (p_ubicacion is null
          or (p_ubicacion = 'deposito' and i.id_deposito is not null)
          or (p_ubicacion = 'sector'   and i.id_sector   is not null))
     and (not coalesce(p_solo_abiertos, false) or i.id_estado in (1, 2))
   order by
     case when p_orden = 'id_incidente' and     p_ascendente then i.id_incidente end asc,
     case when p_orden = 'id_incidente' and not p_ascendente then i.id_incidente end desc,
     case when p_orden = 'fecha'        and     p_ascendente then i.fecha        end asc,
     case when p_orden = 'fecha'        and not p_ascendente then i.fecha        end desc,
     case when p_orden = 'tipo'         and     p_ascendente then t.nombre       end asc,
     case when p_orden = 'tipo'         and not p_ascendente then t.nombre       end desc,
     case when p_orden = 'prioridad'    and     p_ascendente then i.id_prioridad end asc,
     case when p_orden = 'prioridad'    and not p_ascendente then i.id_prioridad end desc,
     case when p_orden = 'estado'       and     p_ascendente then i.id_estado    end asc,
     case when p_orden = 'estado'       and not p_ascendente then i.id_estado    end desc,
     i.fecha desc,
     i.id_incidente desc
   limit p_limite offset p_desplazamiento;
$$;
comment on function public.api_incidente_listar is 'Incidentes con filtros, orden y paginación (7 JOIN, dos de ellos a usuario).';

create function public.api_incidente_crear(
  p_id_tipo_incidente  int,
  p_id_prioridad       int,
  p_id_estado          int,
  p_id_deposito        int,
  p_id_sector          int,
  p_id_usuario_creo    int,
  p_id_usuario_atendio int,
  p_descripcion        text,
  p_fecha              timestamp default null
)
returns int
language sql security definer set search_path = public
as $$
  insert into incidente (id_tipo_incidente, id_prioridad, id_estado, id_deposito, id_sector,
                         id_usuario_creo, id_usuario_atendio, descripcion, fecha)
  values (p_id_tipo_incidente, p_id_prioridad, p_id_estado, p_id_deposito, p_id_sector,
          p_id_usuario_creo, p_id_usuario_atendio, trim(p_descripcion),
          coalesce(p_fecha, localtimestamp))
  returning id_incidente;
$$;
comment on function public.api_incidente_crear is 'Reporta un incidente en un depósito o en un sector (CHECK: solo uno de los dos).';

create function public.api_incidente_actualizar(
  p_id_incidente       int,
  p_id_tipo_incidente  int,
  p_id_prioridad       int,
  p_id_estado          int,
  p_id_deposito        int,
  p_id_sector          int,
  p_id_usuario_atendio int,
  p_descripcion        text,
  p_fecha              timestamp
)
returns int
language sql security definer set search_path = public
as $$
  update incidente
     set id_tipo_incidente  = p_id_tipo_incidente,
         id_prioridad       = p_id_prioridad,
         id_estado          = p_id_estado,
         id_deposito        = p_id_deposito,
         id_sector          = p_id_sector,
         id_usuario_atendio = p_id_usuario_atendio,
         descripcion        = trim(p_descripcion),
         fecha              = p_fecha
   where id_incidente = p_id_incidente
  returning id_incidente;
$$;
comment on function public.api_incidente_actualizar is 'Modifica un incidente.';

-- Mover una tarjeta en el tablero Kanban. Al pasar a "En atención" (2) o
-- "Resuelto" (3) queda registrado quién lo atendió, si aún no había nadie.
create function public.api_incidente_cambiar_estado(p_id_incidente int, p_id_estado int, p_id_usuario int)
returns int
language sql security definer set search_path = public
as $$
  update incidente
     set id_estado          = p_id_estado,
         id_usuario_atendio = coalesce(id_usuario_atendio,
                                       case when p_id_estado in (2, 3) then p_id_usuario end)
   where id_incidente = p_id_incidente
  returning id_incidente;
$$;
comment on function public.api_incidente_cambiar_estado is 'Cambia el estado de un incidente y registra quién lo atiende.';

create function public.api_incidente_eliminar(p_id_incidente int)
returns int
language sql security definer set search_path = public
as $$
  delete from incidente where id_incidente = p_id_incidente
  returning id_incidente;
$$;
comment on function public.api_incidente_eliminar is 'Elimina un incidente.';


-- ----------------------------------------------------------------------------
-- 10. USUARIOS
--     contrasena_hash nunca se devuelve. Las contraseñas se guardan con
--     bcrypt (pgcrypto, costo 10).
-- ----------------------------------------------------------------------------

create function public.api_usuario_listar(
  p_buscar text    default null,
  p_id_rol int     default null,
  p_activo boolean default null
)
returns table (
  id_usuario int,
  id_rol     int,
  nombre     varchar,
  apellido   varchar,
  correo     varchar,
  activo     boolean,
  rol        varchar
)
language sql stable security definer set search_path = public
as $$
  select u.id_usuario, u.id_rol, u.nombre, u.apellido, u.correo, u.activo,
         r.nombre as rol
    from usuario u
    join rol r on r.id_rol = u.id_rol
   where (p_buscar is null
          or u.nombre   ilike '%' || p_buscar || '%'
          or u.apellido ilike '%' || p_buscar || '%'
          or u.correo   ilike '%' || p_buscar || '%')
     and (p_id_rol is null or u.id_rol = p_id_rol)
     and (p_activo is null or u.activo = p_activo)
   order by u.nombre, u.apellido;
$$;
comment on function public.api_usuario_listar is 'Usuarios con su rol; búsqueda por nombre, apellido o correo.';

create function public.api_usuario_crear(
  p_id_rol     int,
  p_nombre     text,
  p_apellido   text,
  p_correo     text,
  p_contrasena text,
  p_activo     boolean default true
)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_id int;
begin
  if length(coalesce(p_contrasena, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres.';
  end if;

  insert into usuario (id_rol, nombre, apellido, correo, activo, contrasena_hash)
  values (p_id_rol, trim(p_nombre), trim(p_apellido), lower(trim(p_correo)), coalesce(p_activo, true),
          extensions.crypt(p_contrasena, extensions.gen_salt('bf', 10)))
  returning id_usuario into v_id;

  return v_id;
end
$$;
comment on function public.api_usuario_crear is 'Crea un usuario guardando la contraseña como hash bcrypt.';

create function public.api_usuario_actualizar(
  p_id_usuario int,
  p_id_rol     int,
  p_nombre     text,
  p_apellido   text,
  p_correo     text,
  p_activo     boolean
)
returns int
language sql security definer set search_path = public
as $$
  update usuario
     set id_rol   = p_id_rol,
         nombre   = trim(p_nombre),
         apellido = trim(p_apellido),
         correo   = lower(trim(p_correo)),
         activo   = p_activo
   where id_usuario = p_id_usuario
  returning id_usuario;
$$;
comment on function public.api_usuario_actualizar is 'Modifica los datos y el rol de un usuario (no cambia la contraseña).';

create function public.api_usuario_cambiar_contrasena(p_id_usuario int, p_contrasena text)
returns int
language plpgsql security definer set search_path = public
as $$
begin
  if length(coalesce(p_contrasena, '')) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres.';
  end if;

  update usuario
     set contrasena_hash = extensions.crypt(p_contrasena, extensions.gen_salt('bf', 10))
   where id_usuario = p_id_usuario;

  if not found then
    raise exception 'El usuario con id % no existe.', p_id_usuario;
  end if;

  return p_id_usuario;
end
$$;
comment on function public.api_usuario_cambiar_contrasena is 'Asigna una nueva contraseña (hash bcrypt).';

create function public.api_usuario_eliminar(p_id_usuario int)
returns int
language sql security definer set search_path = public
as $$
  delete from usuario where id_usuario = p_id_usuario
  returning id_usuario;
$$;
comment on function public.api_usuario_eliminar is 'Elimina un usuario (falla si registró movimientos o incidentes).';


-- ----------------------------------------------------------------------------
-- 11. CATÁLOGOS
-- ----------------------------------------------------------------------------

-- Roles
create function public.api_rol_listar()
returns table (id_rol int, nombre varchar, descripcion varchar)
language sql stable security definer set search_path = public
as $$
  select r.id_rol, r.nombre, r.descripcion from rol r order by r.id_rol;
$$;
comment on function public.api_rol_listar is 'Roles de usuario.';

create function public.api_rol_crear(p_nombre text, p_descripcion text default null)
returns int
language sql security definer set search_path = public
as $$
  insert into rol (nombre, descripcion)
  values (trim(p_nombre), nullif(trim(p_descripcion), ''))
  returning id_rol;
$$;
comment on function public.api_rol_crear is 'Crea un rol.';

create function public.api_rol_actualizar(p_id_rol int, p_nombre text, p_descripcion text)
returns int
language sql security definer set search_path = public
as $$
  update rol
     set nombre = trim(p_nombre), descripcion = nullif(trim(p_descripcion), '')
   where id_rol = p_id_rol
  returning id_rol;
$$;
comment on function public.api_rol_actualizar is 'Modifica un rol.';

create function public.api_rol_eliminar(p_id_rol int)
returns int
language sql security definer set search_path = public
as $$
  delete from rol where id_rol = p_id_rol returning id_rol;
$$;
comment on function public.api_rol_eliminar is 'Elimina un rol (falla si tiene usuarios).';

-- Tipos de incidente
create function public.api_tipo_incidente_listar()
returns table (id_tipo_incidente int, nombre varchar)
language sql stable security definer set search_path = public
as $$
  select t.id_tipo_incidente, t.nombre from tipo_incidente t order by t.id_tipo_incidente;
$$;
comment on function public.api_tipo_incidente_listar is 'Tipos de incidente.';

create function public.api_tipo_incidente_crear(p_nombre text)
returns int
language sql security definer set search_path = public
as $$
  insert into tipo_incidente (nombre) values (trim(p_nombre)) returning id_tipo_incidente;
$$;
comment on function public.api_tipo_incidente_crear is 'Crea un tipo de incidente.';

create function public.api_tipo_incidente_actualizar(p_id_tipo_incidente int, p_nombre text)
returns int
language sql security definer set search_path = public
as $$
  update tipo_incidente set nombre = trim(p_nombre)
   where id_tipo_incidente = p_id_tipo_incidente
  returning id_tipo_incidente;
$$;
comment on function public.api_tipo_incidente_actualizar is 'Modifica un tipo de incidente.';

create function public.api_tipo_incidente_eliminar(p_id_tipo_incidente int)
returns int
language sql security definer set search_path = public
as $$
  delete from tipo_incidente where id_tipo_incidente = p_id_tipo_incidente
  returning id_tipo_incidente;
$$;
comment on function public.api_tipo_incidente_eliminar is 'Elimina un tipo de incidente (falla si está en uso).';

-- Prioridades
create function public.api_prioridad_listar()
returns table (id_prioridad int, nombre varchar)
language sql stable security definer set search_path = public
as $$
  select p.id_prioridad, p.nombre from prioridad p order by p.id_prioridad;
$$;
comment on function public.api_prioridad_listar is 'Prioridades de incidente.';

create function public.api_prioridad_crear(p_nombre text)
returns int
language sql security definer set search_path = public
as $$
  insert into prioridad (nombre) values (trim(p_nombre)) returning id_prioridad;
$$;
comment on function public.api_prioridad_crear is 'Crea una prioridad.';

create function public.api_prioridad_actualizar(p_id_prioridad int, p_nombre text)
returns int
language sql security definer set search_path = public
as $$
  update prioridad set nombre = trim(p_nombre)
   where id_prioridad = p_id_prioridad
  returning id_prioridad;
$$;
comment on function public.api_prioridad_actualizar is 'Modifica una prioridad.';

create function public.api_prioridad_eliminar(p_id_prioridad int)
returns int
language sql security definer set search_path = public
as $$
  delete from prioridad where id_prioridad = p_id_prioridad returning id_prioridad;
$$;
comment on function public.api_prioridad_eliminar is 'Elimina una prioridad (falla si está en uso).';

-- Estados de incidente
create function public.api_estado_incidente_listar()
returns table (id_estado int, nombre varchar)
language sql stable security definer set search_path = public
as $$
  select e.id_estado, e.nombre from estado_incidente e order by e.id_estado;
$$;
comment on function public.api_estado_incidente_listar is 'Estados de incidente (columnas del tablero Kanban).';

create function public.api_estado_incidente_crear(p_nombre text)
returns int
language sql security definer set search_path = public
as $$
  insert into estado_incidente (nombre) values (trim(p_nombre)) returning id_estado;
$$;
comment on function public.api_estado_incidente_crear is 'Crea un estado de incidente.';

create function public.api_estado_incidente_actualizar(p_id_estado int, p_nombre text)
returns int
language sql security definer set search_path = public
as $$
  update estado_incidente set nombre = trim(p_nombre)
   where id_estado = p_id_estado
  returning id_estado;
$$;
comment on function public.api_estado_incidente_actualizar is 'Modifica un estado de incidente.';

create function public.api_estado_incidente_eliminar(p_id_estado int)
returns int
language sql security definer set search_path = public
as $$
  delete from estado_incidente where id_estado = p_id_estado returning id_estado;
$$;
comment on function public.api_estado_incidente_eliminar is 'Elimina un estado de incidente (falla si está en uso).';

-- Medios de transporte
create function public.api_medio_transporte_listar()
returns table (id_medio_transporte int, nombre varchar, descripcion varchar, activo boolean)
language sql stable security definer set search_path = public
as $$
  select m.id_medio_transporte, m.nombre, m.descripcion, m.activo
    from medio_transporte m
   order by m.nombre;
$$;
comment on function public.api_medio_transporte_listar is 'Medios de transporte del agua.';

create function public.api_medio_transporte_crear(p_nombre text, p_descripcion text default null, p_activo boolean default true)
returns int
language sql security definer set search_path = public
as $$
  insert into medio_transporte (nombre, descripcion, activo)
  values (trim(p_nombre), nullif(trim(p_descripcion), ''), coalesce(p_activo, true))
  returning id_medio_transporte;
$$;
comment on function public.api_medio_transporte_crear is 'Crea un medio de transporte.';

create function public.api_medio_transporte_actualizar(p_id_medio_transporte int, p_nombre text, p_descripcion text, p_activo boolean)
returns int
language sql security definer set search_path = public
as $$
  update medio_transporte
     set nombre = trim(p_nombre), descripcion = nullif(trim(p_descripcion), ''), activo = p_activo
   where id_medio_transporte = p_id_medio_transporte
  returning id_medio_transporte;
$$;
comment on function public.api_medio_transporte_actualizar is 'Modifica un medio de transporte.';

create function public.api_medio_transporte_eliminar(p_id_medio_transporte int)
returns int
language sql security definer set search_path = public
as $$
  delete from medio_transporte where id_medio_transporte = p_id_medio_transporte
  returning id_medio_transporte;
$$;
comment on function public.api_medio_transporte_eliminar is 'Elimina un medio de transporte (falla si tiene ingresos).';


-- ----------------------------------------------------------------------------
-- 12. DIAGNÓSTICO
--     Consultas al catálogo del sistema (pg_class, pg_proc, pg_trigger…).
-- ----------------------------------------------------------------------------

-- Filas reales por tabla, estado de las secuencias, RLS y acceso directo.
create function public.api_diagnostico_tablas()
returns table (
  tabla          text,
  registros      bigint,
  max_id         bigint,
  siguiente_id   bigint,
  secuencia_ok   boolean,
  rls_activo     boolean,
  acceso_directo boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  r        record;
  v_seq    text;
  v_last   bigint;
  v_called boolean;
begin
  for r in
    select * from (values
      ('rol', 'id_rol'), ('tipo_incidente', 'id_tipo_incidente'), ('prioridad', 'id_prioridad'),
      ('estado_incidente', 'id_estado'), ('medio_transporte', 'id_medio_transporte'),
      ('fuente', 'id_fuente'), ('deposito', 'id_deposito'), ('usuario', 'id_usuario'),
      ('sector', 'id_sector'), ('localidad', 'id_localidad'), ('horario_suministro', 'id_horario'),
      ('ingreso_agua', 'id_ingreso'), ('traslado_interno', 'id_traslado'),
      ('distribucion', 'id_distribucion'), ('incidente', 'id_incidente')
    ) as t(nombre_tabla, columna)
  loop
    execute format('select count(*), coalesce(max(%I), 0) from public.%I', r.columna, r.nombre_tabla)
       into registros, max_id;

    v_seq := pg_catalog.pg_get_serial_sequence('public.' || r.nombre_tabla, r.columna);
    execute format('select last_value, is_called from %s', v_seq) into v_last, v_called;

    tabla        := r.nombre_tabla;
    siguiente_id := case when v_called then v_last + 1 else v_last end;
    secuencia_ok := siguiente_id > max_id;

    select c.relrowsecurity into rls_activo
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = r.nombre_tabla;

    -- ¿El rol de la API (anon) puede tocar la tabla sin pasar por un endpoint?
    acceso_directo := pg_catalog.has_table_privilege('anon', 'public.' || r.nombre_tabla,
                                                     'select, insert, update, delete');
    return next;
  end loop;
end
$$;
comment on function public.api_diagnostico_tablas is 'Registros, secuencias, RLS y acceso directo de cada tabla.';

-- Objetos de setup_app.sql y endpoints.sql que necesita la app.
create function public.api_diagnostico_objetos()
returns table (nombre text, tipo text, ok boolean)
language sql stable security definer set search_path = public
as $$
  select o.nombre, o.tipo,
         case o.tipo
           when 'Extensión' then exists (select 1 from pg_extension x where x.extname = o.nombre)
           when 'Vista'     then exists (select 1 from pg_views v
                                          where v.schemaname = 'public' and v.viewname = o.nombre)
           when 'Trigger'   then exists (select 1 from pg_trigger t
                                          where t.tgname = o.nombre and not t.tgisinternal)
           when 'Función'   then exists (select 1 from pg_proc p
                                           join pg_namespace n on n.oid = p.pronamespace
                                          where n.nspname = o.esquema and p.proname = o.nombre)
         end
    from (values
      (1,  'pgcrypto',                  'Extensión', null),
      (2,  'v_deposito_estado',         'Vista',     null),
      (3,  'v_movimiento_diario',       'Vista',     null),
      (4,  'v_resumen_sector',          'Vista',     null),
      (5,  'v_resumen_fuente',          'Vista',     null),
      (6,  'tg_ingreso_agua_stock',     'Trigger',   null),
      (7,  'tg_traslado_interno_stock', 'Trigger',   null),
      (8,  'tg_distribucion_stock',     'Trigger',   null),
      (9,  'fn_aplicar_movimientos',    'Función',   'public'),
      (10, 'fn_verificar_contrasena',   'Función',   'public'),
      (11, 'tg_incidente_notificar',    'Trigger',   null),
      (12, 'send',                      'Función',   'realtime')
    ) as o(orden, nombre, tipo, esquema)
   order by o.orden;
$$;
comment on function public.api_diagnostico_objetos is 'Comprueba que existan las vistas, triggers y funciones internas.';

-- Catálogo de endpoints con su código SQL (para la página "Endpoints SQL").
create function public.api_diagnostico_endpoints()
returns table (
  modulo      text,
  nombre      text,
  parametros  text,
  retorna     text,
  tipo        text,
  descripcion text,
  codigo      text
)
language sql stable security definer set search_path = public
as $$
  select coalesce(m.modulo, 'Otros'),
         p.proname::text,
         pg_get_function_arguments(p.oid),
         pg_get_function_result(p.oid),
         case when p.provolatile = 'v' then 'Modificación' else 'Consulta' end,
         obj_description(p.oid, 'pg_proc'),
         p.prosrc
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    left join (values
      (1,  'api_auth_',               'Autenticación'),
      (2,  'api_dashboard_',          'Dashboard'),
      (3,  'api_ingreso_agua_',       'Ingresos de agua'),
      (4,  'api_traslado_interno_',   'Traslados internos'),
      (5,  'api_distribucion_',       'Distribución'),
      (6,  'api_incidente_',          'Incidentes'),
      (7,  'api_deposito_',           'Depósitos'),
      (8,  'api_fuente_',             'Fuentes'),
      (9,  'api_sector_',             'Sectores y horarios'),
      (9,  'api_localidad_',          'Sectores y horarios'),
      (9,  'api_horario_suministro_', 'Sectores y horarios'),
      (10, 'api_usuario_',            'Usuarios'),
      (11, 'api_rol_',                'Catálogos'),
      (11, 'api_tipo_incidente_',     'Catálogos'),
      (11, 'api_prioridad_',          'Catálogos'),
      (11, 'api_estado_incidente_',   'Catálogos'),
      (11, 'api_medio_transporte_',   'Catálogos'),
      (12, 'api_diagnostico_',        'Diagnóstico')
    ) as m(orden, prefijo, modulo)
      on left(p.proname, length(m.prefijo)) = m.prefijo
   where n.nspname = 'public'
     and p.proname like 'api\_%'
   order by coalesce(m.orden, 99), p.proname;
$$;
comment on function public.api_diagnostico_endpoints is 'Lista los endpoints de la API con sus parámetros y su código SQL.';


-- ----------------------------------------------------------------------------
-- 13. NOTIFICACIONES EN VIVO (Supabase Realtime · Broadcast)
--     Un trigger avisa por el canal "sgda-cambios" qué tabla cambió. La app
--     escucha ese canal y vuelve a pedir los datos a los endpoints, así otra
--     persona ve al instante, por ejemplo, el nuevo nivel de un depósito.
--     El mensaje solo indica la tabla y la operación; los datos siempre se
--     leen a través de los endpoints.
-- ----------------------------------------------------------------------------
create or replace function public.trg_notificar_cambio()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mensaje jsonb := jsonb_build_object('tabla', tg_table_name, 'operacion', tg_op);
begin
  -- Para avisar de incidentes nuevos se incluye quién lo reportó y la descripción
  if tg_table_name = 'incidente' and tg_op = 'INSERT' then
    v_mensaje := v_mensaje || jsonb_build_object('id_usuario', new.id_usuario_creo,
                                                 'descripcion', new.descripcion);
  end if;

  begin
    perform realtime.send(v_mensaje, 'cambio', 'sgda-cambios', false);
  exception when others then
    null;  -- Si Realtime no está disponible, el cambio se guarda igual
  end;

  return null;
end
$$;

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
    execute format('drop trigger if exists %I on public.%I', 'tg_' || t || '_notificar', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I '
      'for each row execute function public.trg_notificar_cambio()',
      'tg_' || t || '_notificar', t);
  end loop;
end $$;

-- La versión anterior usaba "postgres_changes" (lectura directa de las tablas
-- por Realtime). Ya no hace falta publicar las tablas.
do $$
declare
  t text;
begin
  foreach t in array array['deposito', 'ingreso_agua', 'traslado_interno', 'distribucion', 'incidente']
  loop
    if exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- 14. PERMISOS
--     El rol de la API (anon) ya no tiene acceso directo a las tablas, vistas
--     ni secuencias: solo puede ejecutar los endpoints api_*.
-- ----------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- RLS activo y sin políticas: cualquier intento de leer una tabla por la API
-- REST devuelve 0 filas o "permission denied".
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
    execute format('drop policy if exists app_acceso_total on public.%I', t);
  end loop;
end $$;

-- Funciones internas: no se pueden llamar desde la API
revoke execute on function public.fn_aplicar_movimientos(int[], numeric[]) from public, anon, authenticated;
revoke execute on function public.fn_verificar_contrasena(text, text)      from public, anon, authenticated;
revoke execute on function public.trg_ingreso_agua_stock()                 from public, anon, authenticated;
revoke execute on function public.trg_traslado_interno_stock()             from public, anon, authenticated;
revoke execute on function public.trg_distribucion_stock()                 from public, anon, authenticated;
revoke execute on function public.trg_notificar_cambio()                   from public, anon, authenticated;

-- Endpoints: permiso de ejecución para la clave publishable (anon)
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as firma
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname like 'api\_%'
  loop
    execute format('revoke all on function %s from public', f.firma);
    execute format('grant execute on function %s to anon, authenticated', f.firma);
  end loop;
end $$;

-- Recargar la caché de esquema de la API (PostgREST) para publicar los endpoints
notify pgrst, 'reload schema';
