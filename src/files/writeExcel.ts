import ExcelJS from 'exceljs'
import { categories, isAmount, isQuantity, lineAmount, shop, statuses, totals, type Order } from '../model'
import { blankOrder, fieldValue, lineHeaders, maxLines, numeric, sections } from './fields'

const ink = '21242B'
const accent = 'A71421'
const moneyFormat = '#,##0.00'
const lastRow = 6 + maxLines

function style(cell: ExcelJS.Cell, color = ink, fill = '', bold = false, size = 11) {
  cell.font = { name: 'Helvetica Neue', color: { argb: 'FF' + color }, bold, size }
  if (fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + fill } }
  cell.alignment = { vertical: 'middle', wrapText: true, indent: 1 }
}

function createSheet(book: ExcelJS.Workbook, name: string, widths: number[], hint: string) {
  const sheet = book.addWorksheet(name, {
    views: [{ showGridLines: false, state: 'frozen', ySplit: name === 'Trabajos' ? 6 : 3 }],
    pageSetup: {
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      orientation: name === 'Trabajos' ? 'landscape' : 'portrait',
    },
  })
  sheet.columns = widths.map((width) => ({ width }))
  sheet.getRow(1).height = 6
  sheet.getRow(2).height = 26
  sheet.getRow(3).height = 21
  sheet.getRow(4).height = 6
  sheet.getRow(5).height = 39
  const title = sheet.getCell('B2')
  title.value = shop.name
  style(title, accent, '', true, 15)
  sheet.getCell('C2').value = 'Orden de trabajo para uso interno'
  style(sheet.getCell('C2'), ink, '', true, 14)
  sheet.getCell('B3').value = name
  style(sheet.getCell('B3'), ink, '', true)
  sheet.getCell('C3').value = shop.phones.join(' / ')
  style(sheet.getCell('C3'))
  for (let i = 2; i <= widths.length; i++) {
    sheet.getRow(2).getCell(i).border = { bottom: { style: 'thin', color: { argb: 'FF' + accent } } }
  }
  sheet.mergeCells(5, 2, 5, widths.length)
  sheet.getCell('B5').value = hint
  style(sheet.getCell('B5'), ink, 'F0F2F5')
  return sheet
}

function heading(row: ExcelJS.Row, labels: string[]) {
  row.height = 31
  row.getCell(1).value = 'x'
  row.getCell(1).font = { color: { argb: 'FFD2D5DA' } }
  labels.forEach((label, i) => {
    const cell = row.getCell(i + 2)
    cell.value = label
    style(cell, 'FFFFFF', ink, true)
  })
}

function input(cell: ExcelJS.Cell, value: string, kind = 'text') {
  style(cell, '163D79', 'FFF4D5')
  cell.border = { bottom: { style: 'thin', color: { argb: 'FFE6E0D3' } } }
  cell.value = value || null
  cell.numFmt = '@'
  if (kind === 'date') {
    cell.numFmt = 'dd/mm/yyyy'
    if (value) cell.value = new Date(value + 'T00:00:00Z')
  } else if (kind === 'money' || kind === 'quantity') {
    cell.numFmt = kind === 'money' ? moneyFormat : 'General'
    if (kind === 'money' ? isAmount(value) : isQuantity(value)) cell.value = numeric(value)
    cell.alignment = { ...cell.alignment, horizontal: 'right' }
    cell.dataValidation = {
      type: 'decimal',
      operator: kind === 'money' ? 'greaterThanOrEqual' : 'greaterThan',
      formulae: [0],
      allowBlank: true,
      showErrorMessage: true,
      error: kind === 'money' ? 'Escribe un monto de cero o más.' : 'La cantidad debe ser mayor que cero.',
    }
  } else if (kind === 'inventory' || kind === 'category') {
    const choices = kind === 'inventory' ? statuses : categories
    cell.dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"' + choices.join(',') + '"'],
      showErrorMessage: true,
      error: 'Elige una opción de la lista o deja la celda vacía.',
    }
  }
}

function rowHeight(text: string, width: number) {
  const lines = text
    .split('\n')
    .reduce((count, line) => count + Math.max(1, Math.ceil(line.length / width)), 0)
  return Math.min(408, 9 + 16 * lines)
}

function writeOrderSheet(book: ExcelJS.Workbook, order: Order) {
  const main = createSheet(
    book,
    'Orden',
    [2, 34, 61],
    'Completa las celdas amarillas y añade cada servicio o repuesto en la hoja Trabajos. Puedes dejar datos en blanco e importar la orden en ESAB App para terminarla.',
  )
  let r = 6
  const discounts = { discount: '', advance: '' }
  for (const section of sections) {
    const inventory = section.fields[0].kind === 'inventory'
    heading(main.getRow(r++), [
      section.title,
      inventory ? 'Deja en blanco lo que falta revisar' : 'Datos de la orden',
    ])
    for (const field of section.fields) {
      const value = fieldValue(order, field)
      const row = main.getRow(r++)
      row.height = rowHeight(value, 46)
      row.getCell(2).value = field.label
      style(row.getCell(2))
      const cell = row.getCell(3)
      input(cell, value, field.kind)
      if (field.kind === 'money' && (field.key === 'advance' || field.key === 'discount')) {
        discounts[field.key] = cell.address
      }
    }
  }
  const totalsRow = r
  heading(main.getRow(r++), ['Resumen de cobro', 'Se suman las filas con cantidad y precio'])
  const sums = totals(order)
  function summary(label: string, formula: string, result: number, key = false) {
    const row = main.getRow(r++)
    row.height = 24
    row.getCell(2).value = label
    const cell = row.getCell(3)
    cell.value = { formula, result }
    cell.numFmt = moneyFormat
    for (const c of [row.getCell(2), cell]) style(c, ink, key ? 'FBE8EA' : 'F0F2F5', key)
    cell.alignment = { ...cell.alignment, horizontal: 'right' }
    return cell.address
  }
  for (const category of categories) {
    const formula = 'SUMIF(Trabajos!$B$7:$B$' + lastRow + ',B' + r + ',Trabajos!$G$7:$G$' + lastRow + ')'
    summary(category, formula, sums.byCategory[category])
  }
  const gross = summary('Bruto (Bs)', 'SUM(C' + (totalsRow + 1) + ':C' + (r - 1) + ')', sums.gross)
  const total = summary('Total (Bs)', gross + '-' + discounts.discount, sums.total, true)
  summary('Saldo (Bs)', total + '-' + discounts.advance, sums.balance, true)
}

function writeLinesSheet(book: ExcelJS.Workbook, order: Order) {
  const jobs = createSheet(
    book,
    'Trabajos',
    [2, 23, 48, 15, 20, 20, 19],
    'Elige una categoría por fila. Escribe la cantidad y el precio de venta en bolivianos. El costo unitario es opcional y solo lo ve el taller. El resumen está al final de la hoja Orden.',
  )
  heading(jobs.getRow(6), lineHeaders)
  jobs.autoFilter = 'B6:G' + lastRow
  for (let i = 7; i <= lastRow; i++) {
    const row = jobs.getRow(i)
    const line = order.lines[i - 7]
    row.height = rowHeight(line?.description ?? '', 36)
    input(row.getCell(2), line?.category ?? '', 'category')
    input(row.getCell(3), line?.description ?? '')
    input(row.getCell(4), line?.quantity ?? '', 'quantity')
    input(row.getCell(5), line?.price ?? '', 'money')
    input(row.getCell(6), line?.cost ?? '', 'money')
    const cell = row.getCell(7)
    const formula =
      'IF(COUNTA(B' +
      i +
      ':F' +
      i +
      ')=0,"",IF(OR(B' +
      i +
      '="",COUNT(D' +
      i +
      ':E' +
      i +
      ')<>2),"Revisar",ROUND(D' +
      i +
      '*E' +
      i +
      ',2)))'
    const result = !line
      ? ''
      : isQuantity(line.quantity) && isAmount(line.price)
        ? lineAmount(line)
        : 'Revisar'
    cell.value = { formula, result }
    style(cell, ink, 'F0F2F5')
    cell.numFmt = moneyFormat
    cell.alignment = { ...cell.alignment, horizontal: 'right' }
  }
  jobs.pageSetup.printArea = 'B2:G' + Math.max(27, order.lines.length + 6)
}

export async function writeExcel(order = blankOrder()) {
  const book = new ExcelJS.Workbook()
  book.creator = 'ESAB App'
  book.calcProperties.fullCalcOnLoad = true
  writeOrderSheet(book, order)
  writeLinesSheet(book, order)
  const bytes = await book.xlsx.writeBuffer()
  return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
