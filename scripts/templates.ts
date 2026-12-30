// Desde la raíz del proyecto, con Node 22.18 o posterior:
// node scripts/templates.ts
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import type { Order } from '../src/model'

const out = new URL('../ejemplos/', import.meta.url)
await mkdir(out, { recursive: true })

// El cargador de Vite resuelve los mismos módulos y las importaciones
// dinámicas que la app. No necesita un puerto de red ni un navegador.
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})

function comparable({ id, updatedAt, lines, ...fields }: Order) {
  return { ...fields, lines: lines.map(({ id, ...line }) => line) }
}

try {
  const model = (await loader.ssrLoadModule('/src/model.ts')) as typeof import('../src/model')
  const files = (await loader.ssrLoadModule('/src/files.ts')) as typeof import('../src/files')
  const pdf = (await loader.ssrLoadModule('/src/pdf.ts')) as typeof import('../src/pdf')
  const demo = (await loader.ssrLoadModule('/src/demo.ts')) as typeof import('../src/demo')
  const logo = 'data:image/jpeg;base64,' + (await readFile('public/esab.jpg')).toString('base64')
  const order = demo.demoOrders()[0]
  for (const copy of ['client', 'internal'] as const) {
    const blob = await pdf.exportPdf(order, copy, logo)
    await writeFile(
      new URL(copy === 'client' ? 'ESAB-cliente.pdf' : 'ESAB-interna.pdf', out),
      new Uint8Array(await blob.arrayBuffer()),
    )
  }
  const blank = { ...model.newOrder(), date: '' }
  const partial: Order = {
    ...model.newOrder('DEMO-04'),
    demo: true,
    date: '2026-05-24',
    client: 'Ana Quispe',
    plate: '0004 DEM',
    vehicle: 'Toyota Yaris',
    request: 'Cambiar el aceite y revisar un ruido en la rueda delantera derecha.',
    inventory: { 'Llave de contacto': 'Sí', 'Equipo de audio': 'No' },
    lines: [
      { ...model.newLine('Reparaciones'), description: 'Cambio de aceite', price: '50' },
      {
        ...model.newLine('Reparaciones'),
        description: 'Revisión de rueda delantera derecha',
        quantity: '',
      },
    ],
  }

  for (const ext of ['xlsx', 'csv'] as const) {
    for (const kind of ['plantilla', 'parcial'] as const) {
      const name = 'ESAB-' + kind + '.' + ext
      const path = new URL(name, out)
      const file =
        kind === 'plantilla' ? await files.exportTemplate(ext) : await files.exportOrder(partial, ext)
      await writeFile(path, new Uint8Array(await file.arrayBuffer()))
      const recovered = await files.importOrder(new File([await readFile(path)], name))
      assert.deepEqual(comparable(recovered), comparable(kind === 'plantilla' ? blank : partial))
      console.log('Reimportación verificada de ' + name)
    }
  }
} finally {
  await loader.close()
}
