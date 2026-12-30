export const categories = ['Reparaciones', 'Rectificadora', 'Repuestos'] as const
export type Category = (typeof categories)[number]

// En el mismo orden que las columnas F y H de cada fila de la plantilla.
export const inventoryItems = [
  'Llave de contacto',
  'Espejos laterales',
  'Antenas',
  'Pisos',
  'Halógenos',
  'Rueda de auxilio',
  'Emblemas',
  'Alarma',
  'Tapa de gasolina',
  'Herramientas',
  'Salpicaderas',
  'Cabezales de asiento',
  'Tapaaros',
  'Equipo de audio',
  'Tapasoles',
  'Otros',
] as const
export const statuses = ['Sí', 'No', 'Daño', 'N/A'] as const

export type Line = {
  id: string
  category: Category
  description: string
  quantity: string
  price: string
  cost: string
}

export type Order = {
  id: string
  number: string
  date: string
  client: string
  phone: string
  plate: string
  vehicle: string
  color: string
  mileage: string
  nextMileage: string
  inventory: Record<string, string>
  observations: string
  request: string
  otherInventory: string
  lines: Line[]
  receivedBy: string
  expectedDate: string
  authorizedBy: string
  deliveryDate: string
  payment: string
  warranty: string
  recommendation: string
  mechanic: string
  diagnosis: string
  control: string
  notes: string
  discount: string
  advance: string
  updatedAt: number
  demo: boolean
  sample?: boolean
}

export const shop = {
  name: 'ESAB',
  address: 'Calle 33, Av. Luis Espinal N.º 50, Cota Cota, La Paz',
  phones: ['72080145', '61101002'],
}

function uniqueId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
}

export function newOrder(number = ''): Order {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return {
    id: uniqueId(),
    number,
    date: local.toISOString().slice(0, 10),
    client: '',
    phone: '',
    plate: '',
    vehicle: '',
    color: '',
    mileage: '',
    nextMileage: '',
    inventory: {},
    observations: '',
    request: '',
    otherInventory: '',
    lines: [],
    receivedBy: '',
    expectedDate: '',
    authorizedBy: '',
    deliveryDate: '',
    payment: '',
    warranty: '',
    recommendation: '',
    mechanic: '',
    diagnosis: '',
    control: '',
    notes: '',
    discount: '',
    advance: '',
    updatedAt: now.getTime(),
    demo: false,
  }
}

export function newLine(category: Category): Line {
  return { id: uniqueId(), category, description: '', quantity: '1', price: '', cost: '' }
}

// Se conservan los textos al editar. Solo se opera con milésimas de unidad y
// centavos enteros para que 1,005 × 1 Bs dé 1,01 Bs, igual que ROUND en Excel.
function scaled(value: string, digits: number): bigint | null {
  const text = value.trim()
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) return null
  const [whole, fraction = ''] = text.split(/[.,]/)
  if (fraction.length > digits || whole.length > 15) return null
  return BigInt(whole + fraction.padEnd(digits, '0'))
}

// El importe en bolivianos se entrega como number a la interfaz y al Excel.
// Por debajo de este límite, convertirlo a number conserva cada centavo.
const maxCents = 2n ** 45n * 100n - 1n

function cents(value: string): bigint | null {
  const amount = scaled(value, 2)
  return amount !== null && amount <= maxCents ? amount : null
}

export function isAmount(value: string): boolean {
  return cents(value) !== null
}

export function isQuantity(value: string): boolean {
  return (scaled(value, 3) ?? 0n) > 0n
}

function lineCents(line: Line): bigint {
  const quantity = scaled(line.quantity, 3) ?? 0n
  const price = cents(line.price) ?? 0n
  return (quantity * price + 500n) / 1000n
}

function bolivianos(amount: bigint): number {
  return Number(amount) / 100
}

export function lineAmount(line: Line): number {
  return bolivianos(lineCents(line))
}

function sumCents(order: Order) {
  const groups: Record<Category, bigint> = { Reparaciones: 0n, Rectificadora: 0n, Repuestos: 0n }
  for (const line of order.lines) {
    if (categories.includes(line.category)) groups[line.category] += lineCents(line)
  }
  const gross = groups.Reparaciones + groups.Rectificadora + groups.Repuestos
  const total = gross - (cents(order.discount) ?? 0n)
  const balance = total - (cents(order.advance) ?? 0n)
  return { groups, gross, total, balance }
}

export function totals(order: Order) {
  const { groups, gross, total, balance } = sumCents(order)
  return {
    byCategory: {
      Reparaciones: bolivianos(groups.Reparaciones),
      Rectificadora: bolivianos(groups.Rectificadora),
      Repuestos: bolivianos(groups.Repuestos),
    },
    gross: bolivianos(gross),
    total: bolivianos(total),
    balance: bolivianos(balance),
  }
}

const currency = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function money(n: number): string {
  return 'Bs ' + currency.format(n)
}

export function lineError(line: Line): string {
  if (!categories.includes(line.category)) return 'Elige una categoría.'
  if (!line.description.trim()) return 'Escribe el nombre del trabajo o repuesto.'
  if (!isQuantity(line.quantity)) return 'Indica una cantidad mayor que cero con hasta 3 decimales.'
  if (!isAmount(line.price)) return 'Indica el precio en Bs con hasta 2 decimales.'
  if (line.cost.trim() && !isAmount(line.cost)) return 'Revisa el costo en Bs. Admite hasta 2 decimales.'
  if (lineCents(line) > maxCents) return 'El importe es demasiado alto. Revisa la cantidad y el precio.'
  return ''
}

export function orderErrors(order: Order): string[] {
  const errors: string[] = []
  if (!order.number.trim()) errors.push('Indica el número de orden.')
  if (!order.client.trim()) errors.push('Escribe el nombre del cliente.')
  if (!order.plate.trim()) errors.push('Escribe la placa del vehículo.')
  if (!order.lines.length) errors.push('Agrega al menos un trabajo o repuesto.')
  order.lines.forEach((line, index) => {
    const error = lineError(line)
    if (error) errors.push(`Línea ${index + 1} · ${error}`)
  })
  const { gross, total, balance } = sumCents(order)
  if (gross > maxCents) errors.push('El importe bruto es demasiado alto. Revisa los trabajos.')
  if (order.discount.trim() && !isAmount(order.discount)) {
    errors.push('Revisa el descuento en Bs. Admite hasta 2 decimales.')
  } else if (total < 0n) {
    errors.push('El descuento supera el importe bruto.')
  }
  if (order.advance.trim() && !isAmount(order.advance)) {
    errors.push('Revisa el anticipo en Bs. Admite hasta 2 decimales.')
  } else if (total >= 0n && balance < 0n) {
    errors.push('El anticipo supera el total.')
  }
  return errors
}
