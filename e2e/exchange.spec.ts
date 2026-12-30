import { expect, test, type Page } from '@playwright/test'

// Se simula el evento del sistema operativo en ambos motores. La presencia de
// ESAB en el menú de compartir depende del dispositivo y se verifica aparte.
async function openFromFiles(page: Page, name: string, csv: string) {
  await page.evaluate(
    ({ name, csv }) => {
      window.dispatchEvent(
        new CustomEvent('archivo-prueba', { detail: new File([csv], name, { type: 'text/csv' }) }),
      )
    },
    { name, csv },
  )
}

test('una segunda recepción cancela la confirmación de reemplazo anterior', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'launchQueue', {
      value: {
        setConsumer(consume: (params: { files: { getFile: () => Promise<File> }[] }) => void) {
          window.addEventListener('archivo-prueba', (event) => {
            consume({ files: [{ getFile: async () => (event as CustomEvent<File>).detail }] })
          })
        },
      },
    })
  })
  await page.goto('./')
  await expect(page.getByText('Suzuki Swift', { exact: true })).toBeVisible()
  const dialog = page.getByRole('dialog')
  await openFromFiles(page, 'uno.csv', 'numero,cliente\nDEMO-01,Cliente Uno')
  await dialog.getByRole('button', { name: 'Reemplazar la existente' }).click()
  await expect(dialog.getByRole('button', { name: 'Sí, reemplazar orden' })).toBeVisible()

  await openFromFiles(page, 'dos.csv', 'numero,cliente\nDEMO-02,Cliente Dos')
  await expect(dialog.getByText('Cliente Dos')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Reemplazar la existente' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Sí, reemplazar orden' })).toHaveCount(0)

  await openFromFiles(page, 'vacio.csv', '')
  await expect(dialog.getByRole('alert')).toContainText('vacío')
  await expect(dialog.getByText('Cliente Dos')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /reemplazar/i })).toHaveCount(0)
})

test('al abrir la app se descartan los archivos caducados y solo se recoge una vez cada archivo nuevo', async ({
  page,
}) => {
  await page.goto('./')
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  const [expired, fresh] = await page.evaluate(async () => {
    const root = new URL('./', location.href).href
    const cache = await caches.open('esab-inbox:' + root)
    const ids = [crypto.randomUUID(), crypto.randomUUID()]
    for (const [index, id] of ids.entries()) {
      const timestamp = Date.now() - (index === 0 ? 3_700_000 : 0)
      await cache.put(
        root + 'archivo/' + id,
        new Response('cliente\nCliente ' + index, {
          headers: { 'x-created': String(timestamp), 'x-file': 'orden.csv', 'content-type': 'text/csv' },
        }),
      )
    }
    return ids
  })

  await page.reload()
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const root = new URL('./', location.href).href
        const cache = await caches.open('esab-inbox:' + root)
        return (await cache.keys()).map((key) => key.url.split('/').pop())
      }),
    )
    .toEqual([fresh])

  await page.goto('./?recibir=' + expired)
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await page.goto('./?recibir=' + fresh)
  await expect(page.getByRole('dialog').getByText('Cliente 1')).toBeVisible()
  await page.goto('./?recibir=' + fresh)
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
})

test('la importación manual sigue disponible si el navegador bloquea CacheStorage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'caches', {
      get() {
        throw new DOMException('Bloqueado', 'SecurityError')
      },
    })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page
    .getByRole('dialog')
    .locator('input[type=file]')
    .setInputFiles({
      name: 'orden.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('cliente\nCliente Manual'),
    })
  await expect(page.getByRole('dialog').getByText('Cliente Manual')).toBeVisible()
})
