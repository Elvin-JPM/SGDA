import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react'
import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import { EmptyState, Skeleton } from './Misc'

/**
 * Tabla de datos.
 * columns: [{ key, header, cell: (fila) => contenido, sortKey?, align?, className? }]
 * sort: { sortKey, asc } y onSort(key) para ordenar en el servidor (opcional).
 */
export function DataTable({
  columns,
  rows = [],
  rowKey,
  loading = false,
  fetching = false,
  sort,
  onSort,
  onRowClick,
  empty,
  className,
}) {
  const alinear = (a) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left')

  return (
    <div className={cn('scroll-thin overflow-x-auto', className)}>
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {columns.map((c) => {
              const activo = sort && c.sortKey && sort.sortKey === c.sortKey
              const Icono = activo ? (sort.asc ? ArrowUp : ArrowDown) : ChevronsUpDown
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={activo ? (sort.asc ? 'ascending' : 'descending') : undefined}
                  className={cn(
                    'sticky top-0 border-b border-border bg-surface-2 px-4 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase first:rounded-tl-xl last:rounded-tr-xl',
                    alinear(c.align),
                    c.headerClassName,
                  )}
                >
                  {c.sortKey && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(c.sortKey)}
                      className={cn('inline-flex cursor-pointer items-center gap-1 uppercase hover:text-fg', activo && 'text-fg')}
                    >
                      {c.header}
                      <Icono className={cn('size-3.5', !activo && 'opacity-50')} />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className={cn('transition-opacity', fetching && !loading && 'opacity-60')}>
          {loading
            ? Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>
                  {columns.map((c) => (
                    <td key={c.key} className="border-b border-border px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-36" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((fila) => (
                <tr
                  key={rowKey(fila)}
                  onClick={onRowClick ? () => onRowClick(fila) : undefined}
                  className={cn('group transition-colors hover:bg-surface-2/70', onRowClick && 'cursor-pointer')}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn('border-b border-border px-4 py-3 align-middle text-fg', alinear(c.align), c.className)}
                    >
                      {c.cell(fila)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && rows.length === 0 && (empty ?? <EmptyState title="Sin registros" description="No hay datos que coincidan con los filtros." />)}
    </div>
  )
}

/** Paginación: "Mostrando 1–10 de 48" + tamaño de página + anterior/siguiente */
export function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange, sizes = [10, 25, 50] }) {
  const paginas = Math.max(1, Math.ceil(total / pageSize))
  const desde = total === 0 ? 0 : (page - 1) * pageSize + 1
  const hasta = Math.min(page * pageSize, total)

  // Si la página quedó fuera de rango (por ejemplo, al eliminar el último
  // registro de la última página) se vuelve a la última página con datos.
  useEffect(() => {
    if (page > paginas) onPageChange(paginas)
  }, [page, paginas, onPageChange])

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-muted">
      <div className="flex items-center gap-3">
        <span className="tabular">
          Mostrando <b className="font-medium text-fg">{desde}–{hasta}</b> de <b className="font-medium text-fg">{total}</b>
        </span>
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 cursor-pointer rounded-lg border border-border bg-surface px-2 text-sm text-fg"
            aria-label="Filas por página"
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s} / pág.
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="flex items-center gap-1">
        <PagBtn disabled={page <= 1} onClick={() => onPageChange(page - 1)} label="Anterior">
          <ChevronLeft className="size-4" />
        </PagBtn>
        <span className="tabular px-2">
          {page} / {paginas}
        </span>
        <PagBtn disabled={page >= paginas} onClick={() => onPageChange(page + 1)} label="Siguiente">
          <ChevronRight className="size-4" />
        </PagBtn>
      </div>
    </div>
  )
}

function PagBtn({ children, label, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border bg-surface text-fg transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
      {...props}
    >
      {children}
    </button>
  )
}

/** Botones de acción por fila (editar/eliminar) que no disparan onRowClick */
export function RowActions({ children }) {
  return (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  )
}
