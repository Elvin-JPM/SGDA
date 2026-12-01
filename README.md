# SGDA · Sistema de Gestión de Distribución de Agua

Aplicación web (React + Vite) conectada a una base de datos PostgreSQL en **Supabase** para gestionar
fuentes de abastecimiento, depósitos, ingresos de agua, traslados internos, distribución por sectores,
horarios de suministro e incidentes de la red.

**La app no consulta las tablas directamente.** Todas las operaciones son peticiones HTTP a
**endpoints**: funciones SQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`…) creadas en la base de datos, que
Supabase publica en `POST /rest/v1/rpc/<endpoint>`.

> Los scripts SQL que crean la base de datos (`setup_app.sql` y `endpoints.sql`) **no están en este
> repositorio**: se guardan aparte. La app no los necesita para funcionar; solo se usan para crear o
> modificar los endpoints en Supabase.

## Stack

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 19 · JavaScript (JSX) · Vite 8 |
| Estilos | Tailwind CSS 4 (tema claro/oscuro) · iconos Lucide |
| Datos | `fetch` a los endpoints SQL (`src/lib/api.js`) · TanStack Query 5 (caché, paginación, refresco) · `@supabase/supabase-js` solo para Realtime |
| Formularios | react-hook-form + Zod 4 (validaciones que replican los `CHECK` del DDL) |
| Gráficos | Recharts 3 |
| Rutas | React Router 7 |
| Base de datos | PostgreSQL (Supabase) · 80 endpoints (funciones SQL) · vistas · triggers · RLS · Realtime |

## Puesta en marcha

Requisitos: **Node.js 22.12 o superior**.

```bash
npm install
```

1. **Variables de entorno.** El archivo `.env.local` (no se sube a git) debe tener:

   ```env
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Hay una plantilla en `.env.example`.

2. **Base de datos (una sola vez por proyecto de Supabase).** Si la base de datos aún no tiene los
   endpoints, en Supabase → *SQL Editor* → *New query* ejecuta **en este orden** los dos scripts que se
   guardan fuera del repositorio (ambos son idempotentes: se pueden repetir):
   1. `setup_app.sql`
      - **Sincroniza las secuencias `SERIAL`.** Los datos iniciales se insertaron con IDs explícitos, así que
        sin este paso el primer `INSERT` fallaría con *duplicate key*.
      - Crea los **triggers** que mantienen `deposito.cantidad_actual` y las **vistas** de reportes.
      - Activa **RLS** y quita al rol de la API (`anon`) todo acceso directo a tablas, vistas y secuencias.
   2. `endpoints.sql`
      - Crea los **80 endpoints** `api_*` (uno por cada consulta u operación de la app).
      - Da al rol `anon` solo permiso `EXECUTE` sobre los endpoints.
      - Crea el trigger que avisa los cambios por **Realtime** (Broadcast).

3. **Arrancar la app:**

   ```bash
   npm run dev
   ```

   Abre http://localhost:5173. La pantalla **Diagnóstico de conexión** (enlace en el login) comprueba
   variables, registros por tabla, secuencias, RLS, que no haya acceso directo a las tablas, los objetos
   de los scripts y Realtime.

4. **Iniciar sesión** con un correo de la tabla `usuario` (el login muestra "Usuarios de prueba").
   Las contraseñas se verifican contra el hash bcrypt dentro de PostgreSQL. Si no conoces las contraseñas
   originales, la **sección 7** de `setup_app.sql` (comentada) deja a todos con `Agua2026!`.

### Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Compila para producción en `dist/` |
| `npm run preview` | Sirve la compilación de producción |
| `npm run lint` | Revisa el código con ESLint |

## Estructura

```
SGDA/
├── src/
│   ├── main.jsx               # Punto de entrada (providers)
│   ├── App.jsx                # Rutas (páginas con carga diferida)
│   ├── index.css              # Tailwind + tokens de diseño (claro/oscuro)
│   ├── auth/                  # Sesión, permisos por rol y protección de rutas
│   ├── lib/                   # api.js (fetch a los endpoints), errores, formato, validaciones, caché
│   ├── services/              # Una función por endpoint: arma los parámetros p_… y llama a api()
│   ├── hooks/                 # useLookup, useFormModal, useMutacion, useRealtimeSync…
│   ├── config/crud.jsx        # Configuración de las tablas con CRUD genérico
│   ├── components/
│   │   ├── ui/                # Botones, inputs, modal, tabla, badges, tarjetas…
│   │   ├── form/              # Campos conectados a react-hook-form
│   │   ├── charts/            # Gráficos (Recharts) con vista alternativa en tabla
│   │   ├── layout/            # Barra lateral, encabezado, menú
│   │   └── TankGauge.jsx      # Tanque animado con el nivel de agua
│   └── pages/                 # Una página por módulo
└── .env.local                 # Credenciales de Supabase (ignorado por git)
```

La regla de organización: **las páginas no hacen peticiones directamente**; usan funciones de
`src/services/`, que llaman a un endpoint con `api()` (`src/lib/api.js`) y devuelven datos o lanzan un
error ya traducido al español (`src/lib/errors.js`).

## Endpoints (API en SQL)

Cada endpoint es una función de PostgreSQL. Ejemplo de cómo la app pide los ingresos de octubre:

```js
// src/services/movimientos.js → src/lib/api.js
await api('api_ingreso_agua_listar', { p_desde: '2026-10-01', p_hasta: '2026-10-31', p_limite: 10 })
// = POST https://<proyecto>.supabase.co/rest/v1/rpc/api_ingreso_agua_listar
```

```sql
-- endpoints.sql (guardado fuera del repositorio)
create function api_ingreso_agua_listar(p_desde date default null, p_hasta date default null, ...)
returns table (id_ingreso int, volumen numeric, fuente varchar, ..., total_filas bigint)
as $$
  select i.id_ingreso, i.volumen, f.nombre as fuente, ..., count(*) over () as total_filas
    from ingreso_agua i
    join fuente f on f.id_fuente = i.id_fuente
    ...
   where (p_desde is null or i.fecha_hora::date >= p_desde) and ...
   order by ...
   limit p_limite offset p_desplazamiento;
$$;
```

| Convención | Significado |
| --- | --- |
| `api_<tabla>_listar` | `SELECT` con `JOIN`, filtros, orden y paginación |
| `api_<tabla>_crear` | `INSERT … RETURNING id` → devuelve el id nuevo |
| `api_<tabla>_actualizar` | `UPDATE … WHERE id = … RETURNING id` → `null` si el registro no existe |
| `api_<tabla>_eliminar` | `DELETE … WHERE id = … RETURNING id` |
| `api_<tabla>_resumen`, `api_dashboard_*` | Agregados (`COUNT`, `SUM`, `AVG`, `GROUP BY`) y vistas |
| Parámetros `p_<columna>` | El JSON de la petición usa los mismos nombres |

Los endpoints son `SECURITY DEFINER` y el rol de la API (`anon`) solo tiene `EXECUTE` sobre ellos: la clave
publishable **no puede** leer ni modificar las tablas directamente. La página **Administración → Endpoints SQL**
lista los 80 endpoints leyendo el catálogo de PostgreSQL (`pg_proc`), con sus parámetros, su código SQL y un
botón para probar las consultas.

## Módulos

| Módulo | Qué hace |
| --- | --- |
| **Dashboard** | KPIs del periodo (`api_dashboard_kpis`), ingreso vs. distribución acumulados, nivel de depósitos, ingresos por fuente, distribución por sector, incidentes por tipo, sectores que reciben agua hoy e incidentes abiertos |
| **Depósitos** | Tanques animados con su nivel; balance acumulado; línea de tiempo de movimientos; CRUD |
| **Ingresos / Traslados / Distribución** | Tablas con filtros, orden y paginación en el servidor; totales; exportación CSV; CRUD con aviso de stock/capacidad |
| **Incidentes** | Tablero Kanban (arrastrar para cambiar de estado, con actualización optimista) y vista de tabla; ubicación en depósito **o** sector |
| **Sectores y localidades** | Vista maestro-detalle: responsable, estadísticas, horarios y CRUD de localidades |
| **Horarios** | Calendario semanal por sector; clic en una celda para crear o editar |
| **Fuentes / Catálogos** | CRUD genérico con búsqueda y activar/desactivar en línea |
| **Usuarios** | Alta con contraseña hasheada en la BD, edición, cambio de contraseña, activar/desactivar |
| **Reportes** | Vistas SQL (balance de depósitos, sectores, fuentes) con totales, CSV y la consulta SQL visible |
| **Endpoints SQL** | Catálogo de los endpoints con su código SQL y prueba en vivo |
| **Diagnóstico** | Verificación de la conexión, de los scripts y de que no haya acceso directo a las tablas |

Todo se actualiza **en vivo**: un trigger (`trg_notificar_cambio`) avisa por Supabase Realtime qué tabla
cambió y la app vuelve a pedir esos datos a los endpoints. Si otra persona registra un ingreso, el nivel de
los depósitos cambia en todas las pantallas abiertas. El indicador "En vivo" aparece en el encabezado.

## Conceptos de bases de datos que se ven en la app

| Concepto | Dónde |
| --- | --- |
| `SELECT` con `JOIN` / `LEFT JOIN` | Todos los `api_*_listar`; `deposito` unido dos veces (origen y destino) en `api_traslado_interno_listar` y `usuario` dos veces en `api_incidente_listar` |
| `WHERE`, `ILIKE`, `OR`, `IN` | Filtros opcionales `(p_x is null or columna = p_x)` y búsquedas en incidentes y usuarios |
| `ORDER BY` dinámico + `LIMIT/OFFSET` | Paginación en el servidor; el orden se elige con `CASE WHEN p_orden = …` |
| Funciones de ventana | `COUNT(*) OVER ()` devuelve el total de filas junto con la página |
| `UNION ALL` | `api_deposito_movimientos`: ingresos, traslados y distribución en una sola línea de tiempo |
| `GROUP BY`, `SUM`, `COUNT`, `AVG` | `api_dashboard_*`, `api_*_resumen` y las vistas |
| `WITH` (CTE) y subconsultas | `api_dashboard_kpis` |
| `INSERT` / `UPDATE` / `DELETE … RETURNING` | Endpoints `_crear`, `_actualizar` y `_eliminar` de cada tabla |
| Vistas | `v_deposito_estado`, `v_movimiento_diario`, `v_resumen_sector`, `v_resumen_fuente` |
| Funciones SQL y PL/pgSQL | Los 80 endpoints `api_*` |
| Catálogo del sistema | `api_diagnostico_*` consulta `pg_proc`, `pg_class`, `pg_trigger`… |
| Triggers | Ingresos, traslados y distribución actualizan el stock; rechazan stock negativo o exceso de capacidad |
| Restricciones | `CHECK`, `UNIQUE` y llaves foráneas: los errores se muestran con mensajes claros |
| Seguridad | `SECURITY DEFINER` + `GRANT EXECUTE`/`REVOKE`, RLS sin acceso directo a tablas, bcrypt con `pgcrypto` (el hash nunca sale de la BD) |
| Transacciones | Cada trigger corre en la misma transacción que el movimiento: si falla, no se guarda nada |

## Roles y permisos

| Rol | Ve | Puede registrar/editar |
| --- | --- | --- |
| Administrador de abastecimiento | Todo | Todo |
| Supervisor de operaciones | Operación, infraestructura, reportes | Ingresos, traslados, distribución, incidentes |
| Responsable de sector | Distribución, incidentes, sectores, horarios, depósitos, reportes | Distribución, incidentes |
| Operador de planta | Ingresos, traslados, depósitos, fuentes, incidentes, reportes | Ingresos, traslados, incidentes |

Los permisos se definen en `src/auth/permissions.js`.

## MCP de Supabase (para trabajar con Claude Code)

El archivo `.mcp.json` registra el servidor MCP de Supabase del proyecto. Para activarlo, abre Claude
Code en esta carpeta, ejecuta `/mcp` y autentícate con tu cuenta de Supabase. Así Claude puede consultar
el esquema, ejecutar SQL y revisar los registros del proyecto directamente.

## Nota de seguridad

La clave publishable solo puede ejecutar los endpoints; no tiene acceso directo a ninguna tabla. Los
permisos por rol (qué módulos ve y edita cada usuario) se aplican en la interfaz, porque el login es
propio (tabla `usuario`): cualquiera con la clave podría llamar a un endpoint de escritura. Es un esquema
adecuado para un proyecto académico; en producción se usaría Supabase Auth y cada endpoint verificaría el
rol del usuario que lo llama.
