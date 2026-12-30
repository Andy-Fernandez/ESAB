import type { Order } from './model'
import { maxSize, validateForExport } from './files/fields'
import { readCsv, writeCsv } from './files/csv'

type Format = 'xlsx' | 'csv'

// Se carga ExcelJS solo al usar un libro de Excel.
export async function importOrder(file: File): Promise<Order> {
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Elige un archivo de Excel (.xlsx) o CSV (.csv).')
  if (!file.size) throw new Error('El archivo está vacío. Selecciona una orden de Excel o CSV.')
  if (file.size > maxSize) throw new Error('El archivo supera los 2 MB. Usa una sola orden por archivo.')
  const data = await file.arrayBuffer()
  const order = /\.csv$/i.test(file.name)
    ? readCsv(data)
    : await (await import('./files/readExcel')).readExcel(data)
  order.demo = /^DEMO-/i.test(order.number)
  return order
}

async function makeFile(format: Format, order?: Order) {
  if (order) validateForExport(order)
  const file =
    format === 'csv' ? writeCsv(order) : await (await import('./files/writeExcel')).writeExcel(order)
  if (file.size > maxSize)
    throw new Error('Esta orden supera los 2 MB. Reduce la cantidad de texto para poder reabrirla.')
  return file
}

export async function exportOrder(order: Order, format: Format): Promise<Blob> {
  return makeFile(format, order)
}

export async function exportTemplate(format: Format): Promise<Blob> {
  return makeFile(format)
}
