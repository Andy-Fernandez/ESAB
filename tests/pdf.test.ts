import { readFileSync } from 'node:fs'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it, vi } from 'vitest'
import { demoOrders } from '../src/demo'
import { inventoryItems, newOrder, shop, type Order } from '../src/model'
import { exportPdf } from '../src/pdf'

const logo = readFileSync('public/esab.jpg')
const dataUrl = 'data:image/jpeg;base64,' + logo.toString('base64')

async function pagesFor(order: Order, audience: 'client' | 'internal') {
  const pdf = await exportPdf(order, audience, dataUrl)
  expect(pdf.type).toBe('application/pdf')
  const task = getDocument({ data: new Uint8Array(await pdf.arrayBuffer()), useSystemFonts: true })
  try {
    const document = await task.promise
    const pages: string[] = []
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i)
      const { width, height } = page.getViewport({ scale: 1 })
      expect(width).toBeCloseTo(595.28, 1)
      expect(height).toBeCloseTo(841.89, 1)
      expect((await page.getOperatorList()).fnArray).toContain(OPS.paintImageXObject)
      const { items } = await page.getTextContent()
      const content = items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
      expect(content).toContain(`Página ${i} de ${document.numPages}`)
      pages.push(content)
    }
    return pages
  } finally {
    await task.destroy()
  }
}

describe('PDF de orden de trabajo', () => {
  it.each(['client', 'internal'] as const)(
    'imprime una orden completa en una página A4 para %s',
    async (audience) => {
      const order = demoOrders().find((order) => order.number === 'DEMO-02')!
      order.date = '2026-12-30'
      order.lines[0].cost = '984,37'
      const pages = await pagesFor(order, audience)
      expect(pages).toHaveLength(1)
      const [page] = pages
      for (const field of [
        'EJEMPLO',
        'DEMO-02',
        '30/12/2026',
        shop.address,
        ...shop.phones,
        order.client,
        order.plate,
        order.vehicle,
        ...inventoryItems,
        order.otherInventory,
        order.observations,
        order.request,
        order.warranty,
        order.recommendation,
        'Subtotal de rectificadora Bs 160,00',
        'Importe bruto Bs 520,00',
        'Descuento Bs 20,00',
        'Total Bs 500,00',
        'Anticipo Bs 200,00',
        'Saldo Bs 300,00',
        'Firma del taller',
        'Firma del propietario',
      ])
        expect(page).toContain(field)
      for (const field of [
        'USO INTERNO',
        'Costo unit.',
        '984,37',
        order.mechanic,
        order.diagnosis,
        order.control,
        order.notes,
      ])
        expect(page.includes(field)).toBe(audience === 'internal')
    },
  )

  it.each(['client', 'internal'] as const)(
    'mantiene el destinatario al paginar textos y conceptos para %s',
    async (audience) => {
      const order = demoOrders()[0]
      order.lines = Array.from({ length: 52 }, (_, i) => ({
        ...order.lines[0],
        description: `Pieza-${100 + i} · ` + 'Revisión de frenos y ajuste. '.repeat(2),
        cost: '932,18',
      }))
      order.request = 'Revisar el motor y la transmisión. '.repeat(75) + 'Fin de solicitud'
      order.notes = 'Observación privada. '.repeat(45) + 'Fin de notas'
      const pages = await pagesFor(order, audience)
      expect(pages.length).toBeGreaterThan(2)
      for (const page of pages) {
        expect(page).toContain(audience === 'client' ? 'COPIA DEL CLIENTE' : 'USO INTERNO')
        expect(page).toContain(order.number)
        if (audience === 'client') expect(page).not.toMatch(/USO INTERNO|privada|932,18|Costo unit\./)
      }
      const all = pages.join(' ')
      expect(all).toContain('Fin de solicitud')
      expect(all.match(/Pieza-\d+/g)).toHaveLength(52)
      expect(all.includes('Fin de notas')).toBe(audience === 'internal')
      expect(pages.at(-1)).toContain('Firma del propietario')
    },
  )

  it('permite guardar un borrador interno sin marcar el inventario como revisado', async () => {
    const [page] = await pagesFor(newOrder('000023'), 'internal')
    expect(page).toContain('000023')
    expect(page).toContain('BORRADOR')
    expect(page.match(/Sin revisar/g)).toHaveLength(16)
    expect(page).not.toMatch(/NaN|undefined|EJEMPLO/)
  })

  it('conserva la entrega y las firmas juntas cuando se llena la primera página', async () => {
    const order = demoOrders().find((order) => order.number === 'DEMO-02')!
    order.lines = Array.from({ length: 10 }, () => order.lines[0])
    const pages = await pagesFor(order, 'client')
    expect(pages.at(-1)).toContain('Entrega prevista')
    expect(pages.at(-1)).toContain('Firma del taller')
  })

  it('carga solo el logo local cuando no se incluye en la llamada', async () => {
    const fetchLogo = vi.fn(async () => new Response(new Uint8Array(logo)))
    vi.stubGlobal('fetch', fetchLogo)
    try {
      await exportPdf(demoOrders()[0], 'client')
      expect(fetchLogo).toHaveBeenCalledExactlyOnceWith(import.meta.env.BASE_URL + 'esab.jpg')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
