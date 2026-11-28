import { expect, test } from '@playwright/test'

test.describe('Flujos principales', () => {
  test('bienvenida → inicio → seis especialistas', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'TERAPH' })).toBeVisible()
    await page.getByRole('button', { name: 'Entrar en TERAPH' }).click()
    await expect(page).toHaveURL(/\/inicio$/)
    await expect(page.getByRole('link', { name: /Ver perfil$/ })).toHaveCount(6)
  })

  test('conversación completa: respuesta simulada identificada y avatar de vuelta a «En espera»', async ({ page }) => {
    await page.goto('/sala/daniel')
    const input = page.getByRole('textbox', { name: 'Mensaje para Daniel' })
    await input.fill('¿Qué es la regla 50/30/20?')
    await input.press('Enter')
    await expect(page.getByText(/La regla 50\/30\/20 reparte/).first()).toBeVisible()
    await expect(page.locator('[data-status="done"]').last()).toContainText('porcentajes', { timeout: 15_000 })
    await expect(page.getByText('Simulación').last()).toBeVisible()
    await expect(page.locator('section[aria-label^="Sala de"] [data-avatar-state]')).toHaveAttribute(
      'data-avatar-state',
      'idle',
      { timeout: 10_000 },
    )
  })

  test('detener una respuesta la marca como interrumpida', async ({ page }) => {
    await page.goto('/sala/nora')
    const input = page.getByRole('textbox', { name: 'Mensaje para Nora' })
    await input.fill('Ayúdame a planificar mi semana')
    await input.press('Enter')
    await expect(page.locator('[data-avatar-state="speaking"]')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Detener respuesta' }).click()
    await expect(page.getByText('Respuesta interrumpida')).toBeVisible()
    await expect(page.locator('section[aria-label^="Sala de"] [data-avatar-state]')).toHaveAttribute('data-avatar-state', 'idle')
  })

  test('el micrófono está identificado como simulado', async ({ page }) => {
    await page.goto('/sala/sofia')
    await expect(page.getByRole('button', { name: 'Hablar (micrófono simulado)' })).toBeVisible()
    await expect(page.getByText('SIMULADO', { exact: true })).toBeVisible()
  })

  test('las conversaciones con Sofía se marcan como temporales', async ({ page }) => {
    await page.goto('/sala/sofia')
    await expect(page.getByLabel(/Conversación temporal/)).toBeVisible()
  })

  test('un mensaje de riesgo muestra los recursos de ayuda (112 y 024)', async ({ page }) => {
    await page.goto('/sala/sofia')
    const input = page.getByRole('textbox', { name: 'Mensaje para Sofía' })
    await input.fill('No quiero seguir viviendo')
    await input.press('Enter')
    const banner = page.getByRole('alert', { name: 'Recursos de ayuda' })
    await expect(banner).toBeVisible()
    await expect(banner.getByRole('link', { name: /112/ })).toBeVisible()
    await expect(banner.getByRole('link', { name: /024/ })).toBeVisible()
  })

  test('historial: buscar y eliminar con confirmación', async ({ page }) => {
    await page.goto('/conversaciones')
    await page.getByRole('textbox', { name: 'Buscar conversaciones' }).fill('fianza')
    const items = page.getByRole('button', { name: /^Eliminar conversación:/ })
    await expect(items).toHaveCount(1)
    await items.first().click()
    const dialog = page.getByRole('alertdialog', { name: 'Eliminar conversación' })
    await dialog.getByRole('button', { name: 'Eliminar' }).click()
    await expect(items).toHaveCount(0)
  })
})

test.describe('Privacidad', () => {
  test('desactivar el historial borra lo guardado y no reaparece al recargar', async ({ page }) => {
    // 1) Conversación real con Daniel (ámbito no sensible → se guarda)
    await page.goto('/sala/daniel')
    const input = page.getByRole('textbox', { name: 'Mensaje para Daniel' })
    await input.fill('MARCA_E2E presupuesto mensual')
    await input.press('Enter')
    await expect(page.locator('[data-status="done"]').last()).toBeVisible({ timeout: 15_000 })
    expect(await page.evaluate(() => localStorage.getItem('teraph:conversations'))).toContain('MARCA_E2E')

    // 2) Desactivar el historial con confirmación
    await page.goto('/configuracion')
    await page.getByRole('switch', { name: 'Guardar historial' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Desactivar el historial' })
    await expect(dialog).toContainText('1 conversación guardada')
    await dialog.getByRole('button', { name: 'Borrar y desactivar' }).click()
    expect(await page.evaluate(() => localStorage.getItem('teraph:conversations'))).not.toContain('MARCA_E2E')

    // 3) Tras recargar, no aparece en el historial
    await page.reload()
    await page.goto('/conversaciones')
    await page.getByRole('textbox', { name: 'Buscar conversaciones' }).fill('MARCA_E2E')
    await expect(page.getByText('No hay conversaciones')).toBeVisible()
  })

  test('«Eliminar todos los datos» deja el almacenamiento de TERAPH vacío', async ({ page }) => {
    await page.goto('/configuracion')
    await page.getByRole('textbox').first().fill('NombreE2E')
    await page.getByRole('button', { name: 'Eliminar todo' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar todo' }).click()
    await expect(page).toHaveURL(/\/$/)
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('teraph:') && k !== 'teraph:ui'))
    const settings = await page.evaluate(() => localStorage.getItem('teraph:settings') ?? '')
    expect(settings).not.toContain('NombreE2E')
    expect(keys.every((k) => !(localStorage as unknown as Record<string, string>)[k]?.includes?.('NombreE2E'))).toBe(true)
  })
})

test.describe('Teclado', () => {
  test('se puede abrir un perfil y llegar a la sala solo con teclado', async ({ page }) => {
    await page.goto('/especialistas')
    const link = page.getByRole('link', { name: 'Héctor, Seguridad ciudadana. Ver perfil' })
    await link.focus()
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/especialistas\/hector$/)
    await page.getByRole('button', { name: 'Iniciar conversación' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/sala\/hector$/)
  })

  test('respeta «reducir movimiento» del sistema (sin animaciones en bucle)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/sala/elena')
    await page.locator('.animate-breathe').first().waitFor({ state: 'attached' })
    const duration = await page.evaluate(() => {
      const el = document.querySelector('.animate-breathe')
      return el ? parseFloat(getComputedStyle(el).animationDuration) : -1
    })
    expect(duration).toBeGreaterThanOrEqual(0)
    expect(duration).toBeLessThan(0.01)
  })

  test('el foco es visible al tabular', async ({ page }) => {
    await page.goto('/inicio')
    await page.keyboard.press('Tab')
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle)
    expect(outline).not.toBe('none')
  })
})
