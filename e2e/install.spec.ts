import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Las pruebas controlan cuándo llega el aviso y cómo responde Chrome.
    window.addEventListener(
      'beforeinstallprompt',
      (event) => {
        if (event.isTrusted) {
          event.preventDefault()
          event.stopImmediatePropagation()
        }
      },
      true,
    )
  })
  await page.goto('./')
})

test('permite la sugerencia de Chrome y ofrece instalación directa cuando llega el aviso', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Cómo instalar', exact: true }).click()
  const guide = page.getByRole('dialog', { name: 'Instalar ESAB App' })
  await expect(guide.getByText('En Safari, toca Compartir', { exact: false })).toBeVisible()

  const showBrowserPromotion = await page.evaluate(() => {
    let acceptInstall: (result: { outcome: 'accepted' }) => void
    const userChoice = new Promise<{ outcome: 'accepted' }>((resolve) => {
      acceptInstall = resolve
    })
    const event = new Event('beforeinstallprompt', { cancelable: true })
    return window.dispatchEvent(
      Object.assign(event, {
        userChoice,
        prompt() {
          if (!navigator.userActivation.isActive) throw new Error('Falta la pulsación del usuario')
          acceptInstall({ outcome: 'accepted' })
          window.dispatchEvent(new Event('appinstalled'))
          return userChoice
        },
      }),
    )
  })

  expect(showBrowserPromotion).toBe(true)
  await guide.getByRole('button', { name: 'Instalar app', exact: true }).click()
  await expect(guide).toBeHidden()
  await expect(page.getByRole('button', { name: /^(Instalar app|Cómo instalar)$/ })).toHaveCount(0)
})

test('descarta un aviso fallido y muestra los pasos del navegador', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Cómo instalar', exact: true })).toBeVisible()
  await page.evaluate(() => {
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        userChoice: new Promise(() => {}),
        async prompt() {
          throw new DOMException('Aviso agotado', 'InvalidStateError')
        },
      }),
    )
  })

  await page.getByRole('button', { name: 'Instalar app', exact: true }).click()
  const guide = page.getByRole('dialog', { name: 'Instalar ESAB App' })
  await expect(
    guide.getByText('Abre esta página en una pestaña normal de Chrome.', { exact: false }),
  ).toBeVisible()
  await guide.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cómo instalar', exact: true })).toBeVisible()
})
