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
  const summaries = page.locator('.line > summary').filter({ hasText: 'Diagnóstico con escáner' })
  const prices = page.getByLabel('Precio unitario (Bs)', { exact: true })
  await expect(summaries).toContainText('Bs 100,00')
  await expect(prices).toBeHidden()
  await summaries.press('Enter')
  await expect(prices).toBeVisible()
  await expect(prices).toHaveValue('100')
  await prices.fill('89,90')
  await expect(summaries).toContainText('Bs 89,90')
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
  await expect(summaries).toContainText('Bs 89,90')
  await expect(prices).toBeHidden()
  await addDiagnostic(page)
  await expect(summaries).toHaveText([/Bs 89,90/, /Bs 115,55/])
  await summaries.first().click()
  await expect(prices.first()).toHaveValue('89,90')
  await expect(prices.last()).toBeHidden()
  await summaries.last().click()
  await expect(prices.last()).toHaveValue('115,55')
  await page.getByRole('link', { name: 'Órdenes', exact: true }).click()
  await expect(order).toContainText('Bs 205,45')
})

test('resume los trabajos de cada categoría y abre el concepto libre para editarlo', async ({ page }) => {
  await page.getByRole('link', { name: /Abrir orden DEMO-02/ }).click()
  await section(page, 'Trabajos')
  const summaries = page.locator('.line > summary')
  await expect(summaries).toHaveText([
    /Cambio de pastillas.*Bs 120,00/,
    /Rectificado de disco.*Bs 160,00/,
    /Juego de pastillas.*Bs 240,00/,
  ])
  const openLine = page.locator('.line[open]')
  await expect(openLine).toHaveCount(0)

  await page.getByRole('button', { name: 'Agregar en Rectificadora' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Agregar concepto libre' }).click()
  const description = openLine.getByLabel('Descripción', { exact: true })
  await expect(description).toBeFocused()
  await description.fill('Rectificado de superficie')
  await openLine.getByLabel('Cantidad', { exact: true }).fill('2,5')
  await openLine.getByLabel('Precio unitario (Bs)', { exact: true }).fill('40,20')
  await openLine.locator('summary').filter({ hasText: 'Costo interno' }).click()
  const cost = openLine.getByLabel('Costo unitario (Bs)', { exact: true })
  await cost.fill('25,50')

  const manualSummary = summaries.filter({ hasText: 'Rectificado de superficie' })
  await expect(manualSummary).toContainText('Bs 100,50')
  await manualSummary.click()
  await expect(openLine).toHaveCount(0)
  await manualSummary.click()
  await expect(description).toHaveValue('Rectificado de superficie')
  await expect(cost).toHaveValue('25,50')

  await openLine.getByRole('button', { name: 'Eliminar Rectificado de superficie' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar', exact: true }).click()
  await expect(summaries).toHaveCount(3)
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
