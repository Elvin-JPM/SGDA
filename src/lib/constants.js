/**
 * IDs de catálogos usados por la lógica de la app.
 * Coinciden con los datos insertados inicialmente (Script de inserción).
 */
export const ROL = {
  ADMIN: 1,
  SUPERVISOR: 2,
  RESPONSABLE: 3,
  OPERADOR: 4,
}

export const ESTADO = {
  PENDIENTE: 1,
  EN_ATENCION: 2,
  RESUELTO: 3,
  CANCELADO: 4,
}

export const ESTADOS_ABIERTOS = [ESTADO.PENDIENTE, ESTADO.EN_ATENCION]

export const PRIORIDAD = {
  BAJA: 1,
  MEDIA: 2,
  ALTA: 3,
  CRITICA: 4,
}

/** Conteo de registros del script de inserción (para el diagnóstico). */
export const TABLAS = [
  { tabla: 'rol', pk: 'id_rol', esperado: 4, etiqueta: 'Rol' },
  { tabla: 'tipo_incidente', pk: 'id_tipo_incidente', esperado: 5, etiqueta: 'Tipo de incidente' },
  { tabla: 'prioridad', pk: 'id_prioridad', esperado: 4, etiqueta: 'Prioridad' },
  { tabla: 'estado_incidente', pk: 'id_estado', esperado: 4, etiqueta: 'Estado de incidente' },
  { tabla: 'medio_transporte', pk: 'id_medio_transporte', esperado: 5, etiqueta: 'Medio de transporte' },
  { tabla: 'fuente', pk: 'id_fuente', esperado: 5, etiqueta: 'Fuente' },
  { tabla: 'deposito', pk: 'id_deposito', esperado: 6, etiqueta: 'Depósito' },
  { tabla: 'usuario', pk: 'id_usuario', esperado: 13, etiqueta: 'Usuario' },
  { tabla: 'sector', pk: 'id_sector', esperado: 6, etiqueta: 'Sector' },
  { tabla: 'localidad', pk: 'id_localidad', esperado: 22, etiqueta: 'Localidad' },
  { tabla: 'horario_suministro', pk: 'id_horario', esperado: 9, etiqueta: 'Horario de suministro' },
  { tabla: 'ingreso_agua', pk: 'id_ingreso', esperado: 48, etiqueta: 'Ingreso de agua' },
  { tabla: 'traslado_interno', pk: 'id_traslado', esperado: 33, etiqueta: 'Traslado interno' },
  { tabla: 'distribucion', pk: 'id_distribucion', esperado: 54, etiqueta: 'Distribución' },
  { tabla: 'incidente', pk: 'id_incidente', esperado: 36, etiqueta: 'Incidente' },
]
