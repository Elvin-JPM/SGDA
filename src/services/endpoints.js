import { api } from '@/lib/api'

/** Endpoints publicados con sus parámetros y su código SQL (página Endpoints SQL). */
export const listarEndpoints = () => api('api_endpoint_listar')
