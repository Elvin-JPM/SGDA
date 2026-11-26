import { useCallback, useState } from 'react'

/** Estado de una tabla paginada y ordenable en el servidor. */
export function useTableState({ sortKey, asc = false, pageSize = 10 }) {
  const [estado, setEstado] = useState({ page: 1, pageSize, sortKey, asc })

  const setPage = useCallback((page) => setEstado((e) => ({ ...e, page })), [])
  const setPageSize = useCallback((size) => setEstado((e) => ({ ...e, pageSize: size, page: 1 })), [])
  const reiniciar = useCallback(() => setEstado((e) => ({ ...e, page: 1 })), [])
  const ordenar = useCallback(
    (key) =>
      setEstado((e) => ({
        ...e,
        page: 1,
        sortKey: key,
        asc: e.sortKey === key ? !e.asc : false,
      })),
    [],
  )

  return { ...estado, setPage, setPageSize, ordenar, reiniciar }
}
