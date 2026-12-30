import { expect, test, type Page } from '@playwright/test'

const draft = { client: 'Lucía López', plate: '7342 XYZ', vehicle: 'Kia Picanto' }

async function createDraft(page: Page) {
  await page.getByRole('button', { name: 'Nueva orden', exact: true }).click()
  await page.getByRole('textbox', { name: 'Cliente', exact: true }).fill(draft.client)
  await page.getByRole('textbox', { name: 'Placa', exact: true }).fill(draft.plate)
  await page.getByRole('textbox', { name: 'Marca y modelo', exact: true }).fill(draft.vehicle)
}

async function checkDraft(page: Page) {
  await expect(page.getByRole('textbox', { name: 'Cliente', exact: true })).toHaveValue(draft.client)
  await expect(page.getByRole('textbox', { name: 'Placa', exact: true })).toHaveValue(draft.plate)
  await expect(page.getByRole('textbox', { name: 'Marca y modelo', exact: true })).toHaveValue(
    draft.vehicle,
  )
}

async function goHome(page: Page) {
  await page.getByRole('link', { name: 'Órdenes', exact: true }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByText('Suzuki Swift', { exact: true })).toBeVisible()
})

test('presenta tres ejemplos y permite buscar por placa', async ({ page }) => {
  const search = page.getByRole('searchbox')
  const swift = page.getByText('Suzuki Swift', { exact: true })
  const corolla = page.getByText('Toyota Corolla', { exact: true })
  const march = page.getByText('Nissan March', { exact: true })
  await expect(corolla).toBeVisible()
  await expect(march).toBeVisible()
  await search.fill('3259 UBN')
  await expect(corolla).toBeVisible()
  await expect(swift).toBeHidden()
  await expect(march).toBeHidden()
  await search.clear()
  await expect(swift).toBeVisible()
  await expect(march).toBeVisible()
})

test('reabre una orden incompleta y conserva la recepción al recargar', async ({ page }) => {
  await createDraft(page)
  await goHome(page)
  await page.getByText(draft.vehicle, { exact: true }).click()
  await checkDraft(page)
  await page.reload()
  await checkDraft(page)
})

test('descarga un Excel parcial e importa una copia sin sobrescribir el original', async ({
  page,
}, testInfo) => {
  await createDraft(page)
  await page.getByRole('button', { name: 'Exportar', exact: true }).click()
  await page.getByRole('button', { name: /Excel editable/i }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/i)
  const path = testInfo.outputPath('orden-parcial.xlsx')
  await download.saveAs(path)

  await goHome(page)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(path)
  await page.getByRole('button', { name: 'Importar como copia', exact: true }).click()
  await checkDraft(page)

  // Cambiar la copia permite detectar si ambas tarjetas apuntan a la misma orden.
  const copyName = 'Kia Picanto de prueba'
  await page.getByRole('textbox', { name: 'Marca y modelo', exact: true }).fill(copyName)
  await goHome(page)
  await page.reload()
  await page.getByRole('searchbox').fill(draft.plate)
  await expect(page.getByText(copyName, { exact: true })).toBeVisible()
  await page.getByText(draft.vehicle, { exact: true }).click()
  await checkDraft(page)
})

test.describe('PWA sin conexión', () => {
  test.beforeEach(async ({ page, context }) => {
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
    await context.setOffline(true)
  })

  test('carga la aplicación desde el dispositivo y permite seguir editando', async ({ page }) => {
    const response = await page.reload()
    expect(response?.fromServiceWorker()).toBe(true)
    await createDraft(page)
    await goHome(page)
    await page.reload()
    await page.getByText(draft.vehicle, { exact: true }).click()
    await checkDraft(page)
  })

  test('recibe un CSV por el menú Compartir y pide confirmación para importarlo', async ({ page }) => {
    // Simula la navegación multipart del sistema operativo, sin enviar el archivo al servidor.
    const csv = [
      'numero_de_orden,cliente,placa,marca_y_modelo,categoria,descripcion,cantidad,precio_unitario_bs',
      '000678,Rocío Chura,6789 JKL,Honda Fit,Repuestos,Filtro de aire,1,65',
    ].join('\r\n')
    await page.evaluate((contents) => {
      const form = document.createElement('form')
      form.action = './recibir'
      form.method = 'POST'
      form.enctype = 'multipart/form-data'
      const input = document.createElement('input')
      input.type = 'file'
      input.name = 'orden'
      const transfer = new DataTransfer()
      transfer.items.add(new File([contents], 'compartida.csv', { type: 'text/csv' }))
      input.files = transfer.files
      form.append(input)
      document.body.append(form)
      form.requestSubmit()
    }, csv)
    await page.getByRole('button', { name: 'Importar orden', exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Cliente', exact: true })).toHaveValue('Rocío Chura')
    await expect(page.getByRole('textbox', { name: 'Placa', exact: true })).toHaveValue('6789 JKL')
    await goHome(page)
    await expect(page.getByText('Honda Fit', { exact: true })).toBeVisible()
  })
})

test('quitar ejemplos conserva las órdenes renumeradas y los archivos recibidos', async ({ page }) => {
  await page.getByText('Suzuki Swift', { exact: true }).click()
  await page.getByLabel('N.º de orden', { exact: true }).fill('000543')
  await expect(page.getByRole('status')).toHaveText('Guardado en este dispositivo')
  await goHome(page)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByLabel('Archivo de orden').setInputFiles('ejemplos/ESAB-parcial.xlsx')
  await page.getByRole('button', { name: 'Importar orden', exact: true }).click()
  await expect(page.getByLabel('Placa', { exact: true })).toHaveValue('0004 DEM')
  await goHome(page)
  await page.getByRole('button', { name: 'Quitar ejemplos' }).click()
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  await page.reload()
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByText('OT 000543')).toBeVisible()
  await expect(page.getByText('Toyota Yaris')).toBeVisible()
})
