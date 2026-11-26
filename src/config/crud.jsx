import { CircleDashed, Flag, Mountain, ShieldCheck, Tags, Truck } from 'lucide-react'
import { z } from 'zod'
import { texto, textoOpcional } from '@/lib/schemas'
import { estadosIncidente, fuentes, mediosTransporte, prioridades, roles, tiposIncidente } from '@/services/crud'

/**
 * Configuración de las tablas que usan el CRUD genérico (components/CrudTable).
 * Cada entrada define sus endpoints (servicio), columnas, campos del
 * formulario y validación Zod equivalente a las restricciones del DDL.
 */

const descripcion = (f) => <span className="text-fg-2">{f.descripcion ?? '—'}</span>
const nombre = (f) => <span className="font-medium">{f.nombre}</span>

export const CONFIG_FUENTE = {
  tabla: 'fuente',
  servicio: fuentes,
  pk: 'id_fuente',
  singular: 'Fuente',
  genero: 'a',
  icon: Mountain,
  campoActivo: 'activa',
  buscarEn: ['nombre', 'ubicacion'],
  columnas: [
    { key: 'nombre', header: 'Nombre', cell: nombre },
    { key: 'ubicacion', header: 'Ubicación', cell: (f) => <span className="text-fg-2">{f.ubicacion ?? '—'}</span> },
  ],
  campos: [
    { name: 'nombre', label: 'Nombre', required: true, max: 100, placeholder: 'Represa …' },
    { name: 'ubicacion', label: 'Ubicación', max: 200 },
    { name: 'activa', label: 'Fuente activa', tipo: 'switch', descripcion: 'Las fuentes inactivas no aparecen al registrar ingresos.' },
  ],
  schema: z.object({ nombre: texto('El nombre', 100), ubicacion: textoOpcional(200), activa: z.boolean() }),
  valoresIniciales: (f) => (f ? { nombre: f.nombre, ubicacion: f.ubicacion ?? '', activa: f.activa } : { nombre: '', ubicacion: '', activa: true }),
}

export const CATALOGOS = [
  {
    tabla: 'rol',
    servicio: roles,
    pk: 'id_rol',
    singular: 'Rol',
    titulo: 'Roles',
    icon: ShieldCheck,
    buscarEn: ['nombre', 'descripcion'],
    columnas: [
      { key: 'nombre', header: 'Nombre', cell: nombre },
      { key: 'descripcion', header: 'Descripción', cell: descripcion },
    ],
    campos: [
      { name: 'nombre', label: 'Nombre', required: true, max: 50 },
      { name: 'descripcion', label: 'Descripción', tipo: 'textarea', max: 200 },
    ],
    schema: z.object({ nombre: texto('El nombre', 50), descripcion: textoOpcional(200) }),
    valoresIniciales: (f) => ({ nombre: f?.nombre ?? '', descripcion: f?.descripcion ?? '' }),
  },
  {
    tabla: 'tipo_incidente',
    servicio: tiposIncidente,
    pk: 'id_tipo_incidente',
    singular: 'Tipo de incidente',
    titulo: 'Tipos de incidente',
    icon: Tags,
    columnas: [{ key: 'nombre', header: 'Nombre', cell: nombre }],
    campos: [{ name: 'nombre', label: 'Nombre', required: true, max: 40 }],
    schema: z.object({ nombre: texto('El nombre', 40) }),
    valoresIniciales: (f) => ({ nombre: f?.nombre ?? '' }),
  },
  {
    tabla: 'prioridad',
    servicio: prioridades,
    pk: 'id_prioridad',
    singular: 'Prioridad',
    titulo: 'Prioridades',
    genero: 'a',
    icon: Flag,
    columnas: [{ key: 'nombre', header: 'Nombre', cell: nombre }],
    campos: [{ name: 'nombre', label: 'Nombre', required: true, max: 20 }],
    schema: z.object({ nombre: texto('El nombre', 20) }),
    valoresIniciales: (f) => ({ nombre: f?.nombre ?? '' }),
  },
  {
    tabla: 'estado_incidente',
    servicio: estadosIncidente,
    pk: 'id_estado',
    singular: 'Estado de incidente',
    titulo: 'Estados de incidente',
    icon: CircleDashed,
    columnas: [{ key: 'nombre', header: 'Nombre', cell: nombre }],
    campos: [{ name: 'nombre', label: 'Nombre', required: true, max: 30 }],
    schema: z.object({ nombre: texto('El nombre', 30) }),
    valoresIniciales: (f) => ({ nombre: f?.nombre ?? '' }),
  },
  {
    tabla: 'medio_transporte',
    servicio: mediosTransporte,
    pk: 'id_medio_transporte',
    singular: 'Medio de transporte',
    titulo: 'Medios de transporte',
    icon: Truck,
    campoActivo: 'activo',
    buscarEn: ['nombre', 'descripcion'],
    columnas: [
      { key: 'nombre', header: 'Nombre', cell: nombre },
      { key: 'descripcion', header: 'Descripción', cell: descripcion },
    ],
    campos: [
      { name: 'nombre', label: 'Nombre', required: true, max: 100 },
      { name: 'descripcion', label: 'Descripción', tipo: 'textarea', max: 200 },
      { name: 'activo', label: 'Medio activo', tipo: 'switch' },
    ],
    schema: z.object({ nombre: texto('El nombre', 100), descripcion: textoOpcional(200), activo: z.boolean() }),
    valoresIniciales: (f) => (f ? { nombre: f.nombre, descripcion: f.descripcion ?? '', activo: f.activo } : { nombre: '', descripcion: '', activo: true }),
  },
]
