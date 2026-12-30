import Papa from 'papaparse'
import { lineAmount, totals, type Order } from '../model'
import {
  addLine,
  blankOrder,
  fieldValue,
  fields,
  lineHeaders,
  maxLines,
  normalized,
  setField,
} from './fields'

const columns = [
  ...lineHeaders,
  ...fields.map((field) => field.label),
  'Bruto (Bs)',
  'Total (Bs)',
  'Saldo (Bs)',
].map(normalized)

// La comilla inicial protege fórmulas y ceros a la izquierda al abrir el CSV
// en una hoja de cálculo. También se escapan las comillas literales.
const needsPrefix = /^(?:\s*[=+\-@＝＋－＠]|['\t\r\n]|0\d+$)/
const escape = (value: string) => (needsPrefix.test(value) ? "'" + value : value)
const unescape = (value: string) =>
  value.startsWith("'") && needsPrefix.test(value.slice(1)) ? value.slice(1) : value

export function writeCsv(order?: Order) {
  const rows = [columns]
  if (order) {
    const { gross, total, balance } = totals(order)
    const common = [
      ...fields.map((field) => fieldValue(order, field)),
      String(gross),
      String(total),
      String(balance),
    ]
    // Se escriben una sola vez las notas y los datos comunes. Repetirlos en
    // cada trabajo complicaría editar el archivo desde un teléfono.
    for (let i = 0; i < Math.max(1, order.lines.length); i++) {
      const item = order.lines[i]
      const line = item
        ? [
            item.category,
            item.description,
            item.quantity,
            item.price,
            item.cost,
            item.quantity && item.price ? String(lineAmount(item)) : '',
          ]
        : lineHeaders.map(() => '')
      rows.push([...line, ...(i === 0 ? common : common.map(() => ''))].map(escape))
    }
  }
  const csv = Papa.unparse(rows, { quotes: (value) => /[;\t]/.test(String(value)) })
  return new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
}

const aliases = new Map(
  Object.entries({
    numero: 'numero_de_orden',
    orden: 'numero_de_orden',
    fecha: 'ingreso',
    fecha_ingreso: 'ingreso',
    telefono: 'celular',
    vehiculo: 'marca_y_modelo',
    categoria_trabajo: 'categoria',
    grupo: 'categoria',
    concepto: 'descripcion',
    trabajo: 'descripcion',
    precio: 'precio_unitario_bs',
    precio_unitario: 'precio_unitario_bs',
    costo: 'costo_unitario_bs',
    costo_unitario: 'costo_unitario_bs',
    descuento: 'descuento_bs',
    anticipo: 'anticipo_bs',
    importe: 'importe_bs',
    total: 'total_bs',
    saldo: 'saldo_bs',
    bruto: 'bruto_bs',
  }),
)

export function readCsv(data: ArrayBuffer) {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    throw new Error('Guarda el archivo como CSV UTF-8 para conservar tildes y caracteres especiales.')
  }
  // Detectar el separador a partir de la cabecera evita confundir una coma
  // decimal o una coma en las observaciones de la orden con un delimitador.
  const first = text.split(/[\n\r]/, 1)[0]
  const delimiter = first.includes(';') ? ';' : first.includes('\t') ? '\t' : ','
  const result = Papa.parse<string[]>(text, { delimiter, skipEmptyLines: true, preview: maxLines + 2 })
  if (result.errors.length) {
    throw new Error(
      'Revisa las comillas del CSV cerca de la fila ' + ((result.errors[0].row ?? 0) + 1) + '.',
    )
  }
  const [header = [], ...rows] = result.data
  const names = header.map((label) => aliases.get(normalized(label)) ?? normalized(label))
  if (!names.length || !names.some((name) => columns.includes(name))) {
    throw new Error('No se reconoce la cabecera. Usa la plantilla CSV de ESAB para una orden.')
  }
  const index = new Map<string, number>()
  names.forEach((name, i) => {
    if (!columns.includes(name))
      throw new Error('Columna ' + (i + 1) + ' desconocida. Revisa la cabecera de la plantilla CSV.')
    if (index.has(name)) throw new Error('La columna ' + name + ' está repetida en el CSV.')
    index.set(name, i)
  })
  if (rows.length > maxLines) throw new Error('Se admiten hasta ' + maxLines + ' filas de datos por orden.')
  const order = blankOrder()
  rows.forEach((row, i) => {
    const where = 'Fila ' + (i + 2)
    if (row.length > names.length) {
      throw new Error(where + '. Hay más valores que columnas. Revisa las comillas y los separadores.')
    }
    const read = (label: string) => unescape(row[index.get(normalized(label)) ?? -1] ?? '')
    for (const field of fields) setField(order, field, read(field.label), where)
    addLine(order, lineHeaders.slice(0, 5).map(read), where)
  })
  return order
}
