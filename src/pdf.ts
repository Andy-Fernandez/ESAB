import { jsPDF } from 'jspdf'
import { autoTable, type UserOptions } from 'jspdf-autotable'
import {
  categories,
  inventoryItems,
  isAmount,
  isQuantity,
  lineAmount,
  money,
  orderErrors,
  shop,
  totals,
  type Order,
} from './model'

type Audience = 'client' | 'internal'

const ink = '#191D24'
const muted = '#46505C'
const accent = '#B91C26'
const wash = '#F0F2F4'
const rule = '#CCD1D8'

function date(value: string) {
  return value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1')
}

// La fuente estándar de PDF admite las tildes españolas en WinAnsi.
function text(value: string) {
  return (
    value
      .normalize('NFC')
      .trim()
      .replace(/\r\n?/g, '\n')
      .replace(/[\t\u00a0\u202f]/g, ' ')
      .replace(/[–—]/g, '-')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[^\n -~\u00a0-\u00ff]/gu, '?') || '-'
  )
}

function amount(value: string) {
  if (!value.trim()) return money(0)
  return isAmount(value) ? money(Number(value.replace(',', '.'))) : 'Revisar'
}

async function loadLogo() {
  const response = await fetch(import.meta.env.BASE_URL + 'esab.jpg')
  if (!response.ok) throw new Error('No se pudo cargar el logo de ESAB.')
  return new Uint8Array(await response.arrayBuffer())
}

export async function exportPdf(order: Order, audience: Audience, logoDataUrl?: string): Promise<Blob> {
  const logo = logoDataUrl ?? (await loadLogo())
  const doc = new jsPDF({ format: 'a4', unit: 'pt', compress: true, putOnlyUsedFonts: true })
  const internal = audience === 'internal'
  const copy = internal ? 'USO INTERNO' : 'COPIA DEL CLIENTE'
  const draft = internal && orderErrors(order).length > 0
  const number = text(order.number).replace(/\n/g, ' ')
  const margin = { top: 96, bottom: 44, left: 34, right: 34 }
  const width = doc.internal.pageSize.getWidth() - margin.left - margin.right
  const right = margin.left + width
  const bottom = doc.internal.pageSize.getHeight() - margin.bottom
  const summary = totals(order)
  let y = margin.top
  doc.setProperties({ title: `Orden de trabajo ${number} - ${copy}`, author: shop.name })

  function reserve(height: number) {
    if (y + height <= doc.internal.pageSize.getHeight() - margin.bottom) return
    doc.addPage()
    y = margin.top
  }

  function table({ styles, ...options }: UserOptions) {
    autoTable(doc, {
      theme: 'plain',
      margin,
      startY: y,
      rowPageBreak: 'avoid',
      styles: { fontSize: 10, cellPadding: 3, textColor: ink, valign: 'middle', ...styles },
      ...options,
    })
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
  }

  function heading(label: string, keep: number) {
    reserve(keep + 24)
    doc.setFillColor(accent).rect(margin.left, y + 8, 3, 11, 'F')
    doc.setTextColor(ink).setFont('helvetica', 'bold').setFontSize(11.5)
    doc.text(label, margin.left + 9, y + 17)
    y += 24
  }

  function fields(labels: string[], values: string[], widths: number[]) {
    reserve(31)
    table({
      head: [labels],
      body: [values.map(text)],
      showHead: 'firstPage',
      headStyles: {
        fontSize: 8.5,
        fontStyle: 'normal',
        textColor: muted,
        cellPadding: { top: 4, left: 3 },
      },
      bodyStyles: {
        fontStyle: 'bold',
        fontSize: 10.5,
        cellPadding: { top: 1, left: 3, bottom: 4, right: 4 },
      },
      columnStyles: Object.fromEntries(widths.map((cellWidth, i) => [i, { cellWidth }])),
    })
  }

  function notes(rows: string[][]) {
    const body = rows.filter(([, value]) => value.trim()).map(([label, value]) => [label, text(value)])
    if (!body.length) return
    table({
      body,
      styles: { cellPadding: { top: 2, bottom: 2, left: 3, right: 3 } },
      columnStyles: {
        0: { cellWidth: 99, textColor: muted, fontSize: 9, fontStyle: 'bold', valign: 'top' },
      },
    })
  }

  const ref = `N.º ${number}`
  const refWidth = doc.setFont('helvetica', 'bold').setFontSize(14).getTextWidth(ref)
  if (refWidth > 245) notes([['N.º de orden', number]])
  fields(['Cliente', 'Celular', 'Placa'], [order.client, order.phone, order.plate], [236, 148])
  fields(
    ['Marca y modelo', 'Color', 'Kilometraje (km)', 'Próx. mant. (km)'],
    [order.vehicle, order.color, order.mileage, order.nextMileage],
    [188, 113, 105],
  )
  doc.setDrawColor(rule).setLineWidth(0.6).line(margin.left, y, right, y)
  y += 4
  notes([
    ['Solicitud', order.request],
    ['Observaciones', order.observations],
  ])

  heading('Inventario de recepción', 70)
  const inventory = inventoryItems.map((item) => [item, text(order.inventory[item] || 'Sin revisar')])
  const inventoryWidths = [80, 52, 81, 52, 64, 52, 94]
  table({
    body: [0, 4, 8, 12].map((i) => inventory.slice(i, i + 4).flat()),
    styles: { fontSize: 9, cellPadding: 3, lineColor: rule },
    alternateRowStyles: { fillColor: wash },
    columnStyles: Object.fromEntries(inventoryWidths.map((cellWidth, i) => [i, { cellWidth }])),
    didParseCell: ({ cell, column }) => {
      if (column.index % 2 === 0) return
      cell.styles.halign = 'right'
      if (column.index < 7) cell.styles.lineWidth = { right: 0.7 }
      if (cell.raw === 'Sin revisar') cell.styles.textColor = muted
      else cell.styles.fontStyle = 'bold'
    },
  })
  notes([['Otros', order.otherInventory]])

  // Construir cada fila explícitamente. Al cliente nunca se le adjuntan los datos privados.
  const lines = categories.flatMap((category) => order.lines.filter((line) => line.category === category))
  const rows = lines.map((line) => [
    line.category,
    text(line.description),
    text(line.quantity.replace('.', ',')),
    line.price ? amount(line.price) : '-',
    isAmount(line.price) && isQuantity(line.quantity) ? money(lineAmount(line)) : '-',
    ...(internal ? [line.cost ? amount(line.cost) : '-'] : []),
  ])
  heading('Trabajos y repuestos', 50)
  table({
    head: [
      ['Grupo', 'Descripción', 'Cant.', 'Precio unit.', 'Importe', ...(internal ? ['Costo unit.'] : [])],
    ],
    body: rows.length ? rows : [[{ content: 'Sin conceptos registrados', colSpan: internal ? 6 : 5 }]],
    headStyles: { fillColor: ink, textColor: '#FFFFFF', fontStyle: 'bold', fontSize: 9 },
    styles: { cellPadding: 5, fontSize: 9.5 },
    alternateRowStyles: { fillColor: '#F5F6F7' },
    didParseCell: ({ column, cell }) => {
      if (column.index >= 2) cell.styles.halign = 'right'
    },
    columnStyles: {
      0: { cellWidth: 81, textColor: muted },
      2: { cellWidth: 47 },
      3: { cellWidth: 83 },
      4: { cellWidth: 89, fontStyle: 'bold' },
      5: { cellWidth: 82, textColor: muted },
    },
  })
  y += 5

  const charges = [
    ['Importe bruto', money(summary.gross)],
    ['Descuento', amount(order.discount)],
    ['Total', money(summary.total)],
    ['Anticipo', amount(order.advance)],
    ['Saldo', money(summary.balance)],
  ]
  const groups = categories.map((group) => [
    `Subtotal de ${group.toLowerCase()}`,
    money(summary.byCategory[group]),
  ])
  table({
    pageBreak: 'avoid',
    body: charges.map(([label, value], i) => [...(groups[i] ?? ['', '']), '', label, value]),
    styles: { cellPadding: { top: 2.5, bottom: 2.5, left: 5, right: 5 }, fontSize: 10 },
    columnStyles: {
      0: { textColor: muted },
      1: { halign: 'right', cellWidth: 122 },
      2: { cellWidth: 23 },
      3: { cellWidth: 111 },
      4: { halign: 'right', cellWidth: 136 },
    },
    didParseCell: ({ row, column, cell }) => {
      if (column.index < 3) return
      if (row.index === 2 || row.index === 4) cell.styles.fontStyle = 'bold'
      if (row.index === 4) Object.assign(cell.styles, { fillColor: wash, fontSize: 12 })
    },
  })

  // Reservar el espacio antes de componer la entrega evita una página solo de firmas.
  margin.bottom += 52
  heading('Entrega', 98)
  fields(
    ['Recibido por', 'Autorizado por', 'Forma de pago'],
    [order.receivedBy, order.authorizedBy, order.payment],
    [186, 186],
  )
  fields(
    ['Entrega prevista', 'Fecha de entrega'],
    [date(order.expectedDate), date(order.deliveryDate)],
    [186],
  )
  notes([
    ['Garantía', order.warranty],
    ['Recomendación', order.recommendation],
  ])
  if (internal) {
    const privateRows = [
      ['Mecánico', order.mechanic],
      ['Diagnóstico', order.diagnosis],
      ['Control final', order.control],
      ['Notas privadas', order.notes],
    ]
    if (privateRows.some(([, value]) => value.trim())) {
      heading('Uso interno', 64)
      notes(privateRows)
    }
  }

  doc.setTextColor(ink).setFont('helvetica', 'normal').setFontSize(10)
  doc.setDrawColor(muted).setLineWidth(0.6)
  for (const [i, label] of ['Firma del taller', 'Firma del propietario'].entries()) {
    const center = margin.left + width * (i ? 0.75 : 0.25)
    doc.line(center - 90, bottom - 18, center + 90, bottom - 18)
    doc.text(label, center, bottom - 4, { align: 'center' })
  }

  // Se numeran las páginas después de que las tablas hayan resuelto sus saltos.
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.addImage(logo, 'JPEG', margin.left, 25, 114, 38, 'esab')
    doc.setFont('helvetica', 'bold').setTextColor(ink).setFontSize(20)
    doc.text('Orden de trabajo', 162, 42)
    doc.setTextColor(accent).setFontSize(9.5)
    doc.text([copy, order.demo && 'EJEMPLO', draft && 'BORRADOR'].filter(Boolean).join('   /   '), 162, 60)
    doc.setTextColor(ink).setFontSize(Math.min(14, (14 * 204) / refWidth))
    if (refWidth <= 245) doc.text(ref, right, 42, { align: 'right' })
    doc.setFont('helvetica', 'normal').setFontSize(10)
    doc.text(`Ingreso   ${date(order.date) || '-'}`, right, 60, { align: 'right' })
    doc.setTextColor(muted).setFontSize(9)
    doc.text(`${shop.name}    /    ${shop.address}`, margin.left, 80)
    doc.text(`Tel. ${shop.phones.join('   /   ')}`, right, 80, { align: 'right' })
    doc.setDrawColor(accent).setLineWidth(1.4).line(margin.left, 89, right, 89)
    doc
      .setDrawColor(rule)
      .setLineWidth(0.6)
      .line(margin.left, bottom + 12, right, bottom + 12)
    doc.text(`${shop.name}   /   ${copy}`, margin.left, bottom + 26)
    doc.text(`Página ${page} de ${pages}`, right, bottom + 26, { align: 'right' })
  }
  return doc.output('blob')
}
