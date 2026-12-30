import { openDB, type DBSchema } from 'idb'
import { catalog, demoOrders, type Service } from './demo'
import type { Order } from './model'

// La acción «Quitar ejemplos» solo alcanza las tres órdenes creadas por
// la aplicación. Un archivo recibido puede tener el mismo número de ejemplo.
export const isSample = (order: Order) => order.demo && order.sample === true
export function localExamples() {
  const now = Date.now()
  return demoOrders().map((order, index) => ({ ...order, sample: true, updatedAt: now - index }))
}

interface Store extends DBSchema {
  orders: { key: string; value: Order }
  data: { key: 'catalog' | 'counter' | 'started'; value: Service[] | number | boolean }
}

const db = openDB<Store>('esab:' + location.pathname.replace(/index\.html$/, ''), 1, {
  upgrade(store) {
    store.createObjectStore('orders', { keyPath: 'id' })
    store.createObjectStore('data')
  },
})

export async function loadLocal() {
  const tx = (await db).transaction(['data', 'orders'], 'readwrite')
  const data = tx.objectStore('data')
  const orders = tx.objectStore('orders')
  if (!(await data.get('started'))) {
    await Promise.all(localExamples().map((order) => orders.put(order)))
    await data.put(true, 'started')
  }
  const rows = await orders.getAll()
  const services = (await data.get('catalog')) as Service[] | undefined
  await tx.done
  return { orders: rows, services: services ?? catalog }
}

export async function saveOrder(order: Order) {
  await (await db).put('orders', order)
}
export async function saveServices(services: Service[]) {
  await (await db).put('data', services, 'catalog')
}
export async function removeOrders(selected: Order[]) {
  const tx = (await db).transaction('orders', 'readwrite')
  const removed: string[] = []
  for (const item of selected) {
    const current = await tx.store.get(item.id)
    // Una edición en otra pestaña invalida la confirmación anterior.
    if (current && (item.updatedAt !== current.updatedAt || isSample(item) !== isSample(current))) continue
    await tx.store.delete(item.id)
    removed.push(item.id)
  }
  await tx.done
  return removed
}
export async function nextNumber(orders: Order[]) {
  const max = orders.reduce((n, o) => (/^\d{1,6}$/.test(o.number) ? Math.max(n, Number(o.number)) : n), 0)
  const tx = (await db).transaction('data', 'readwrite')
  const next = Math.max(max, Number((await tx.store.get('counter')) || 0)) + 1
  await tx.store.put(next, 'counter')
  await tx.done
  return String(next).padStart(6, '0')
}
