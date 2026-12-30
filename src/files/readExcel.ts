import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { categories, type Order } from '../model'
import { addLine, blankOrder, fields, lineHeaders, normalized, setField } from './fields'

class SizeError extends Error {
  constructor() {
    super('El Excel es demasiado grande al abrirlo. Copia una sola orden a la plantilla de ESAB.')
  }
}

// JSZip omite internalStream en sus tipos. Controlamos los bytes a medida que
// llegan, antes de construir las celdas o reservar toda la memoria del XML.
type StreamedEntry = JSZip.JSZipObject & {
  internalStream(type: 'uint8array'): JSZip.JSZipStreamHelper<Uint8Array>
}

async function loadWorkbook(data: ArrayBuffer) {
  const source = await JSZip.loadAsync(data)
  const clean = new JSZip()
  let remaining = 12 * 1024 * 1024
  const entries = source.file(
    /^xl\/(?:_rels\/workbook\.xml\.rels|(?:workbook|sharedStrings|styles|worksheets\/sheet\d+)\.xml)$/,
  )
  if (entries.length > 20) throw new SizeError()
  for (const entry of entries) {
    const stream = (entry as StreamedEntry).internalStream('uint8array')
    const bytes = await new Promise<Uint8Array>((resolve, reject) => {
      stream.on('data', (chunk) => {
        remaining -= chunk.byteLength
        if (remaining < 0) {
          stream.pause()
          reject(new SizeError())
        }
      })
      stream.accumulate().then(resolve, reject)
    })
    let xml = new TextDecoder().decode(bytes)
    // El modelo original usa el prefijo x: en vez del espacio de nombres
    // predeterminado que espera ExcelJS. Solo cambia la copia en memoria.
    if (xml.includes('xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"')) {
      xml = xml.replace(/(<\/?)x:/g, '$1').replace('xmlns:x=', 'xmlns=')
    }
    clean.file(entry.name, xml)
  }
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(await clean.generateAsync({ type: 'arraybuffer' }), {
    ignoreNodes: [
      'mergeCells',
      'dataValidations',
      'conditionalFormatting',
      'hyperlinks',
      'cols',
      'drawing',
    ],
  })
  return book
}

function text(cell: ExcelJS.Cell): string {
  const value = cell.value
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((part) => part.text).join('')
    if ('hyperlink' in value) return value.text
    throw new Error(
      cell.worksheet.name + ' ' + cell.address + '. Escribe el valor sin fórmulas ni errores de Excel.',
    )
  }
  if (typeof value === 'number' && /^0{2,15}$/.test(cell.numFmt)) {
    return String(value).padStart(cell.numFmt.length, '0')
  }
  return String(value)
}

function readOriginal(sheet: ExcelJS.Worksheet, order: Order) {
  const at = (addr: string) => text(sheet.getCell(addr))
  const ranges = [
    [15, 24],
    [27, 30],
    [33, 44],
  ]
  if (
    normalized(at('A5')) !== 'cliente' ||
    ranges.some(([start], i) => normalized(at('A' + (start - 1))) !== normalized(categories[i]))
  ) {
    throw new Error('La hoja Interna tiene otra estructura. Utiliza la plantilla de ESAB.')
  }
  for (const field of fields) {
    if (field.original) setField(order, field, at(field.original), 'Interna ' + field.original)
  }
  ranges.forEach(([start, end], i) => {
    for (let r = start; r <= end; r++) {
      const values = ['A', 'F', 'G', 'I'].map((column) => at(column + r))
      if (values.some((value) => value.trim()))
        addLine(order, [categories[i], ...values], 'Interna, fila ' + r)
    }
  })
}

function readTemplate(main: ExcelJS.Worksheet, jobs: ExcelJS.Worksheet, order: Order) {
  const known = new Map(fields.map((field) => [normalized(field.label), field]))
  const seen = new Set<string>()
  main.eachRow((row) => {
    const name = normalized(row.getCell(2).text)
    const field = known.get(name)
    if (!field) return
    if (seen.has(name))
      throw new Error('Orden, fila ' + row.number + '. El campo ' + field.label + ' está repetido.')
    seen.add(name)
    setField(order, field, text(row.getCell(3)), 'Orden, fila ' + row.number)
  })
  if (seen.size !== fields.length) {
    const missing = fields.find((field) => !seen.has(normalized(field.label)))
    throw new Error(
      'En la hoja Orden falta el campo «' + missing?.label + '». Usa los títulos de la plantilla.',
    )
  }
  const labels = lineHeaders.slice(0, 5)
  if (!labels.every((label, i) => normalized(jobs.getRow(6).getCell(i + 2).text) === normalized(label))) {
    throw new Error('Revisa los encabezados de la fila 6 de Trabajos. Conserva el orden de la plantilla.')
  }
  jobs.eachRow((row) => {
    if (row.number <= 6) return
    addLine(
      order,
      labels.map((_, i) => text(row.getCell(i + 2))),
      'Trabajos, fila ' + row.number,
    )
  })
}

export async function readExcel(data: ArrayBuffer) {
  let workbook: ExcelJS.Workbook
  try {
    workbook = await loadWorkbook(data)
  } catch (error) {
    if (error instanceof SizeError) throw error
    throw new Error(
      'No se pudo abrir el Excel. Comprueba que sea un archivo .xlsx válido y sin contraseña.',
    )
  }
  const order = blankOrder()
  const original = workbook.getWorksheet('Interna')
  const main = workbook.getWorksheet('Orden')
  const jobs = workbook.getWorksheet('Trabajos')
  if (main && jobs) readTemplate(main, jobs, order)
  else if (original) readOriginal(original, order)
  else throw new Error('Faltan las hojas Orden y Trabajos o la hoja Interna del Excel original.')
  return order
}
