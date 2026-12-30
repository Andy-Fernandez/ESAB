import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function section(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Secciones de la orden' })
    .getByRole('button', { name, exact: true })
    .click()
}

async function addDiagnostic(page: Page) {
  await page.getByRole('button', { name: 'Agregar servicio o repuesto' }).click()
  const picker = page.getByRole('dialog', { name: 'Agregar a la orden' })
  await picker.getByRole('searchbox').fill('escaner')
  await picker.getByRole('button', { name: /Diagnóstico con escáner/ }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('article')).toHaveCount(3)
})

test('respeta el precio acordado al modificar el catálogo y aplica el nuevo precio al siguiente trabajo', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Nueva orden' }).click()
  await page.getByLabel('Marca y modelo', { exact: true }).fill('Honda Civic')
  await section(page, 'Trabajos')
  await addDiagnostic(page)
  const prices = page.getByLabel('Precio unitario (Bs)', { exact: true })
  await expect(prices).toHaveValue('100')
  await prices.fill('89,90')
  await expect(page.getByRole('status')).toHaveText('Guardado en este dispositivo')

  await page.getByRole('link', { name: 'Servicios', exact: true }).click()
  const service = page.getByRole('button', { name: /Diagnóstico con escáner/ })
  await expect(service).toContainText('Bs 100,00')
  await service.click()
  const editor = page.getByRole('dialog', { name: 'Editar concepto' })
  await editor.getByLabel('Precio base (Bs)').fill('115,55')
  await editor.getByRole('button', { name: 'Guardar' }).click()
  await expect(service).toContainText('Bs 115,55')

  await page.getByRole('link', { name: 'Órdenes', exact: true }).click()
  const order = page.getByRole('link', { name: /Abrir orden .*Honda Civic/ })
  await expect(order).toContainText('Bs 89,90')
  await order.click()
  await section(page, 'Trabajos')
  await expect(prices).toHaveValue('89,90')
  await addDiagnostic(page)
  await expect(prices).toHaveCount(2)
  await expect(prices.nth(0)).toHaveValue('89,90')
  await expect(prices.nth(1)).toHaveValue('115,55')
  await page.getByRole('link', { name: 'Órdenes', exact: true }).click()
  await expect(order).toContainText('Bs 205,45')
})

test('valida el anticipo, actualiza el saldo y descarga el PDF del cliente', async ({ page }) => {
  await page.getByRole('link', { name: /Abrir orden DEMO-02/ }).click()
  await section(page, 'Cobro')
  const advance = page.getByLabel('Anticipo (Bs)')
  await expect(advance).toHaveValue('200')
  await expect(page.getByLabel('Descuento (Bs)')).toHaveValue('20')
  await advance.fill('500,01')
  await expect(page.getByRole('alert')).toContainText('El anticipo supera el total.')
  await section(page, 'Exportar')
  const client = page.getByRole('button', { name: /PDF para cliente/ })
  await expect(client).toBeDisabled()

  await section(page, 'Cobro')
  await advance.fill('250,50')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Bs 249,50', { exact: true }).filter({ visible: true }).first()).toBeVisible()
  await section(page, 'Exportar')
  await client.click()
  const preview = page.getByRole('dialog', { name: 'PDF para cliente' })
  await expect(preview.getByTitle('Vista previa del PDF')).toBeVisible()
  const pending = page.waitForEvent('download')
  await preview.getByRole('button', { name: 'Descargar' }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('OT-DEMO-02-cliente.pdf')
  const bytes = await readFile(await download.path())
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
})

test('rechaza un CSV con precio inválido y conserva las órdenes del dispositivo', async ({ page }) => {
  const cards = page.getByRole('article')
  const before = await cards.allTextContents()
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  const modal = page.getByRole('dialog', { name: 'Importar orden' })
  await modal.getByLabel('Archivo de orden').setInputFiles({
    name: 'precios-invalidos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'numero_de_orden,cliente,descripcion,cantidad,precio_unitario_bs\r\nDEMO-02,Cliente distinto,Filtro,1,-100',
    ),
  })
  await expect(modal.getByRole('alert')).toContainText('Fila 2, Precio unitario')
  await expect(modal.getByRole('button', { name: /Reemplazar|Importar como copia/ })).toHaveCount(0)
  await modal.getByRole('button', { name: 'Cerrar' }).click()
  await page.reload()
  await expect(cards).toHaveText(before)
  await page.getByRole('link', { name: /Abrir orden DEMO-02/ }).click()
  await expect(page.getByLabel('Cliente', { exact: true })).toHaveValue('Valeria Mamani')
})
