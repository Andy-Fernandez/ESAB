import { describe, expect, it, vi } from 'vitest'
import {
  inventoryItems,
  isAmount,
  isQuantity,
  lineAmount,
  lineError,
  money,
  newLine,
  newOrder,
  orderErrors,
  statuses,
  totals,
} from '../src/model'
import { catalog, demoOrders } from '../src/demo'

describe('Recepción de un vehículo', () => {
  it('mantiene los ceros del número y usa la fecha local incluso al final del día', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2026, 11, 31, 23, 59))
      expect(newOrder('000123')).toMatchObject({ number: '000123', date: '2026-12-31', demo: false })
    } finally {
      vi.useRealTimers()
    }
  })

  it('deja los 16 elementos sin revisar y separa los datos de cada orden', () => {
    const first = newOrder()
    const second = newOrder()
    first.inventory[inventoryItems[0]] = 'Sí'
    first.lines.push(newLine('Repuestos'))
    expect(first.id).not.toBe(second.id)
    expect(second.inventory).toEqual({})
    expect(second.lines).toEqual([])
    expect(new Set(inventoryItems).size).toBe(16)
    expect(statuses).toEqual(['Sí', 'No', 'Daño', 'N/A'])
  })
})

describe('Cobro en bolivianos', () => {
  it('redondea cada importe antes de sumar y acepta coma o punto decimal', () => {
    const line = { ...newLine('Repuestos'), description: 'Aceite', quantity: '1,005', price: '1.00' }
    const order = { ...newOrder(), lines: [line, { ...line, quantity: '1.005' }] }
    expect(lineAmount(line)).toBe(1.01)
    expect(lineAmount({ ...line, quantity: '1,004' })).toBe(1)
    expect(totals(order).gross).toBe(2.02)
    expect(money(1234.5)).toBe('Bs 1.234,50')
    expect(money(0)).toBe('Bs 0,00')
  })

  it('descuenta centavos sin generar saldos residuales', () => {
    const line = { ...newLine('Repuestos'), description: 'Arandela', price: '0,10', quantity: '3' }
    const order = { ...newOrder(), lines: [line], discount: '0.1', advance: ',2' }
    expect(totals(order)).toMatchObject({ gross: 0.3, total: 0.2, balance: 0 })
  })

  it('mantiene el cobro al cliente cuando cambia el costo interno', () => {
    const [order] = demoOrders()
    const before = totals(order)
    order.lines.forEach((line) => {
      line.cost = '800'
    })
    expect(totals(order)).toEqual(before)
  })
})

describe('Validación antes de emitir el PDF', () => {
  it('identifica los datos mínimos y admite fechas pendientes', () => {
    const order = newOrder('  ')
    expect(orderErrors(order).join(' ')).toMatch(/número.*cliente.*placa.*trabajo/)
    order.number = '1'
    order.plate = '1234 ABC'
    order.client = 'Persona de prueba'
    order.date = ''
    order.lines.push({ ...newLine('Reparaciones'), description: 'Revisión de cortesía', price: '0' })
    expect(orderErrors(order)).toEqual([])
  })

  it('avisa si queda una línea incompleta aunque las otras estén listas', () => {
    const [order] = demoOrders()
    const line = newLine('Repuestos')
    order.lines.push(line)
    expect(orderErrors(order)[0]).toMatch(/Línea 4.*nombre/)
    line.description = 'Bujía'
    expect(lineError(line)).toMatch(/precio/)
    line.price = '35'
    line.quantity = '0'
    expect(lineError(line)).toMatch(/cantidad/)
    line.quantity = '1'
    line.cost = '-1'
    expect(lineError(line)).toMatch(/costo/)
    expect(totals(order).gross).toBe(555)
  })

  it('rechaza importes ambiguos, negativos o fuera de rango', () => {
    for (const invalid of ['', ' ', '.', '1.000,12', '1e4', '-1', '12,3.4', 'NaN', '1 000', '0.0001']) {
      expect(isAmount(invalid)).toBe(false)
      expect(isQuantity(invalid)).toBe(false)
    }
    expect(isAmount('0.001')).toBe(false)
    expect(isQuantity('0.001')).toBe(true)
    expect(isQuantity('0')).toBe(false)
    expect(isAmount('0')).toBe(true)
    expect(isAmount('999999999999999')).toBe(false)
    const line = { ...newLine('Repuestos'), description: 'Filtro', price: '10000000000000', quantity: '4' }
    expect(lineError(line)).toMatch(/alto/)
  })

  it('distingue las cantidades mal escritas de los cobros en exceso', () => {
    const [order] = demoOrders()
    expect(orderErrors({ ...order, advance: '-1' })[0]).toMatch(/anticipo/)
    expect(orderErrors({ ...order, discount: '10,125' })[0]).toMatch(/descuento/)
    expect(orderErrors({ ...order, discount: '520,01' })[0]).toMatch(/descuento supera/)
    expect(orderErrors({ ...order, advance: '500.01' })[0]).toMatch(/anticipo supera/)
    expect(orderErrors({ ...order, advance: '500' })).toEqual([])
    expect(orderErrors({ ...order, discount: '520', advance: '' })).toEqual([])
  })
})

describe('Ejemplos editables', () => {
  it('reproduce los importes de las tres órdenes de prueba y su estado de entrega', () => {
    const orders = demoOrders()
    for (const order of orders) {
      expect(order.demo).toBe(true)
      expect(orderErrors(order)).toEqual([])
      expect(order.plate).toMatch(/^\d{4} [A-Z]{3}$/)
      expect(Object.keys(order.inventory).sort()).toEqual([...inventoryItems].sort())
    }
    const [brakes, oil, scanner] = orders
    expect(brakes).toMatchObject({ number: 'DEMO-02', deliveryDate: '' })
    expect(totals(brakes)).toEqual({
      byCategory: { Reparaciones: 120, Rectificadora: 160, Repuestos: 240 },
      gross: 520,
      total: 500,
      balance: 300,
    })
    expect(oil).toMatchObject({ number: 'DEMO-01', deliveryDate: '' })
    expect(totals(oil)).toMatchObject({ total: 315, balance: 315 })
    expect(scanner.number).toBe('DEMO-03')
    expect(scanner.deliveryDate).toBeTruthy()
    expect(totals(scanner)).toMatchObject({ total: 85, balance: 0 })
  })

  it('conserva los precios base al editar un ejemplo y genera copias independientes', () => {
    const scanner = demoOrders()[2]
    scanner.lines[0].price = '12'
    expect(catalog.find((item) => item.id === 'escaner')?.price).toBe('100')
    expect(demoOrders()[2].lines[0].price).toBe('85')
    expect(new Set(catalog.map((item) => item.id)).size).toBe(catalog.length)
    for (const service of catalog) {
      expect(lineError({ ...service, quantity: '1' })).toBe('')
    }
  })
})
