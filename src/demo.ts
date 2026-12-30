import { newLine, newOrder, type Category, type Line, type Order } from './model'

export type Service = {
  id: string
  category: Category
  description: string
  price: string
  cost: string
}

function services(category: Category, entries: [string, string, number, number][]): Service[] {
  return entries.map(([id, description, price, cost]) => ({
    id,
    category,
    description,
    price: String(price),
    cost: String(cost),
  }))
}

// Precios y costos ficticios en Bs. Cada orden recibe una copia de sus conceptos.
export const catalog: Service[] = [
  ...services('Reparaciones', [
    ['cambio-aceite', 'Cambio de aceite', 50, 25],
    ['revision-frenos', 'Revisión de frenos', 80, 35],
    ['escaner', 'Diagnóstico con escáner', 100, 40],
    ['alineacion', 'Alineación', 90, 45],
    ['cambio-pastillas', 'Cambio de pastillas', 120, 60],
    ['balanceo', 'Balanceo por rueda', 25, 12],
    ['rotacion', 'Rotación de llantas', 60, 30],
    ['cambio-bujias', 'Cambio de bujías', 70, 35],
    ['limpieza-inyectores', 'Limpieza de inyectores', 180, 90],
    ['revision-suspension', 'Revisión de suspensión', 80, 35],
    ['cambio-refrigerante', 'Cambio de refrigerante', 65, 30],
    ['cambio-correa', 'Cambio de correa de distribución', 350, 190],
  ]),
  ...services('Rectificadora', [
    ['disco', 'Rectificado de disco', 80, 55],
    ['culata', 'Rectificado de culata', 350, 250],
    ['volante', 'Rectificado de volante', 180, 120],
    ['tambor', 'Rectificado de tambor', 85, 60],
    ['ciguenal', 'Rectificado de cigüeñal', 450, 330],
    ['valvulas', 'Asentado de válvulas', 200, 150],
  ]),
  ...services('Repuestos', [
    ['filtro-aceite', 'Filtro de aceite', 45, 30],
    ['aceite', 'Aceite de motor por litro', 55, 39],
    ['pastillas', 'Juego de pastillas', 240, 165],
    ['bujia', 'Bujía', 35, 22],
    ['filtro-aire', 'Filtro de aire', 65, 42],
    ['filtro-combustible', 'Filtro de combustible', 75, 50],
    ['filtro-cabina', 'Filtro de cabina', 80, 52],
    ['refrigerante', 'Refrigerante por litro', 40, 26],
    ['liquido-frenos', 'Líquido de frenos de 500 ml', 55, 36],
    ['correa', 'Correa de distribución', 280, 190],
  ]),
]

function exampleLine(id: string, quantity = '1', adjustedPrice?: string): Line {
  const item = catalog.find((service) => service.id === id)
  if (!item) throw new Error('Falta un concepto de ejemplo en el catálogo.')
  return {
    ...newLine(item.category),
    description: item.description,
    price: adjustedPrice ?? item.price,
    cost: item.cost,
    quantity,
  }
}

function example(number: string): Order {
  const order = newOrder(number)
  return {
    ...order,
    demo: true,
    receivedBy: 'Mariela Choque',
    expectedDate: order.date,
    inventory: {
      'Llave de contacto': 'Sí',
      'Espejos laterales': 'Sí',
      Antenas: 'Sí',
      Pisos: 'Sí',
      Halógenos: 'N/A',
      'Rueda de auxilio': 'Sí',
      Emblemas: 'Sí',
      Alarma: 'Sí',
      'Tapa de gasolina': 'Sí',
      Herramientas: 'Sí',
      Salpicaderas: 'Sí',
      'Cabezales de asiento': 'Sí',
      Tapaaros: 'N/A',
      'Equipo de audio': 'Sí',
      Tapasoles: 'Sí',
      Otros: 'No',
    },
  }
}

export function demoOrders(): Order[] {
  const brakes = example('DEMO-02')
  const oil = example('DEMO-01')
  const scanner = example('DEMO-03')
  return [
    {
      ...brakes,
      client: 'Valeria Mamani',
      phone: '70000002',
      plate: '4821 FKT',
      vehicle: 'Suzuki Swift',
      color: 'Rojo',
      mileage: '68500',
      nextMileage: '73500',
      request: 'Revisar ruido al frenar y cambiar las pastillas delanteras.',
      observations: 'Rayón leve en la puerta trasera derecha.',
      inventory: { ...brakes.inventory, Otros: 'Sí' },
      otherInventory: 'Triángulo de seguridad',
      lines: [exampleLine('cambio-pastillas'), exampleLine('disco', '2'), exampleLine('pastillas')],
      discount: '20',
      advance: '200',
      payment: 'QR',
      authorizedBy: 'Valeria Mamani',
      warranty: '30 días por la mano de obra.',
      recommendation: 'Volver para una revisión de frenos en 5.000 km.',
      mechanic: 'Jorge Quispe',
      diagnosis: 'Desgaste de pastillas y surcos en ambos discos delanteros.',
      control: 'Prueba de frenado sin vibraciones.',
      notes: 'Verificar el abono por QR al cierre de caja.',
    },
    {
      ...oil,
      client: 'Diego Flores',
      phone: '70000001',
      plate: '3259 UBN',
      vehicle: 'Toyota Corolla',
      color: 'Plata',
      mileage: '90500',
      nextMileage: '95500',
      request: 'Cambiar aceite y filtro.',
      observations: 'Falta la antena de techo.',
      inventory: { ...oil.inventory, Antenas: 'No' },
      lines: [exampleLine('cambio-aceite'), exampleLine('filtro-aceite'), exampleLine('aceite', '4')],
      authorizedBy: 'Diego Flores',
      payment: 'Efectivo',
      warranty: '30 días por la mano de obra.',
      recommendation: 'Próximo cambio de aceite a los 95.500 km.',
      mechanic: 'Julia Condori',
      diagnosis: 'Mantenimiento por kilometraje.',
      control: 'Nivel de aceite verificado, sin fugas.',
      notes: 'Reponer filtros en almacén.',
    },
    {
      ...scanner,
      client: 'Andrea Vargas',
      phone: '70000003',
      plate: '5117 DXS',
      vehicle: 'Nissan March',
      color: 'Azul',
      mileage: '41200',
      nextMileage: '45000',
      request: 'Identificar la causa de la luz de motor encendida.',
      observations: 'El espejo izquierdo está rajado.',
      inventory: { ...scanner.inventory, 'Espejos laterales': 'Daño' },
      lines: [exampleLine('escaner', '1', '85')],
      advance: '85',
      authorizedBy: 'Andrea Vargas',
      payment: 'Transferencia',
      deliveryDate: scanner.date,
      warranty: 'Solo diagnóstico, sin reparaciones.',
      recommendation: 'Agendar una revisión del sensor de oxígeno.',
      mechanic: 'Luis Apaza',
      diagnosis: 'Se registró una señal intermitente del sensor de oxígeno.',
      control: 'Se entregó el resultado de la lectura.',
      notes: 'Se aplicó un precio especial de Bs 85.',
    },
  ]
}
