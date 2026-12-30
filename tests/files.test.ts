import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { demoOrders } from '../src/demo'
import { exportOrder, exportTemplate, importOrder } from '../src/files'
import { inventoryItems, newLine, newOrder, totals, type Order } from '../src/model'

function content({ id, updatedAt, lines, ...order }: Order) {
  return { ...order, lines: lines.map(({ id, ...line }) => line) }
}

function csv(value: string) {
  return importOrder(new File([value], 'orden.csv'))
}

async function roundTrip(order: Order, ext: 'csv' | 'xlsx') {
  const file = await exportOrder(order, ext)
  return importOrder(new File([file], 'orden.' + ext))
}

describe.each(['xlsx', 'csv'] as const)('Intercambio %s', (ext) => {
  it('reabre una orden completa, con otra identidad, notas, inventario y ceros a la izquierda', async () => {
    const order = {
      ...demoOrders()[0],
      demo: false,
      number: '000002',
      phone: '00123456',
      plate: '0001 XYZ',
      notes: 'Trajo una llave, un "gato"\ny un triángulo.',
      deliveryDate: '2026-11-13',
      inventory: { ...demoOrders()[0].inventory, Antenas: 'Daño' },
    }
    const copy = await roundTrip(order, ext)
    expect(content(copy)).toEqual(content(order))
    expect(copy.id).not.toBe(order.id)
    expect(copy.lines[0].id).not.toBe(order.lines[0].id)
    expect(totals(copy)).toMatchObject({ gross: 520, total: 500, balance: 300 })
    expect(Object.keys(copy.inventory)).toHaveLength(inventoryItems.length)
  })
  it('acepta un borrador sin fecha, precio, cliente o cantidad y conserva el costo cero', async () => {
    const order = {
      ...newOrder(),
      date: '',
      plate: '0034-ABC',
      lines: [
        { ...newLine('Repuestos'), description: 'Bujía', price: '', cost: '0' },
        { ...newLine('Rectificadora'), description: '', price: '90', quantity: '' },
      ],
    }
    expect(content(await roundTrip(order, ext))).toEqual(content(order))
  })
  it('mantiene valores de texto que podrían confundirse con fórmulas, incluyendo teléfonos internacionales', async () => {
    const order = {
      ...newOrder('000101'),
      client: '=1+2',
      phone: '+591 72000000',
      observations: "''literal",
      notes: '   @SUM(A1)',
      request: '- Revisar',
      mechanic: "'=dato",
      color: 'azul',
    }
    expect(content(await roundTrip(order, ext))).toEqual(content(order))
    if (ext === 'csv') {
      const text = await (await exportOrder(order, ext)).text()
      expect(text).toContain("'=1+2")
      expect(text).toContain("'+591 72000000")
      expect(text).toContain("'   @SUM(A1)")
    }
  })
  it('calcula los centavos a partir de cantidades con coma, sin incluir el costo', async () => {
    const order = {
      ...newOrder('DEMO-05'),
      lines: [
        { ...newLine('Repuestos'), quantity: '1,005', price: '1,00', cost: '2,50', description: 'Aceite' },
      ],
    }
    const result = await roundTrip(order, ext)
    expect(totals(result).balance).toBe(1.01)
    expect(result.demo).toBe(true)
  })
  it('la plantilla vacía no asigna cliente, fecha, líneas ni inventario ficticio', async () => {
    const file = await exportTemplate(ext)
    const order = await importOrder(new File([file], 'plantilla.' + ext))
    expect(content(order)).toEqual(content({ ...newOrder(), date: '' }))
  })
  it('avisa antes de producir una copia que no podría reabrirse', async () => {
    const order = { ...newOrder(), advance: '-100' }
    await expect(exportOrder(order, ext)).rejects.toThrow(/Anticipo/)
  })
})

it('permite que una herramienta externa prepare una orden parcial con campos en español', async () => {
  const order = await csv(
    'Cliente;Ingreso;Categoría;Descripción;Cantidad;Precio;Importe;Antenas;Placa\n' +
      'Inés;2/3/2026;Reparaciones;Cilindros;2;10,50;9900;Si;0064\n' +
      ';;Repuestos;Aceite;0,5;20;100',
  )
  expect(order).toMatchObject({
    date: '2026-03-02',
    client: 'Inés',
    plate: '0064',
    inventory: { Antenas: 'Sí' },
  })
  expect(order.lines).toHaveLength(2)
  expect(totals(order).total).toBe(31)
})

it.each([
  ['placa,cliente\n123,Juan\n432,Juan', /Fila 3, Placa/],
  ['cliente,precio\nAna,-1', /Fila 2, Precio/],
  ['cantidad,precio\n0,12', /Cantidad/],
  ['cliente,ingreso\nAna,30\/02\/2026', /fecha válida/],
  ['cliente,antenas\nAna,Quizá', /Antenas/],
  ['cliente,categoria\nAna,Otro', /Categoría/],
  ['cliente,cliente\nAna,Ana', /repetida/],
  ['cliente,placa\nAna,A,B', /más valores/],
  ['cliente,placa\n"Ana,A', /comillas/],
  ['ab,cd\n1,2', /cabecera/],
])('rechaza un CSV inválido (%s)', async (text, expected) => {
  await expect(csv(text)).rejects.toThrow(expected)
})

it('rechaza tipos o tamaños inesperados y libros dañados', async () => {
  await expect(importOrder(new File(['x'], 'resumen.pdf'))).rejects.toThrow(/xlsx/)
  await expect(csv('')).rejects.toThrow(/vacío/)
  await expect(csv('x'.repeat(2097153))).rejects.toThrow(/2 MB/)
  await expect(importOrder(new File(['roto'], 'orden.xlsx'))).rejects.toThrow(/abrir el Excel/)
  await expect(csv('descripcion\n' + 'x\n'.repeat(501))).rejects.toThrow(/500/)
})

it('genera fórmulas, listas y fechas en Excel y descarta los importes heredados al importar', async () => {
  const file = await exportOrder(demoOrders()[0], 'xlsx')
  const book = await new ExcelJS.Workbook().xlsx.load(await file.arrayBuffer())
  const jobs = book.getWorksheet('Trabajos')!
  const main = book.getWorksheet('Orden')!
  expect(main.getCell('C8').value).toBeInstanceOf(Date)
  expect(jobs.getCell('B7').dataValidation.type).toBe('list')
  expect(jobs.getCell('G8').formula).toContain('ROUND(D8*E8,2)')
  expect(jobs.getCell('G8').result).toBe(160)
  expect(main.getCell('C' + main.rowCount).result).toBe(300)
  jobs.getCell('G8').value = 99999999
  jobs.getCell('D8').value = 3
  const roundtrip = () =>
    book.xlsx.writeBuffer().then((bytes) => importOrder(new File([bytes], 'nuevo.xlsx')))
  expect(totals(await roundtrip()).balance).toBe(380)
  jobs.getCell('D8').value = { formula: '1+1', result: 2 }
  await expect(roundtrip()).rejects.toThrow(/Trabajos D8.*fórmulas/)
})

const original = join(homedir(), 'Downloads', 'Orden_ESABO.xlsx')
it.skipIf(!existsSync(original))(
  'interpreta las celdas de la hoja Interna original, en memoria',
  async () => {
    const zip = await JSZip.loadAsync(readFileSync(original))
    let xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    // El adjunto contiene celdas vacías, con formatos de Excel y prefijo XML x:.
    // Rellenamos unas pocas en memoria para probar el mapeo original.
    const sample: Record<string, string | number> = {
      H1: 9,
      B4: 46023,
      B5: 'María',
      F4: 'Sí',
      H4: 'Daño',
      H11: 'N/A',
      A15: 'Alineación',
      F15: 1,
      G15: 90,
      I15: 15,
      A27: 'Disco',
      F27: 2,
      G27: 60,
      A44: 'Filtro',
      F44: 1,
      G44: 40,
      H47: 5,
      H49: 25,
      B59: 'Privado',
    }
    for (const [address, value] of Object.entries(sample)) {
      const type = typeof value === 'number' ? 'n' : 'str'
      xml = xml.replace(
        new RegExp('(<x:c r="' + address + '" s="[0-9]+")\\s*/>'),
        '$1 t="' + type + '"><x:v>' + value + '</x:v></x:c>',
      )
    }
    zip.file('xl/worksheets/sheet1.xml', xml)
    const order = await importOrder(
      new File([await zip.generateAsync({ type: 'arraybuffer' })], 'modelo.xlsx'),
    )
    expect(order).toMatchObject({
      number: '000009',
      date: '2026-01-01',
      client: 'María',
      notes: 'Privado',
      inventory: { 'Llave de contacto': 'Sí', 'Espejos laterales': 'Daño', Otros: 'N/A' },
    })
    expect(order.lines[0].cost).toBe('15')
    expect(totals(order)).toEqual({
      gross: 250,
      total: 245,
      balance: 220,
      byCategory: { Reparaciones: 90, Rectificadora: 120, Repuestos: 40 },
    })
  },
)
