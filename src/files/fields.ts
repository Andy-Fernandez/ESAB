import {
  categories,
  inventoryItems,
  isAmount,
  isQuantity,
  newLine,
  newOrder,
  statuses,
  type Line,
  type Order,
} from '../model'

export const maxLines = 500
export const maxSize = 2 * 1024 * 1024

type Key = Exclude<keyof Order, 'id' | 'inventory' | 'lines' | 'updatedAt' | 'demo' | 'sample'>
type Field = { label: string; original?: string } & (
  { key: Key; kind?: 'date' | 'money' } | { kind: 'inventory' }
)

// Los nombres de campo constituyen el contrato de intercambio. La última
// columna ubica cada valor en el modelo anterior de dos hojas del taller.
export const sections: { title: string; fields: Field[] }[] = [
  {
    title: 'Recepción',
    fields: [
      { key: 'number', label: 'Número de orden', original: 'H1' },
      { key: 'date', label: 'Ingreso', kind: 'date', original: 'B4' },
      { key: 'client', label: 'Cliente', original: 'B5' },
      { key: 'phone', label: 'Celular', original: 'B6' },
      { key: 'plate', label: 'Placa', original: 'B7' },
      { key: 'vehicle', label: 'Marca y modelo', original: 'B8' },
      { key: 'color', label: 'Color', original: 'B9' },
      { key: 'mileage', label: 'Kilometraje', original: 'B10' },
      { key: 'nextMileage', label: 'Próximo mantenimiento (km)', original: 'B11' },
      { key: 'observations', label: 'Observaciones', original: 'B12' },
      { key: 'request', label: 'Solicitud', original: 'B13' },
    ],
  },
  {
    title: 'Inventario',
    fields: [
      ...inventoryItems.map((label, i) => ({
        label,
        kind: 'inventory' as const,
        original: (i % 2 ? 'H' : 'F') + (4 + Math.floor(i / 2)),
      })),
      { key: 'otherInventory', label: 'Detalle de otros' },
    ],
  },
  {
    title: 'Cobro y entrega',
    fields: [
      { key: 'receivedBy', label: 'Recibido por', original: 'B46' },
      { key: 'expectedDate', label: 'Entrega prevista', kind: 'date', original: 'B47' },
      { key: 'authorizedBy', label: 'Autorizado por', original: 'B48' },
      { key: 'deliveryDate', label: 'Fecha de entrega', kind: 'date', original: 'B49' },
      { key: 'payment', label: 'Forma de pago', original: 'B50' },
      { key: 'warranty', label: 'Garantía', original: 'B51' },
      { key: 'recommendation', label: 'Recomendación', original: 'B52' },
      { key: 'discount', label: 'Descuento (Bs)', kind: 'money', original: 'H47' },
      { key: 'advance', label: 'Anticipo (Bs)', kind: 'money', original: 'H49' },
    ],
  },
  {
    title: 'Solo para el taller',
    fields: [
      { key: 'mechanic', label: 'Mecánico', original: 'B56' },
      { key: 'diagnosis', label: 'Diagnóstico', original: 'B57' },
      { key: 'control', label: 'Control final', original: 'B58' },
      { key: 'notes', label: 'Notas privadas', original: 'B59' },
    ],
  },
]

export const fields = sections.flatMap((section) => section.fields)
export const lineHeaders = [
  'Categoría',
  'Descripción',
  'Cantidad',
  'Precio unitario (Bs)',
  'Costo unitario (Bs)',
  'Importe (Bs)',
]

export function normalized(value: string) {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

export function blankOrder() {
  return { ...newOrder(), date: '' }
}

export function fieldValue(order: Order, field: Field) {
  return field.kind === 'inventory' ? (order.inventory[field.label] ?? '') : order[field.key]
}

function isoDate(text: string, where: string) {
  const local = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  const day = local ? [local[3], local[2].padStart(2, '0'), local[1].padStart(2, '0')].join('-') : text
  const date = new Date(day + 'T00:00:00Z')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    isNaN(date.valueOf()) ||
    date.toISOString().slice(0, 10) !== day
  ) {
    throw new Error(where + '. Escribe una fecha válida, por ejemplo 24/05/2026.')
  }
  return day
}

export function numeric(text: string) {
  return Number(text.replace(',', '.'))
}

function decimal(text: string, where: string, quantity = false) {
  const value = text.trim()
  if (!value) return ''
  if (!(quantity ? isQuantity(value) : isAmount(value))) {
    const hint = quantity
      ? 'una cantidad mayor que cero con hasta 3 decimales'
      : 'un monto de cero o más con hasta 2 decimales'
    throw new Error(where + '. Escribe ' + hint + ', sin separar los miles.')
  }
  return value
}

function checkedText(text: string, where: string) {
  if (text.length > 10000 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) {
    throw new Error(where + '. Revisa el texto. Se admiten hasta 10 000 caracteres y saltos de línea.')
  }
  return text
}

export function setField(order: Order, field: Field, raw: string, row: string) {
  if (!raw.trim()) return
  const where = row + ', ' + field.label
  const previous = fieldValue(order, field)
  let value = checkedText(raw, where)
  if (field.kind === 'inventory') {
    const key = normalized(raw)
    if (key === 'sin_revisar') return
    const choice =
      statuses.find((option) => normalized(option) === key) ??
      ({ x: 'Sí', true: 'Sí', false: 'No', na: 'N/A', '1': 'Sí', '0': 'No' } as Record<string, string>)[key]
    if (!choice || !statuses.some((s) => s === choice)) {
      throw new Error(where + '. Elige Sí, No, Daño o N/A. Deja vacío lo que falta revisar.')
    }
    value = choice
  }
  if (field.kind === 'date') value = isoDate(raw.trim(), where)
  if (field.kind === 'money') value = decimal(raw, where)
  if (previous && previous !== value) {
    throw new Error(where + '. Hay valores distintos para el mismo dato. Usa un archivo por orden.')
  }
  if (field.kind === 'inventory') order.inventory[field.label] = value
  else order[field.key] = value
}

export function addLine(order: Order, data: string[], row: string) {
  const [group = '', description = '', quantity = '', price = '', cost = ''] = data
  if (![group, description, quantity, price, cost].some((value) => value.trim())) return
  if (order.lines.length >= maxLines)
    throw new Error('Se admiten hasta ' + maxLines + ' trabajos por orden.')
  const category = group.trim()
    ? categories.find((option) => normalized(option) === normalized(group))
    : categories[0]
  if (!category) throw new Error(row + ', Categoría. Elige Reparaciones, Rectificadora o Repuestos.')
  const line: Line = {
    ...newLine(category),
    description: checkedText(description, row + ', Descripción'),
    quantity: decimal(quantity, row + ', Cantidad', true),
    price: decimal(price, row + ', Precio unitario'),
    cost: decimal(cost, row + ', Costo unitario'),
  }
  order.lines.push(line)
}

// Un borrador puede estar incompleto. Si contiene un valor inválido, avisar
// antes de ofrecer un respaldo que no se pueda volver a abrir.
export function validateForExport(order: Order) {
  const check = blankOrder()
  for (const field of fields) setField(check, field, fieldValue(order, field), 'Orden')
  order.lines.forEach(({ category, description, quantity, price, cost }, i) => {
    addLine(check, [category, description, quantity, price, cost], 'Trabajo ' + (i + 1))
  })
}
