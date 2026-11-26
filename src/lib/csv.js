/**
 * Descarga un arreglo de objetos como CSV (compatible con Excel).
 * columnas: [{ header: 'Fecha', value: (fila) => fila.fecha }]
 */
export function descargarCsv(nombreArchivo, filas, columnas) {
  const escapar = (valor) => {
    if (valor === null || valor === undefined) return ''
    const texto = String(valor)
    return /[",;\n\r]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto
  }

  const lineas = [
    columnas.map((c) => escapar(c.header)).join(','),
    ...filas.map((fila) => columnas.map((c) => escapar(c.value(fila))).join(',')),
  ]

  // BOM para que Excel reconozca UTF-8 (tildes y ñ)
  const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo.endsWith('.csv') ? nombreArchivo : `${nombreArchivo}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
